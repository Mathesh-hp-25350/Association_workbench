import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { env } from "../config/env.js";
import { buildNormalizedConfig, DEFAULT_SHARED_CONFIG } from "../../shared/associationEngine.js";

const DB_FILE = path.join(env.dataDir, "workbench-db.json");

/**
 * Space access buckets. Each entry is a lowercase Zoho email or the email user-name
 * (e.g. "mathesh.hp"), matching how people are written in the association rosters.
 */
export function normalizeAccessEntry(value) {
  return String(value || "").trim().toLowerCase();
}

export function normalizeTeamAccess(input) {
  const clean = (list) => [...new Set((Array.isArray(list) ? list : []).map(normalizeAccessEntry).filter(Boolean))];
  return { vmdr: clean(input?.vmdr), native: clean(input?.native) };
}

function createInitialDb() {
  return {
    version: 1,
    runtimeConfig: buildNormalizedConfig(DEFAULT_SHARED_CONFIG),
    teamAccess: { vmdr: [], native: [] },
    uploadHistory: [],
    associationRuns: [],
    auditLogs: [],
  };
}

let cachedDb = null;
let writeChain = Promise.resolve();

function loadDbSync() {
  if (cachedDb) return cachedDb;
  fs.mkdirSync(env.dataDir, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    cachedDb = createInitialDb();
    fs.writeFileSync(DB_FILE, JSON.stringify(cachedDb, null, 2), "utf8");
    return cachedDb;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw);
    cachedDb = {
      version: 1,
      runtimeConfig: buildNormalizedConfig(parsed.runtimeConfig || DEFAULT_SHARED_CONFIG),
      teamAccess: normalizeTeamAccess(parsed.teamAccess),
      uploadHistory: Array.isArray(parsed.uploadHistory) ? parsed.uploadHistory : [],
      associationRuns: Array.isArray(parsed.associationRuns) ? parsed.associationRuns : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
    };
  } catch {
    cachedDb = createInitialDb();
  }
  return cachedDb;
}

async function persistDb(dbSnapshot) {
  await fsp.mkdir(env.dataDir, { recursive: true });
  const tempFile = path.join(env.dataDir, `.workbench-db.${crypto.randomUUID()}.tmp`);
  await fsp.writeFile(tempFile, JSON.stringify(dbSnapshot, null, 2), "utf8");
  await fsp.rename(tempFile, DB_FILE);
}

export async function mutateDb(mutator) {
  const run = async () => {
    const db = loadDbSync();
    const result = await mutator(db);
    await persistDb(db);
    return result;
  };
  const next = writeChain.then(run, run);
  writeChain = next.catch(() => {});
  return next;
}

export function readDb() {
  return loadDbSync();
}

export async function appendAuditLog({ actor, action, target, status = "success", details = {} }) {
  return mutateDb((db) => {
    const entry = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      actor: actor || "system",
      action,
      target: target || "",
      status,
      details,
    };
    db.auditLogs.unshift(entry);
    if (db.auditLogs.length > 500) db.auditLogs.length = 500;
    return entry;
  });
}

export async function appendUploadRecord(record) {
  return mutateDb((db) => {
    const entry = {
      id: crypto.randomUUID(),
      ...record,
    };
    db.uploadHistory.unshift(entry);
    if (db.uploadHistory.length > 300) db.uploadHistory.length = 300;
    return entry;
  });
}

export async function appendAssociationRun(run) {
  return mutateDb((db) => {
    const entry = {
      id: crypto.randomUUID(),
      ...run,
    };
    db.associationRuns.unshift(entry);
    if (db.associationRuns.length > 500) db.associationRuns.length = 500;
    return entry;
  });
}

export async function updateTeamAccess(nextAccess) {
  return mutateDb((db) => {
    db.teamAccess = normalizeTeamAccess(nextAccess);
    return db.teamAccess;
  });
}

export async function attachUploadSnapshot(uploadId, snapshot) {
  return mutateDb((db) => {
    const entry = db.uploadHistory.find((u) => u.id === uploadId);
    if (entry) entry.snapshot = snapshot;
    return entry || null;
  });
}

export async function updateRuntimeConfig(nextConfig) {
  return mutateDb((db) => {
    db.runtimeConfig = buildNormalizedConfig(nextConfig);
    return db.runtimeConfig;
  });
}

export async function clearHistoryStore(target = "all", actor = "admin") {
  return mutateDb((db) => {
    if (target === "runs") {
      db.associationRuns = [];
      db.auditLogs.unshift({
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        actor,
        action: "EXECUTION_HISTORY_CLEARED",
        target: "associationRuns",
        status: "success",
        details: {},
      });
    } else if (target === "uploads") {
      db.uploadHistory = [];
      db.auditLogs.unshift({
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        actor,
        action: "UPLOAD_HISTORY_CLEARED",
        target: "uploadHistory",
        status: "success",
        details: {},
      });
    } else if (target === "audits") {
      db.auditLogs = [];
    } else if (target === "all") {
      db.associationRuns = [];
      db.uploadHistory = [];
      db.auditLogs = [];
    }

    return {
      associationRuns: db.associationRuns.length,
      uploadHistory: db.uploadHistory.length,
      auditLogs: db.auditLogs.length,
    };
  });
}
