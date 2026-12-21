import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { env } from "../config/env.js";
import { appendAuditLog, appendUploadRecord } from "../database/store.js";
import {
  getMissingEssentialFields,
  normalizeTicketWithReason,
  parseCsv,
} from "../../shared/associationEngine.js";

export const ALLOWED_TEAMS = Object.freeze({
  native: "native.csv",
  vmdr: "vmdr.csv",
  endpoint: "endpoint.csv",
});

const teamUploadLocks = new Map();

async function withTeamLock(team, fn) {
  const prev = teamUploadLocks.get(team) || Promise.resolve();
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const next = prev.then(() => gate, () => gate);
  teamUploadLocks.set(team, next);
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (teamUploadLocks.get(team) === next) {
      teamUploadLocks.delete(team);
    }
  }
}

export function resolveSafeDatasetFile(team) {
  const fileName = ALLOWED_TEAMS[team];
  if (!fileName) {
    throw new Error("Invalid dataset team identifier");
  }
  const resolved = path.resolve(env.sharedDataDir, fileName);
  const rootWithSep = env.sharedDataDir.endsWith(path.sep)
    ? env.sharedDataDir
    : `${env.sharedDataDir}${path.sep}`;
  if (!resolved.startsWith(rootWithSep)) {
    throw new Error("Resolved path escaped shared-data directory");
  }
  return { fileName, filePath: resolved };
}

export async function readManifest() {
  const manifestPath = path.join(env.sharedDataDir, "manifest.json");
  try {
    const raw = await fsp.readFile(manifestPath, "utf8");
    const parsed = JSON.parse(raw.replace(/^\uFEFF/, ""));
    return {
      native: parsed?.native || {},
      vmdr: parsed?.vmdr || {},
      endpoint: parsed?.endpoint || {},
    };
  } catch {
    return { native: {}, vmdr: {}, endpoint: {} };
  }
}

async function writeManifestAtomic(manifest) {
  await fsp.mkdir(env.sharedDataDir, { recursive: true });
  const manifestPath = path.join(env.sharedDataDir, "manifest.json");
  const tempPath = path.join(env.sharedDataDir, `.manifest.${crypto.randomUUID()}.tmp`);
  await fsp.writeFile(tempPath, JSON.stringify(manifest, null, 2), "utf8");
  await fsp.rename(tempPath, manifestPath);
}

function formatManifestTimestamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export async function getDatasetStatusSummary() {
  const manifest = await readManifest();
  const result = {};

  for (const team of Object.keys(ALLOWED_TEAMS)) {
    const { fileName, filePath } = resolveSafeDatasetFile(team);
    let exists = false;
    let sizeBytes = 0;
    let lastModified = null;
    try {
      const stat = await fsp.stat(filePath);
      if (stat.isFile()) {
        exists = true;
        sizeBytes = stat.size;
        lastModified = stat.mtime.toISOString();
      }
    } catch {
      exists = false;
    }

    result[team] = {
      team,
      fileName,
      exists,
      sizeBytes,
      lastModified,
      manifestUpdatedAt: manifest[team]?.updatedAt || null,
      ready: exists && sizeBytes > 0,
    };
  }

  return result;
}

export function validateCsvBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return { ok: false, error: "Uploaded file is empty." };
  }
  if (buffer.length > env.maxUploadBytes) {
    return {
      ok: false,
      error: `File exceeds maximum allowed size (${Math.round(env.maxUploadBytes / (1024 * 1024))} MB).`,
    };
  }
  // Reject binary payloads containing NUL bytes
  if (buffer.includes(0)) {
    return { ok: false, error: "File appears to be binary rather than valid UTF-8 CSV text." };
  }

  const text = buffer.toString("utf8");
  const parsed = parseCsv(text);
  if (!parsed.headers.length || !parsed.rows.length) {
    return { ok: false, error: "CSV must contain a valid header row and at least one data row." };
  }

  const missingEssentialFields = getMissingEssentialFields(parsed.headers);
  if (missingEssentialFields.length > 0) {
    return {
      ok: false,
      error: `Missing essential CSV columns: ${missingEssentialFields.join(", ")}.`,
      details: { headers: parsed.headers, missingEssentialFields },
    };
  }

  const normalized = parsed.rows.map(normalizeTicketWithReason);
  const validCount = normalized.filter((item) => item.ticket).length;
  const skippedCount = normalized.length - validCount;

  if (validCount === 0) {
    return {
      ok: false,
      error: "No valid ticket rows could be parsed (check ticket_id and created_at date values).",
      details: {
        totalRows: parsed.rows.length,
        validCount: 0,
        skippedCount,
        sampleReasons: normalized.slice(0, 5).map((r) => `Row ${r.rowNumber}: ${r.reason}`),
      },
    };
  }

  return {
    ok: true,
    totalRows: parsed.rows.length,
    importedRows: validCount,
    skippedRows: skippedCount,
    headers: parsed.headers,
    missingEssentialFields,
  };
}

export async function validateAndSaveDatasetUpload({ team, fileBuffer, originalName, uploadedBy }) {
  if (!ALLOWED_TEAMS[team]) {
    throw Object.assign(new Error("Invalid dataset team. Allowed: native, vmdr, endpoint."), { statusCode: 400 });
  }

  const sanitizedOriginalName = path.basename(String(originalName || `${team}.csv`)).replace(/[^a-zA-Z0-9._-]/g, "_");
  const validation = validateCsvBuffer(fileBuffer);
  const sha256 = crypto.createHash("sha256").update(fileBuffer).digest("hex");
  const uploadedAt = new Date().toISOString();

  if (!validation.ok) {
    await appendUploadRecord({
      team,
      fileName: ALLOWED_TEAMS[team],
      originalName: sanitizedOriginalName,
      bytes: fileBuffer.length,
      sha256,
      uploadedBy,
      uploadedAt,
      status: "failed",
      validation,
    });
    await appendAuditLog({
      actor: uploadedBy,
      action: "DATASET_UPLOAD_REJECTED",
      target: `${team}.csv`,
      status: "failed",
      details: { originalName: sanitizedOriginalName, error: validation.error },
    });
    const err = new Error(validation.error);
    err.statusCode = 400;
    err.validation = validation;
    throw err;
  }

  return withTeamLock(team, async () => {
    const { fileName, filePath } = resolveSafeDatasetFile(team);
    await fsp.mkdir(env.sharedDataDir, { recursive: true });
    const tempFile = path.join(env.sharedDataDir, `.${fileName}.${crypto.randomUUID()}.tmp`);

    try {
      await fsp.writeFile(tempFile, fileBuffer, { flag: "wx" });
      await fsp.rename(tempFile, filePath);

      const manifest = await readManifest();
      manifest[team] = {
        updatedAt: formatManifestTimestamp(new Date(uploadedAt)),
        file: `shared-data/${fileName}`,
      };
      await writeManifestAtomic(manifest);

      const uploadRecord = await appendUploadRecord({
        team,
        fileName,
        originalName: sanitizedOriginalName,
        bytes: fileBuffer.length,
        sha256,
        uploadedBy,
        uploadedAt,
        status: "validated_stored",
        validation: {
          ok: true,
          totalRows: validation.totalRows,
          importedRows: validation.importedRows,
          skippedRows: validation.skippedRows,
          headerCount: validation.headers.length,
        },
      });

      await appendAuditLog({
        actor: uploadedBy,
        action: "DATASET_UPLOAD_COMMITTED",
        target: fileName,
        status: "success",
        details: {
          team,
          originalName: sanitizedOriginalName,
          bytes: fileBuffer.length,
          importedRows: validation.importedRows,
          skippedRows: validation.skippedRows,
          sha256,
        },
      });

      return {
        ok: true,
        team,
        fileName,
        bytes: fileBuffer.length,
        sha256,
        uploadedAt,
        validation: uploadRecord.validation,
        uploadRecord,
      };
    } catch (error) {
      await fsp.unlink(tempFile).catch(() => {});
      throw error;
    }
  });
}

export async function readDatasetCsvText(team) {
  const { filePath, fileName } = resolveSafeDatasetFile(team);
  const stat = await fsp.stat(filePath);
  const text = await fsp.readFile(filePath, "utf8");
  return { fileName, filePath, stat, text };
}

export function streamProtectedCsv(team, res) {
  const { filePath, fileName } = resolveSafeDatasetFile(team);
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: `${fileName} not found` });
    return;
  }
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `inline; filename="${fileName}"`);
  res.setHeader("Cache-Control", "no-store");
  fs.createReadStream(filePath).pipe(res);
}
