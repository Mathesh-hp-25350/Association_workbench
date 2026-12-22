import { env } from "../config/env.js";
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
// Automatic sync - one schedule per module (team), each owned by the admin who saved it
// ---------------------------------------------------------------------------------------------------------------

export function validateAutoSyncInput(input, existing = {}) {
  const mode = input?.mode === "times" ? "times" : "interval";
  const intervalMinutes = Math.round(Number(input?.intervalMinutes));
  const times = [...new Set((Array.isArray(input?.times) ? input.times : []).map((t) => String(t).trim()))].sort();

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
    intervalMinutes: mode === "interval" ? intervalMinutes : existing.intervalMinutes || 60,
    times: mode === "times" ? times : existing.times || ["09:00"],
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

/** Admin-safe view for the given teams: never exposes the stored token. */
export function publicAutoSync(teams = Object.keys(ALLOWED_TEAMS)) {
  const all = readDb().autoSync.teams || {};
  const out = {};
  teams.forEach((team) => {
    const { tokenEnc, ...rest } = all[team] || {};
    out[team] = { enabled: false, mode: "interval", intervalMinutes: 60, times: ["09:00"], ...rest, hasToken: Boolean(tokenEnc) || Boolean(env.creatorRefreshToken), sharedToken: Boolean(env.creatorRefreshToken) };
  });
  return { teams: out, minIntervalMinutes: MIN_INTERVAL_MINUTES };
}

const running = new Set();

async function setTeamAutoSync(team, patch) {
  const db = readDb();
  const current = db.autoSync.teams?.[team] || {};
  await updateAutoSync({ teams: { ...db.autoSync.teams, [team]: { ...current, ...patch } } });
}

async function runDueSync(team) {
  const cfg = readDb().autoSync.teams[team];
  const actor = cfg.configuredBy || "auto-sync";
  const refreshToken = env.creatorRefreshToken || openToken(cfg.tokenEnc);
  const refreshed = refreshToken ? await refreshZohoAccessToken(refreshToken) : { ok: false };
  let lastRun;
  if (!refreshed.ok) {
    const message = env.creatorRefreshToken
      ? "Zoho no longer accepts CREATOR_REFRESH_TOKEN from .env. Generate a new refresh token and update it."
      : "Zoho no longer accepts the saved login. An admin of this module must sign in and save Auto sync again.";
    lastRun = { at: new Date().toISOString(), status: "failed", message };
    await appendAuditLog({ actor, action: "AUTO_SYNC_FAILED", target: `${team}.csv`, status: "failed", details: { message } });
  } else {
    try {
      const res = await syncTeamFromCreator({ team, token: refreshed.accessToken, actor: `${actor} (auto)` });
      lastRun = {
        at: new Date().toISOString(),
        status: "success",
        message: `Imported ${res.validation?.importedRows ?? 0} of ${res.recordCount} records.`,
      };
    } catch (err) {
      lastRun = { at: new Date().toISOString(), status: "failed", message: err.message };
      await appendAuditLog({ actor, action: "AUTO_SYNC_FAILED", target: `${team}.csv`, status: "failed", details: { message: err.message } });
    }
  }
  const latest = readDb().autoSync.teams[team] || cfg; // may have been edited while syncing
  await setTeamAutoSync(team, { lastRun, nextRunAt: latest.enabled ? computeNextRun(latest) : null });
}

async function tick() {
  const teams = readDb().autoSync.teams || {};
  for (const [team, cfg] of Object.entries(teams)) {
    if (!ALLOWED_TEAMS[team] || !cfg.enabled || !(cfg.tokenEnc || env.creatorRefreshToken) || !cfg.nextRunAt) continue;
    if (Date.now() < new Date(cfg.nextRunAt).getTime() || running.has(team)) continue;
    running.add(team);
    try {
      await runDueSync(team);
    } catch (err) {
      console.error(`[AutoSync] ${team} run failed:`, err?.message || err);
      try {
        const latest = readDb().autoSync.teams[team] || cfg;
        await setTeamAutoSync(team, { nextRunAt: latest.enabled ? computeNextRun(latest) : null });
      } catch {
        // ignore
      }
    } finally {
      running.delete(team);
    }
  }
}

export function startAutoSyncScheduler() {
  Object.entries(readDb().autoSync.teams || {}).forEach(([team, cfg]) => {
    if (cfg.enabled) {
      console.log(`[AutoSync] ${team}: ${cfg.mode === "interval" ? `every ${cfg.intervalMinutes} min` : `daily at ${(cfg.times || []).join(", ")}`}; next run ${cfg.nextRunAt}`);
    }
  });
  const timer = setInterval(tick, TICK_MS);
  timer.unref?.();
}
