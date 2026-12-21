import { appendAuditLog, readDb, updateCliq } from "../database/store.js";
import { loadProcessedTeam } from "../association/associationService.js";
import { ALLOWED_TEAMS } from "../uploads/csvManager.js";
import { openToken } from "../creator/tokenVault.js";
import { env } from "../config/env.js";

const TEAM_LABEL = { vmdr: "VMDR", native: "Native", endpoint: "Endpoint Security" };
const TICK_MS = 30 * 1000;
const MAX_CHUNK = 4500; // Cliq messages are limited to 5000 characters
const running = new Set();

function userError(message, statusCode = 400, code = "CLIQ_ERROR") {
  return Object.assign(new Error(message), { statusCode, code, userFacing: true });
}

// Only Zoho Cliq hosts are accepted as webhook targets (prevents the server being pointed at arbitrary URLs).
export function validateWebhookUrl(raw) {
  let url;
  try {
    url = new URL(String(raw || "").trim());
  } catch {
    throw userError("That is not a valid URL.");
  }
  const okHost = /(^|\.)cliq\.zoho\.(in|com|eu|com\.au|jp|sa|ca|uk)$/i.test(url.hostname);
  if (url.protocol !== "https:" || !okHost) {
    throw userError("The webhook URL must be an https://cliq.zoho.* address copied from Zoho Cliq.");
  }
  return url.toString();
}

/** First day of the month `months - 1` months back (so 6 = this month plus the 5 before it). */
function windowStart(months, now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth() - (months - 1), 1, 0, 0, 0, 0);
}

/** Pending tickets of the last N calendar months, counted per routed person (all months added together). */
export async function buildPendingSummary(team, months = 6) {
  if (!ALLOWED_TEAMS[team]) throw userError("Unknown module.");
  const m = Math.min(12, Math.max(1, Math.round(Number(months)) || 6));
  const start = windowStart(m);
  const ws = await loadProcessedTeam(team);
  const counts = new Map();
  let total = 0;
  for (const t of ws.tickets || []) {
    if (!t.__isPending) continue;
    const created = new Date(t.created_at);
    if (!Number.isFinite(created.getTime()) || created < start) continue;
    const who = String(t.__canonicalAssignee || t.__assignedTo || "unassigned").trim() || "unassigned";
    counts.set(who, (counts.get(who) || 0) + 1);
    total += 1;
  }
  const rows = [...counts.entries()].map(([person, count]) => ({ person, count })).sort((a, b) => b.count - a.count || a.person.localeCompare(b.person));
  return { team, months: m, start, total, rows };
}

const fmtDate = (d) => d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

/** Cliq-ready text: header plus an aligned monospace table (code block), split into <=4500 character messages. */
export function formatSummaryMessages(summary) {
  const label = TEAM_LABEL[summary.team] || summary.team;
  const head =
    `*${label} - Pending Ticket Summary*\n` +
    `Last ${summary.months} month${summary.months > 1 ? "s" : ""} (since ${fmtDate(summary.start)}) | Total pending: *${summary.total}* | People: *${summary.rows.length}*\n`;
  if (!summary.rows.length) return [`${head}\nNo pending tickets in this period.`];

  const nameW = Math.min(34, Math.max(6, ...summary.rows.map((r) => r.person.length)));
  const rankW = String(summary.rows.length).length;
  const cut = (raw) => { const v = raw.toUpperCase(); return v.length > nameW ? `${v.slice(0, nameW - 1)}~` : v; };
  const bar = (n) => "#".repeat(Math.max(1, Math.round((n / summary.rows[0].count) * 12)));
  const line = `+${"-".repeat(rankW + 2)}+${"-".repeat(nameW + 2)}+${"-".repeat(8)}+${"-".repeat(14)}+`;
  const row = (a, b, c, d) => `| ${a.padStart(rankW)} | ${b.padEnd(nameW)} | ${c.padStart(6)} | ${d.padEnd(12)} |`;
  const header = [line, row("#", "Person", "Count", "Share"), line];
  const lines = summary.rows.map((r, i) => row(String(i + 1), cut(r.person), String(r.count), bar(r.count)));

  const messages = [];
  let body = [...header];
  const flush = (last) => {
    const text = `${messages.length ? `*${label} (continued)*\n` : head}\n\`\`\`\n${body.join("\n")}${last ? `\n${line}` : ""}\n\`\`\``;
    messages.push(text);
  };
  for (const l of lines) {
    if (body.join("\n").length + l.length + 200 > MAX_CHUNK) {
      flush(false);
      body = [...header];
    }
    body.push(l);
  }
  flush(true);
  return messages;
}

// Bot picture is fixed for every module: set CLIQ_BOT_IMAGE (public https image link, e.g. the Desk logo) in .env.
const botImage = () => String(process.env.CLIQ_BOT_IMAGE || "").trim() || (appBase() ? `${appBase()}/bot-logo.png` : "");
/** Public address of the workbench (APP_BASE_URL, else the origin of the Zoho redirect URI). */
function appBase() {
  const explicit = String(process.env.APP_BASE_URL || "").trim().replace(/\/+$/, "");
  if (explicit) return explicit;
  try { return new URL(env.zohoRedirectUri).origin; } catch { return ""; }
}
const spaceLink = (team, person) => {
  const base = appBase();
  if (!base) return "";
  const q = new URLSearchParams({ scope: "pending" });
  if (person) q.set("person", person);
  return `${base}/space/${team}?${q.toString()}`;
};

const DEFAULT_BOT_NAME = { vmdr: "VMDR Bot", native: "Native Bot", endpoint: "Endpoint Bot" };
const MAX_TABLE_ROWS = 40;

function botIdentity(cfg = {}, team = "", withImage = true) {
  const saved = String(cfg.botName || "").trim() === "Association Bot" ? "" : cfg.botName; // old default saved earlier
  const name = String(saved || DEFAULT_BOT_NAME[team] || "Association Bot").trim().slice(0, 40);
  const bot = { name };
  const image = withImage ? botImage() : "";
  if (/^https:\/\//i.test(image)) bot.image = image;
  return bot;
}

/** Cliq message card: headline, KPI labels, share chart and ranking table (Cliq has no free HTML, cards are its rich format). */
export function buildRichPayload(summary, cfg = {}, { simple = false, links = true, buttons = true, image = true } = {}) {
  const label = TEAM_LABEL[summary.team] || summary.team;
  const period = `Last ${summary.months} month${summary.months > 1 ? "s" : ""} (since ${fmtDate(summary.start)})`;
  const rows = summary.rows;
  const top = rows.slice(0, 8);
  const slides = [
    {
      type: "label",
      title: "At a glance",
      data: [{ "Total pending": String(summary.total) }, { People: String(rows.length) }, { Period: period }],
    },
  ];
  if (rows.length) {
    if (!simple) slides.push({
      type: "percentage_chart",
      title: "Share of pending tickets (top 8)",
      data: top.map((r) => ({ label: `${r.person.toUpperCase()} (${r.count})`, value: String(Math.max(1, Math.round((r.count / (summary.total || 1)) * 100))) })),
    });
    const shown = rows.slice(0, MAX_TABLE_ROWS);
    slides.push({
      type: "table",
      title: "Pending tickets by person",
      data: {
        headers: ["Rank", "Person", "Pending"],
        rows: shown.map((r, i) => ({ Rank: String(i + 1), Person: r.person.toUpperCase(), Pending: String(r.count) })),
      },
    });
  }
  if (links && spaceLink(summary.team)) {
    slides.push({ type: "text", title: "Open in the workbench", data: `[Open ${label} pending tickets](${spaceLink(summary.team)})` });
  }
  return {
    text: `${label} pending summary: ${summary.total} tickets across ${rows.length} people (${period})`,
    bot: botIdentity(cfg, summary.team, image),
    card: { title: `${label} - Pending Ticket Summary`, theme: "modern-inline" },
    slides,
    ...(links && buttons && spaceLink(summary.team) ? { buttons: [{ label: `Open ${label} in Workbench`, type: "+", action: { type: "open.url", data: { web: spaceLink(summary.team) } } }] } : {}),
  };
}

async function postJson(webhookUrl, payload, cfg = {}) {
  const url = new URL(webhookUrl);
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  if (!res.ok) {
    const body = (await res.text().catch(() => "")).slice(0, 300);
    throw userError(`Zoho Cliq rejected the message (HTTP ${res.status}). ${body}`.trim(), 502, "CLIQ_POST_FAILED");
  }
}

/** Builds the summary for a team and posts it with the team's saved webhook. */
export async function sendSummaryNow(team, actor = "cliq-bot") {
  const cfg = readDb().cliq.teams?.[team];
  if (!cfg?.webhookEnc) throw userError("Save a Zoho Cliq webhook URL for this module first.");
  const webhookUrl = openToken(cfg.webhookEnc);
  if (!webhookUrl) throw userError("The saved webhook could not be read. Save the webhook URL again.");
  const summary = await buildPendingSummary(team, cfg.months);
  const messages = formatSummaryMessages(summary);
  let mode = "card";
  let cardError = "";
  // Most complete card first; each variant is retried without the bot picture (an unreachable picture makes Cliq refuse the whole message).
  const variants = [{ links: true, buttons: true }, { links: true, buttons: false }, { links: false }];
  const attempts = cfg.rich === false ? [] : variants.flatMap((v, i) => [
    { payload: buildRichPayload(summary, cfg, { ...v, image: true }), mode: ["card", "card-link-only", "card-no-links"][i] },
    { payload: buildRichPayload(summary, cfg, { ...v, image: false }), mode: ["card", "card-link-only", "card-no-links"][i], noImage: true },
  ]);
  let posted = false;
  let noImage = false;
  for (const attempt of attempts) {
    try {
      await postJson(webhookUrl, attempt.payload, cfg);
      posted = true;
      mode = attempt.mode;
      noImage = Boolean(attempt.noImage);
      break;
    } catch (err) {
      if (!cardError) cardError = err.message;
    }
  }
  if (!posted) {
    // Card rejected (or turned off): monospace table text, still under the bot identity.
    mode = "text";
    for (const text of messages) await postJson(webhookUrl, { text, bot: botIdentity(cfg, team, false) }, cfg);
  }
  await appendAuditLog({ actor, action: "CLIQ_SUMMARY_POSTED", target: `${team}.csv`, status: "success", details: { total: summary.total, people: summary.rows.length } });
  return { total: summary.total, people: summary.rows.length, messages: messages.length, mode, cardError, noImage };
}

// ---------------------------------------------------------------------------------------------------------------
// Schedule: chosen weekdays at chosen times (server local time)
// ---------------------------------------------------------------------------------------------------------------

export function validateCliqInput(input, existing = {}) {
  const times = [...new Set((Array.isArray(input?.times) ? input.times : []).map((t) => String(t).trim()))].sort();
  const days = [...new Set((Array.isArray(input?.days) ? input.days : []).map(Number).filter((d) => d >= 0 && d <= 6))].sort();
  const months = Math.round(Number(input?.months ?? existing.months ?? 6));
  if (!times.length || times.length > 6) throw userError("Add between 1 and 6 posting times.");
  if (!times.every((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t))) throw userError("Times must look like 09:30 (24-hour).");
  if (!days.length) throw userError("Pick at least one day of the week.");
  if (!Number.isFinite(months) || months < 1 || months > 12) throw userError("Months must be between 1 and 12.");
  const botName = String(input?.botName ?? existing.botName ?? "").trim().slice(0, 40);
  const rich = input?.rich === undefined ? existing.rich !== false : Boolean(input.rich);
  return { times, days, months, botName, rich };
}

export function computeNextCliqRun(cfg, from = new Date()) {
  const candidates = [];
  for (let offset = 0; offset <= 7; offset += 1) {
    const day = new Date(from);
    day.setDate(day.getDate() + offset);
    if (!(cfg.days || []).includes(day.getDay())) continue;
    (cfg.times || []).forEach((t) => {
      const [h, m] = t.split(":").map(Number);
      const d = new Date(day);
      d.setHours(h, m, 0, 0);
      if (d.getTime() > from.getTime()) candidates.push(d.getTime());
    });
  }
  return candidates.length ? new Date(Math.min(...candidates)).toISOString() : null;
}

export function publicCliq(teams = Object.keys(ALLOWED_TEAMS)) {
  const all = readDb().cliq.teams || {};
  const out = {};
  teams.forEach((team) => {
    const { webhookEnc, ...rest } = all[team] || {};
    out[team] = { enabled: false, days: [1, 2, 3, 4, 5], times: ["10:00"], months: 6, ...rest, hasWebhook: Boolean(webhookEnc) };
  });
  return out;
}

async function setTeamCliq(team, patch) {
  const db = readDb();
  const current = db.cliq.teams?.[team] || {};
  await updateCliq({ teams: { ...db.cliq.teams, [team]: { ...current, ...patch } } });
}

async function tick() {
  for (const [team, cfg] of Object.entries(readDb().cliq.teams || {})) {
    if (!ALLOWED_TEAMS[team] || !cfg.enabled || !cfg.webhookEnc || !cfg.nextRunAt) continue;
    if (Date.now() < new Date(cfg.nextRunAt).getTime() || running.has(team)) continue;
    running.add(team);
    let lastRun;
    try {
      const res = await sendSummaryNow(team, `${cfg.configuredBy || "admin"} (Cliq schedule)`);
      lastRun = { at: new Date().toISOString(), status: "success", message: `Posted ${res.people} people, ${res.total} pending.` };
    } catch (err) {
      lastRun = { at: new Date().toISOString(), status: "failed", message: err.message };
      await appendAuditLog({ actor: cfg.configuredBy || "cliq", action: "CLIQ_SUMMARY_FAILED", target: `${team}.csv`, status: "failed", details: { message: err.message } }).catch(() => {});
    } finally {
      running.delete(team);
    }
    const latest = readDb().cliq.teams?.[team] || cfg;
    await setTeamCliq(team, { lastRun, nextRunAt: latest.enabled ? computeNextCliqRun(latest) : null }).catch(() => {});
  }
}

export function startCliqScheduler() {
  Object.entries(readDb().cliq.teams || {}).forEach(([team, cfg]) => {
    if (cfg.enabled) console.log(`[Cliq] ${team}: days ${(cfg.days || []).join(",")} at ${(cfg.times || []).join(", ")}; next ${cfg.nextRunAt}`);
  });
  const timer = setInterval(tick, TICK_MS);
  timer.unref?.();
}
