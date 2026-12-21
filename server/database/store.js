import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import { env } from "../config/env.js";
import { buildNormalizedConfig, DEFAULT_SHARED_CONFIG } from "../../shared/associationEngine.js";

/**
 * PostgreSQL persistence. All data is loaded into memory at startup and every change is written through to the
 * database first, so readDb() stays synchronous for the rest of the server while Postgres is the source of truth.
 *
 *   app_settings(key, value jsonb)        runtime_config, team_access
 *   upload_history / association_runs     one jsonb document per row, newest first
 *   audit_logs                            security & admin audit trail
 */

const LIMITS = { uploadHistory: 300, associationRuns: 500, auditLogs: 500 };
const LEGACY_JSON = path.join(env.dataDir, "workbench-db.json");

let pool = null;
let cachedDb = null;

/**
 * Space access buckets. Each entry is a lowercase Zoho email or the email user-name
 * (e.g. "mathesh.hp"), matching how people are written in the association rosters.
 */
export function normalizeAccessEntry(value) {
  return String(value || "").trim().toLowerCase();
}

export function normalizeTeamAccess(input) {
  const clean = (list) => [...new Set((Array.isArray(list) ? list : []).map(normalizeAccessEntry).filter(Boolean))];
  return { vmdr: clean(input?.vmdr), native: clean(input?.native), endpoint: clean(input?.endpoint) };
}

export const DEFAULT_TEAM_AUTO_SYNC = {
  enabled: false,
  mode: "interval", // interval | times
  intervalMinutes: 60,
  times: ["09:00"],
  tokenEnc: "",
  configuredBy: "",
  nextRunAt: null,
  lastRun: null,
};

export const DEFAULT_AUTO_SYNC = { teams: {} };

/** Auto sync is stored per module: { teams: { vmdr: {...}, native: {...} } }. Migrates the older single-schedule shape. */
function normalizeAutoSync(input) {
  if (!input || typeof input !== "object") return { teams: {} };
  if (input.teams && !Array.isArray(input.teams) && typeof input.teams === "object") {
    return { teams: Object.fromEntries(Object.entries(input.teams).map(([t, c]) => [t, { ...DEFAULT_TEAM_AUTO_SYNC, ...c }])) };
  }
  if (Array.isArray(input.teams)) {
    const { teams, lastRuns = {}, ...shared } = input;
    return {
      teams: Object.fromEntries(
        teams.map((t) => [t, { ...DEFAULT_TEAM_AUTO_SYNC, ...shared, lastRun: lastRuns[t] || null }])
      ),
    };
  }
  return { teams: {} };
}

function emptyDb() {
  return {
    autoSync: { teams: {} },
    cliq: { teams: {} },
    runtimeConfig: buildNormalizedConfig(DEFAULT_SHARED_CONFIG),
    teamAccess: { vmdr: [], native: [], endpoint: [] },
    spaceAdmins: { vmdr: [], native: [], endpoint: [] },
    uploadHistory: [],
    associationRuns: [],
    auditLogs: [],
  };
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS app_settings (
  key         text PRIMARY KEY,
  value       jsonb NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS upload_history (
  id          uuid PRIMARY KEY,
  uploaded_at timestamptz NOT NULL,
  team        text,
  status      text,
  data        jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS upload_history_uploaded_at_idx ON upload_history (uploaded_at DESC);
CREATE TABLE IF NOT EXISTS association_runs (
  id           uuid PRIMARY KEY,
  executed_at  timestamptz NOT NULL,
  data         jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS association_runs_executed_at_idx ON association_runs (executed_at DESC);
CREATE TABLE IF NOT EXISTS audit_logs (
  id         uuid PRIMARY KEY,
  logged_at  timestamptz NOT NULL,
  actor      text,
  action     text,
  target     text,
  status     text,
  details    jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS audit_logs_logged_at_idx ON audit_logs (logged_at DESC);
`;

function query(text, params) {
  return pool.query(text, params);
}

const toIso = (value) => (value instanceof Date ? value.toISOString() : value);

function auditRowToEntry(row) {
  return {
    id: row.id,
    timestamp: toIso(row.logged_at),
    actor: row.actor,
    action: row.action,
    target: row.target || "",
    status: row.status,
    details: row.details || {},
  };
}

async function saveSetting(key, value) {
  await query(
    `INSERT INTO app_settings (key, value, updated_at) VALUES ($1, $2::jsonb, now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [key, JSON.stringify(value)]
  );
}

async function insertUpload(entry) {
  await query(
    `INSERT INTO upload_history (id, uploaded_at, team, status, data) VALUES ($1, $2, $3, $4, $5::jsonb)`,
    [entry.id, entry.uploadedAt || new Date().toISOString(), entry.team || null, entry.status || null, JSON.stringify(entry)]
  );
}

async function insertRun(entry) {
  await query(`INSERT INTO association_runs (id, executed_at, data) VALUES ($1, $2, $3::jsonb)`, [
    entry.id,
    entry.executedAt || new Date().toISOString(),
    JSON.stringify(entry),
  ]);
}

async function insertAudit(entry) {
  await query(
    `INSERT INTO audit_logs (id, logged_at, actor, action, target, status, details) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)`,
    [entry.id, entry.timestamp, entry.actor, entry.action, entry.target, entry.status, JSON.stringify(entry.details || {})]
  );
}

async function trim(table, orderColumn, keep) {
  await query(
    `DELETE FROM ${table} WHERE id IN (SELECT id FROM ${table} ORDER BY ${orderColumn} DESC OFFSET $1)`,
    [keep]
  );
}

/** One-time import of the previous JSON file database (server/database/workbench-db.json) into PostgreSQL. */
async function importLegacyJson() {
  if (!fs.existsSync(LEGACY_JSON)) return false;
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(LEGACY_JSON, "utf8"));
  } catch (err) {
    console.warn("[DB] Could not read legacy workbench-db.json, skipping import:", err.message);
    return false;
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const put = (k, v) =>
      client.query(
        `INSERT INTO app_settings (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO NOTHING`,
        [k, JSON.stringify(v)]
      );
    await put("runtime_config", buildNormalizedConfig(parsed.runtimeConfig || DEFAULT_SHARED_CONFIG));
    await put("team_access", normalizeTeamAccess(parsed.teamAccess));
    for (const u of parsed.uploadHistory || []) {
      await client.query(
        `INSERT INTO upload_history (id, uploaded_at, team, status, data) VALUES ($1,$2,$3,$4,$5::jsonb) ON CONFLICT DO NOTHING`,
        [u.id || crypto.randomUUID(), u.uploadedAt || new Date().toISOString(), u.team || null, u.status || null, JSON.stringify(u)]
      );
    }
    for (const r of parsed.associationRuns || []) {
      await client.query(
        `INSERT INTO association_runs (id, executed_at, data) VALUES ($1,$2,$3::jsonb) ON CONFLICT DO NOTHING`,
        [r.id || crypto.randomUUID(), r.executedAt || new Date().toISOString(), JSON.stringify(r)]
      );
    }
    for (const a of parsed.auditLogs || []) {
      await client.query(
        `INSERT INTO audit_logs (id, logged_at, actor, action, target, status, details) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb) ON CONFLICT DO NOTHING`,
        [a.id || crypto.randomUUID(), a.timestamp || new Date().toISOString(), a.actor, a.action, a.target || "", a.status || "success", JSON.stringify(a.details || {})]
      );
    }
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.warn("[DB] Legacy JSON import failed, continuing with an empty database:", err.message);
    return false;
  } finally {
    client.release();
  }
  fs.renameSync(LEGACY_JSON, `${LEGACY_JSON}.imported`);
  console.log("[DB] Imported legacy workbench-db.json into PostgreSQL (file renamed to workbench-db.json.imported).");
  return true;
}

/** Connects, creates the schema if needed, imports legacy JSON once and loads everything into memory. */
export async function initStore() {
  pool = new pg.Pool({ connectionString: env.databaseUrl, max: 8, connectionTimeoutMillis: 8000 });
  pool.on("error", (err) => console.error("[DB] Idle client error:", err.message));
  try {
    await query("SELECT 1");
  } catch (err) {
    const safeUrl = env.databaseUrl.replace(/:\/\/([^:]+):[^@]*@/, "://$1:***@");
    throw new Error(
      `Cannot connect to PostgreSQL at ${safeUrl} (${err.message}). Start it with run.bat (or scripts\\ensure-postgres.ps1), or fix DATABASE_URL in .env.`
    );
  }
  await query(SCHEMA);

  const hasData = (await query("SELECT 1 FROM app_settings LIMIT 1")).rowCount > 0;
  if (!hasData) await importLegacyJson();

  const db = emptyDb();
  const settings = await query("SELECT key, value FROM app_settings");
  settings.rows.forEach(({ key, value }) => {
    if (key === "runtime_config") db.runtimeConfig = buildNormalizedConfig(value);
    if (key === "team_access") db.teamAccess = normalizeTeamAccess(value);
    if (key === "space_admins") db.spaceAdmins = normalizeTeamAccess(value);
    if (key === "auto_sync") db.autoSync = normalizeAutoSync(value);
    if (key === "cliq_bot") db.cliq = { teams: value?.teams && typeof value.teams === "object" ? value.teams : {} };
  });
  if (!settings.rows.some((r) => r.key === "runtime_config")) await saveSetting("runtime_config", db.runtimeConfig);
  if (!settings.rows.some((r) => r.key === "team_access")) await saveSetting("team_access", db.teamAccess);

  db.uploadHistory = (await query("SELECT data FROM upload_history ORDER BY uploaded_at DESC LIMIT $1", [LIMITS.uploadHistory])).rows.map((r) => r.data);
  db.associationRuns = (await query("SELECT data FROM association_runs ORDER BY executed_at DESC LIMIT $1", [LIMITS.associationRuns])).rows.map((r) => r.data);
  db.auditLogs = (await query("SELECT * FROM audit_logs ORDER BY logged_at DESC LIMIT $1", [LIMITS.auditLogs])).rows.map(auditRowToEntry);
  cachedDb = db;
  return db;
}

export async function closeStore() {
  if (pool) await pool.end();
  pool = null;
}

export function readDb() {
  if (!cachedDb) throw new Error("Database not initialised. initStore() must complete before serving requests.");
  return cachedDb;
}

export async function appendAuditLog({ actor, action, target, status = "success", details = {} }) {
  const entry = {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    actor: actor || "system",
    action,
    target: target || "",
    status,
    details,
  };
  await insertAudit(entry);
  const db = readDb();
  db.auditLogs.unshift(entry);
  if (db.auditLogs.length > LIMITS.auditLogs) db.auditLogs.length = LIMITS.auditLogs;
  await trim("audit_logs", "logged_at", LIMITS.auditLogs);
  return entry;
}

export async function appendUploadRecord(record) {
  const entry = { id: crypto.randomUUID(), ...record };
  await insertUpload(entry);
  const db = readDb();
  db.uploadHistory.unshift(entry);
  if (db.uploadHistory.length > LIMITS.uploadHistory) db.uploadHistory.length = LIMITS.uploadHistory;
  await trim("upload_history", "uploaded_at", LIMITS.uploadHistory);
  return entry;
}

export async function attachUploadSnapshot(uploadId, snapshot) {
  await query(
    `UPDATE upload_history SET data = jsonb_set(data, '{snapshot}', $2::jsonb) WHERE id = $1`,
    [uploadId, JSON.stringify(snapshot)]
  );
  const entry = readDb().uploadHistory.find((u) => u.id === uploadId);
  if (entry) entry.snapshot = snapshot;
  return entry || null;
}

export async function appendAssociationRun(run) {
  const entry = { id: crypto.randomUUID(), ...run };
  await insertRun(entry);
  const db = readDb();
  db.associationRuns.unshift(entry);
  if (db.associationRuns.length > LIMITS.associationRuns) db.associationRuns.length = LIMITS.associationRuns;
  await trim("association_runs", "executed_at", LIMITS.associationRuns);
  return entry;
}

export async function updateRuntimeConfig(nextConfig) {
  const normalized = buildNormalizedConfig(nextConfig);
  await saveSetting("runtime_config", normalized);
  readDb().runtimeConfig = normalized;
  return normalized;
}

export async function updateCliq(next) {
  const normalized = { teams: next?.teams && typeof next.teams === "object" ? next.teams : {} };
  await saveSetting("cliq_bot", normalized);
  readDb().cliq = normalized;
  return normalized;
}

export async function updateAutoSync(next) {
  const normalized = normalizeAutoSync(next);
  await saveSetting("auto_sync", normalized);
  readDb().autoSync = normalized;
  return normalized;
}

export async function updateSpaceAdmins(next) {
  const normalized = normalizeTeamAccess(next);
  await saveSetting("space_admins", normalized);
  readDb().spaceAdmins = normalized;
  return normalized;
}

export async function updateTeamAccess(nextAccess) {
  const normalized = normalizeTeamAccess(nextAccess);
  await saveSetting("team_access", normalized);
  readDb().teamAccess = normalized;
  return normalized;
}

export async function clearHistoryStore(target = "all", actor = "admin") {
  const db = readDb();
  const note = async (action, tgt) => {
    const entry = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      actor,
      action,
      target: tgt,
      status: "success",
      details: {},
    };
    await insertAudit(entry);
    db.auditLogs.unshift(entry);
  };

  if (target === "runs" || target === "all") {
    await query("DELETE FROM association_runs");
    db.associationRuns = [];
  }
  if (target === "uploads" || target === "all") {
    await query("DELETE FROM upload_history");
    db.uploadHistory = [];
  }
  if (target === "audits" || target === "all") {
    await query("DELETE FROM audit_logs");
    db.auditLogs = [];
  }
  if (target === "runs") await note("EXECUTION_HISTORY_CLEARED", "associationRuns");
  if (target === "uploads") await note("UPLOAD_HISTORY_CLEARED", "uploadHistory");

  return {
    associationRuns: db.associationRuns.length,
    uploadHistory: db.uploadHistory.length,
    auditLogs: db.auditLogs.length,
  };
}


const TEAM_WORDS = ["vmdr", "native", "endpoint"];

/** Does an audit-log target belong ONLY to the given teams (e.g. "vmdr.csv", "vmdr,native")? */
function auditBelongsTo(entry, teams) {
  const text = `${entry.target || ""}`.toLowerCase();
  const mentioned = TEAM_WORDS.filter((w) => text.includes(w));
  return mentioned.length > 0 && mentioned.every((w) => teams.includes(w));
}

const runBelongsTo = (run, teams) => Array.isArray(run.teams) && run.teams.length > 0 && run.teams.every((t) => teams.includes(t));
const uploadBelongsTo = (upload, teams) => Boolean(upload.team) && teams.includes(upload.team);

/** History visible/clearable by a module admin: only entries that belong entirely to their modules. */
export function scopedHistory(teams) {
  const db = readDb();
  return {
    associationRuns: db.associationRuns.filter((r) => runBelongsTo(r, teams)),
    uploadHistory: db.uploadHistory.filter((u) => uploadBelongsTo(u, teams)),
    auditLogs: db.auditLogs.filter((a) => auditBelongsTo(a, teams)),
  };
}

export async function clearHistoryScoped(target, actor, teams) {
  const db = readDb();
  const scoped = scopedHistory(teams);
  const ids = (list) => list.map((x) => x.id).filter(Boolean);
  if (target === "runs" || target === "all") {
    const drop = new Set(ids(scoped.associationRuns));
    if (drop.size) await query("DELETE FROM association_runs WHERE id = ANY($1::uuid[])", [[...drop]]);
    db.associationRuns = db.associationRuns.filter((r) => !drop.has(r.id));
  }
  if (target === "uploads" || target === "all") {
    const drop = new Set(ids(scoped.uploadHistory));
    if (drop.size) await query("DELETE FROM upload_history WHERE id = ANY($1::uuid[])", [[...drop]]);
    db.uploadHistory = db.uploadHistory.filter((u) => !drop.has(u.id));
  }
  if (target === "audits" || target === "all") {
    const drop = new Set(ids(scoped.auditLogs));
    if (drop.size) await query("DELETE FROM audit_logs WHERE id = ANY($1::uuid[])", [[...drop]]);
    db.auditLogs = db.auditLogs.filter((a) => !drop.has(a.id));
  }
  const entry = {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    actor,
    action: "HISTORY_CLEARED",
    target: `${teams.join(",")}:${target}`,
    status: "success",
    details: {},
  };
  await insertAudit(entry);
  db.auditLogs.unshift(entry);
  const after = scopedHistory(teams);
  return {
    associationRuns: after.associationRuns.length,
    uploadHistory: after.uploadHistory.length,
    auditLogs: after.auditLogs.length,
  };
}
