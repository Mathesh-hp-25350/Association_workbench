import { refreshZohoAccessToken } from "../authentication/zohoAuth.js";
import { env } from "../config/env.js";

function syncError(message, { statusCode = 502, code = "CREATOR_ERROR", details } = {}) {
  return Object.assign(new Error(message), { statusCode, code, details });
}

/** Access token of the signed-in user (refreshed when about to expire). */
export async function getCreatorAccessToken(req) {
  const tokens = req.session?.zohoTokens;
  if (!tokens?.accessToken) {
    throw syncError("No Zoho access token in this session. Sign out and sign in again.", {
      statusCode: 401,
      code: "CREATOR_NO_TOKEN",
    });
  }
  if (tokens.refreshToken && Number(tokens.expiresAt || 0) - Date.now() < 90 * 1000) {
    const refreshed = await refreshZohoAccessToken(tokens.refreshToken);
    if (refreshed.ok) {
      tokens.accessToken = refreshed.accessToken;
      tokens.expiresAt = Date.now() + refreshed.expiresIn * 1000;
      await new Promise((resolve) => req.session.save(() => resolve()));
    }
  }
  return tokens.accessToken;
}

const REAUTH_MESSAGE =
  "Zoho refused the Creator request. Make sure ZohoCreator.report.READ is in ZOHO_SCOPE (.env), restart the server, " +
  "then sign out and sign in again so Zoho asks for Creator permission - and that your account can open the report in Creator.";

async function fetchPage(token, report, cursor, maxRecords) {
  const url = new URL(`${env.creatorApiBase}/creator/v2.1/data/${env.creatorOwner}/${env.creatorApp}/report/${report}`);
  url.searchParams.set("max_records", String(maxRecords));
  if (env.creatorFieldConfig) url.searchParams.set("field_config", env.creatorFieldConfig);
  const headers = { Authorization: `Zoho-oauthtoken ${token}`, Accept: "application/json" };
  if (cursor) headers.record_cursor = cursor;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);
  let res;
  try {
    res = await fetch(url, { headers, signal: controller.signal });
  } catch (err) {
    throw syncError(`Could not reach Zoho Creator (${err?.message || "network error"}).`);
  } finally {
    clearTimeout(timer);
  }

  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }

  if (res.status === 401 || res.status === 403 || body?.code === 1130) {
    throw syncError(REAUTH_MESSAGE, { statusCode: 403, code: "CREATOR_AUTH", details: body });
  }
  // 9280 / 204 = report has no records
  if (res.status === 204 || body?.code === 9280) return { records: [], cursor: null };
  if (!res.ok || (body && body.code !== undefined && body.code !== 3000)) {
    throw syncError(
      `Creator API error ${res.status}${body?.code ? ` (code ${body.code})` : ""}: ${body?.message || text.slice(0, 200) || "unknown"}`,
      { code: "CREATOR_API", details: body }
    );
  }
  return { records: Array.isArray(body?.data) ? body.data : [], cursor: res.headers.get("record_cursor") || null };
}

/** Fetches every record of a report, following the record_cursor header. */
export async function fetchReportRecords(token, team) {
  const report = env.creatorReports[team];
  if (!report) throw syncError(`No Creator report is configured for ${team}. Set CREATOR_REPORT_${team.toUpperCase()} in .env and restart the service.`, { statusCode: 400 });

  const records = [];
  let cursor = null;
  let pageSize = env.creatorMaxRecords;
  for (let page = 0; page < 300; page += 1) {
    let result;
    try {
      result = await fetchPage(token, report, cursor, pageSize);
    } catch (err) {
      // Some accounts only allow 200 records per request
      if (page === 0 && pageSize > 200 && err.code === "CREATOR_API" && /max_records|limit/i.test(err.message)) {
        pageSize = 200;
        result = await fetchPage(token, report, cursor, pageSize);
      } else {
        throw err;
      }
    }
    records.push(...result.records);
    cursor = result.cursor;
    if (!cursor || result.records.length === 0) break;
  }
  return { report, records };
}

function cellValue(value, hint = "") {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.map((v) => cellValue(v, hint)).filter(Boolean).join("; ");
  if (typeof value === "object") {
    // Link-style lookups come back as {"value": "<id>", "url": "https://..."}: keep the url for URL columns, the value otherwise
    if (value.url !== undefined && /url|link|navigation|href/i.test(hint)) return cellValue(value.url);
    if (value.zc_display_value !== undefined) return cellValue(value.zc_display_value, hint);
    if (value.display_value !== undefined) return cellValue(value.display_value, hint);
    if (value.value !== undefined) return cellValue(value.value, hint);
    if (value.url !== undefined) return cellValue(value.url);
    return JSON.stringify(value);
  }
  return String(value);
}

// Creator API field link names (report "unified-rmt") -> the column names of the exported CSV the engine understands.
const API_TO_EXPORT_HEADER = {
  suptktzcid_supticketid: "Support Ticket ID",
  suptktzcid_ticketcreatedtime: "TicketCreatedTime",
  suptktzcid_ticketclosedtime: "TicketClosedTime",
  suptktzcid_developers: "Developers",
  suptktzcid_ticketsubject: "TicketSubject",
  suptktzcid_problemdescription: "ProblemDescription",
  suptktzcid_ticketclassification: "TicketClassification",
  suptktzcid_suptktstatuszcid: "Support Ticket Status",
  suptktzcid_departmentzcid: "Department",
  suptktzcid_osplatform: "OSPlatform",
  suptktmodzcid_modname: "Support Ticket Module",
  customer_description: "Customer Description",
  suptktzcid_support_ticket_state: "Support Ticket State",
  suptktzcid_fx_developer_involved: "Developer_Involved",
  suptktzcid_threadscount: "ThreadsCount",
  suptktzcid_url_for_navigation: "Support Ticket URL",
};

// Same normalisation the engine applies to headers: "SupTktZCID.SupTicketID" -> "suptktzcid_supticketid"
const normalizeKey = (key) => String(key).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");

function csvEscape(text) {
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * Flattens Creator JSON records into CSV text. Column names are the Creator field link names; the association
 * engine normalizes headers (case / underscores), so "Support_Ticket_ID" maps like "Support Ticket ID".
 * Creator's own record "ID" is renamed so it can never be mistaken for the support ticket id.
 */
export function recordsToCsv(records) {
  const headers = [];
  const seen = new Set();
  records.forEach((record) => {
    Object.keys(record).forEach((key) => {
      if (!seen.has(key)) {
        seen.add(key);
        headers.push(key);
      }
    });
  });
  const usedTargets = new Set();
  const labels = new Map();
  headers.forEach((key) => {
    let label = key === "ID" ? "Creator_Record_ID" : key;
    const mapped = API_TO_EXPORT_HEADER[normalizeKey(key)];
    // Never rename onto a column the report already has, or map two fields onto the same target
    if (mapped && !seen.has(mapped) && !usedTargets.has(mapped)) {
      label = mapped;
      usedTargets.add(mapped);
    }
    labels.set(key, label);
  });
  const headerLabel = (key) => labels.get(key) ?? key;
  const lines = [headers.map((h) => csvEscape(headerLabel(h))).join(",")];
  records.forEach((record) => {
    lines.push(headers.map((h) => csvEscape(cellValue(record[h], `${h} ${headerLabel(h)}`))).join(","));
  });
  return { csv: lines.join("\r\n"), headers: headers.map(headerLabel) };
}
