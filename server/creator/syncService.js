import { appendAuditLog, readDb, updateAutoSync } from "../database/store.js";
import { recordUploadSnapshot } from "../association/associationService.js";
import { refreshZohoAccessToken } from "../authentication/zohoAuth.js";
import { ALLOWED_TEAMS, validateAndSaveDatasetUpload } from "../uploads/csvManager.js";
import { fetchReportRecords, recordsToCsv } from "./creatorSync.js";
import { openToken } from "./tokenVault.js";

const MIN_INTERVAL_MINUTES = 15;
const MAX_INTERVAL_MINUTES = 7 * 24 * 60;
const TICK_MS = 30 * 1000;

const syncing = new Set();

function userError(message, statusCode, code) {
  return Object.assign(new Error(message), { statusCode, code, userFacing: true });
}

/** Pulls one team's report from Zoho Creator and (unless dryRun) replaces its CSV after validation. */
export async function syncTeamFromCreator({ team, token, actor, dryRun = false }) {
  if (!ALLOWED_TEAMS[team]) throw userError("Invalid dataset target. Expected 'native', 'vmdr' or 'endpoint'.", 400, "SYNC_BAD_TEAM");
  if (syncing.has(team)) throw userError(`A ${team.toUpperCase()} sync is already running.`, 409, "SYNC_BUSY");
  syncing.add(team);
  try {
    const { report, records } = await fetchReportRecords(token, team);
    const { csv, headers } = recordsToCsv(records);
    if (dryRun) {
      return { ok: true, dryRun: true, team, report, recordCount: records.length, headers, sampleRecord: records[0] || null };
    }
    if (!records.length) {
      throw userError(`Creator report ${report} returned no records; the existing ${team}.csv was kept.`, 422, "SYNC_EMPTY");
    }
    const result = await validateAndSaveDatasetUpload({
      team,
      fileBuffer: Buffer.from(csv, "utf8"),
      originalName: `${team}-creator-sync.csv`,
      uploadedBy: `${actor} (Creator sync)`,
    });
    await recordUploadSnapshot(team, result.uploadRecord.id);
    return { ...result, report, recordCount: records.length, headers };
  } finally {
    syncing.delete(team);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Automatic sync
// ---------------------------------------------------------------------------------------------------------------

export function validateAutoSyncInput(input) {
  const mode = input?.mode === "times" ? "times" : "interval";
  const teams = [...new Set((Array.isArray(input?.teams) ? input.teams : []).filter((t) => ALLOWED_TEAMS[t]))];
  const intervalMinutes = Math.round(Number(input?.intervalMinutes));
  const times = [...new Set((Array.isArray(input?.times) ? input.times : []).map((t) => String(t).trim()))].sort();

  if (!teams.length) throw userError("Pick at least one team to sync.", 400, "AUTO_SYNC_INVALID");
  if (mode === "interval") {
    if (!Number.isFinite(intervalMinutes) || intervalMinutes < MIN_INTERVAL_MINUTES) {
      throw userError(`The interval must be at least ${MIN_INTERVAL_MINUTES} minutes.`, 400, "AUTO_SYNC_INVALID");
    }
    if (intervalMinutes > MAX_INTERVAL_MINUTES) throw userError("The interval can be at most 7 days.", 400, "AUTO_SYNC_INVALID");
  } else {
    if (!times.length || times.length > 12) throw userError("Add between 1 and 12 daily sync times.", 400, "AUTO_SYNC_INVALID");
    if (!times.every((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t))) throw userError("Times must look like 09:30 (24-hour).", 400, "AUTO_SYNC_INVALID");
  }
  return {
    mode,
    teams,
    intervalMinutes: mode === "interval" ? intervalMinutes : readDb().autoSync.intervalMinutes,
    times: mode === "times" ? times : readDb().autoSync.times,
  };
}

/** Next due moment, in the server's local time. */
export function computeNextRun(cfg, from = new Date()) {
  if (cfg.mode === "interval") return new Date(from.getTime() + cfg.intervalMinutes * 60000).toISOString();
  const candidates = [];
  [0, 1].forEach((dayOffset) => {
    (cfg.times || []).forEach((t) => {
      const [h, m] = t.split(":").map(Number);
      const d = new Date(from);
      d.setDate(d.getDate() + dayOffset);
      d.setHours(h, m, 0, 0);
      if (d.getTime() > from.getTime()) candidates.push(d.getTime());
    });
  });
  return new Date(Math.min(...candidates)).toISOString();
}

/** Admin-safe view: never exposes the stored token. */
export function publicAutoSync() {
  const { tokenEnc, ...rest } = readDb().autoSync;
  return { ...rest, hasToken: Boolean(tokenEnc), minIntervalMinutes: MIN_INTERVAL_MINUTES };
}

let running = false;

async function runDueSync() {
  const cfg = readDb().autoSync;
  const refreshToken = openToken(cfg.tokenEnc);
  const startedAt = new Date();
  const lastRuns = { ...(cfg.lastRuns || {}) };
  const actor = cfg.configuredBy || "auto-sync";

  const refreshed = refreshToken ? await refreshZohoAccessToken(refreshToken) : { ok: false };
  if (!refreshed.ok) {
    const message = "Zoho no longer accepts the saved login. Sign in as an admin and save Auto sync again.";
    cfg.teams.forEach((team) => {
      lastRuns[team] = { at: startedAt.toISOString(), status: "failed", message };
    });
    await appendAuditLog({ actor, action: "AUTO_SYNC_FAILED", target: cfg.teams.join(","), status: "failed", details: { message } });
  } else {
    for (const team of cfg.teams) {
      try {
        const res = await syncTeamFromCreator({ team, token: refreshed.accessToken, actor: `${actor} (auto)` });
        lastRuns[team] = {
          at: new Date().toISOString(),
          status: "success",
          message: `Imported ${res.validation?.importedRows ?? 0} of ${res.recordCount} records.`,
        };
      } catch (err) {
        lastRuns[team] = { at: new Date().toISOString(), status: "failed", message: err.message };
        await appendAuditLog({ actor, action: "AUTO_SYNC_FAILED", target: `${team}.csv`, status: "failed", details: { message: err.message } });
      }
    }
  }
  const latest = readDb().autoSync; // may have been edited while syncing
  await updateAutoSync({ ...latest, lastRuns, nextRunAt: latest.enabled ? computeNextRun(latest) : null });
}

async function tick() {
  if (running) return;
  const cfg = readDb().autoSync;
  if (!cfg.enabled || !cfg.tokenEnc || !cfg.nextRunAt) return;
  if (Date.now() < new Date(cfg.nextRunAt).getTime()) return;
  running = true;
  try {
    await runDueSync();
  } catch (err) {
    console.error("[AutoSync] Run failed:", err?.message || err);
    try {
      const latest = readDb().autoSync;
      await updateAutoSync({ ...latest, nextRunAt: latest.enabled ? computeNextRun(latest) : null });
    } catch {
      // ignore
    }
  } finally {
    running = false;
  }
}

export function startAutoSyncScheduler() {
  const cfg = readDb().autoSync;
  if (cfg.enabled) {
    console.log(`[AutoSync] Enabled (${cfg.mode === "interval" ? `every ${cfg.intervalMinutes} min` : `daily at ${cfg.times.join(", ")}`}); next run ${cfg.nextRunAt}`);
  }
  const timer = setInterval(tick, TICK_MS);
  timer.unref?.();
}
