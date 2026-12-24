import path from "node:path";
import express from "express";
import multer from "multer";
import { env } from "../config/env.js";
import { getCreatorAccessToken } from "../creator/creatorSync.js";
import { computeNextRun, publicAutoSync, syncTeamFromCreator, validateAutoSyncInput } from "../creator/syncService.js";
import { sealToken } from "../creator/tokenVault.js";
import {
  buildPendingSummary,
  computeNextCliqRun,
  formatSummaryMessages,
  publicCliq,
  sendSummaryNow,
  validateCliqInput,
  validateWebhookUrl,
} from "../cliq/cliqService.js";
import {
  getAnalyticsReport,
  getDashboardOverview,
  invalidateDatasetCache,
  loadProcessedTeam,
  recordUploadSnapshot,
  runAssociationProcess,
} from "../association/associationService.js";
import {
  appendAuditLog,
  clearHistoryStore,
  readDb,
  updateAutoSync,
  updateCliq,
  updateRuntimeConfig,
  updateSpaceAdmins,
  updateTeamAccess,
} from "../database/store.js";
import {
  accessConfigured,
  isAdminSession,
  managedSpaces,
  requireAdmin,
  requireAnyAdmin,
  requireSpaceAdmin,
  requireAuth,
  resolveSpaces,
  requireSomeAccess,
} from "../middleware/auth.js";
import {
  ALLOWED_TEAMS,
  getDatasetStatusSummary,
  validateAndSaveDatasetUpload,
} from "../uploads/csvManager.js";

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxUploadBytes,
    files: 1,
  },
  fileFilter(_req, file, cb) {
    const ext = path.extname(String(file.originalname || "")).toLowerCase();
    const mime = String(file.mimetype || "").toLowerCase();
    const allowedMime = !mime || mime.includes("csv") || mime === "text/plain" || mime === "application/vnd.ms-excel" || mime === "application/octet-stream";
    if (ext !== ".csv" || !allowedMime) {
      return cb(Object.assign(new Error("Only valid .csv files are permitted."), { statusCode: 400 }));
    }
    return cb(null, true);
  },
});

// Protect all /api/* routes (auth session & health check are handled prior to this router)
router.use(requireAuth);
router.use(requireSomeAccess);

router.get("/dashboard", async (req, res, next) => {
  try {
    const overview = await getDashboardOverview(resolveSpaces(req));
    res.json(overview);
  } catch (err) {
    next(err);
  }
});

router.get("/association/workspace/:team", async (req, res, next) => {
  try {
    const team = String(req.params.team || "").toLowerCase();
    if (!ALLOWED_TEAMS[team]) {
      return res.status(400).json({ error: "Invalid team. Expected 'native' or 'vmdr'." });
    }
    if (!resolveSpaces(req).includes(team)) {
      return res.status(403).json({
        error: `You do not have access to the ${team.toUpperCase()} space.`,
        code: "FORBIDDEN_SPACE",
      });
    }
    if (req.query.refresh === "1") {
      invalidateDatasetCache(team);
    }
    const workspace = await loadProcessedTeam(team);
    const report = env.creatorReports[team];
    const creatorUrl = report
      ? `${env.creatorAppBase}/${env.creatorOwner}/${env.creatorApp}/#Report:${report}`
      : "";
    res.json({ ...workspace, creatorUrl });
  } catch (err) {
    next(err);
  }
});

router.post("/association/run", requireAnyAdmin, async (req, res, next) => {
  try {
    // Module admins can only record snapshots for the modules they administer.
    const managed = managedSpaces(req);
    const requested = Array.isArray(req.body?.teams) && req.body.teams.length
      ? req.body.teams.map((t) => String(t).toLowerCase())
      : ["native", "vmdr", "endpoint"];
    const teams = requested.filter((t) => managed.includes(t));
    if (!teams.length) {
      return res.status(403).json({ error: "You are not an administrator of the requested module(s).", code: "FORBIDDEN_MODULE_ADMIN" });
    }
    const actor = req.session.user?.email || req.session.user?.name || "admin";
    const runRecord = await runAssociationProcess({
      initiatedBy: actor,
      triggerType: req.body?.triggerType || "manual",
      teams,
    });
    const overview = await getDashboardOverview(resolveSpaces(req));
    res.json({ ok: true, run: runRecord, overview });
  } catch (err) {
    next(err);
  }
});

router.get("/datasets/status", async (req, res, next) => {
  try {
    const spaces = resolveSpaces(req);
    const status = Object.fromEntries(
      Object.entries(await getDatasetStatusSummary()).filter(([team]) => spaces.includes(team))
    );
    const db = readDb();
    res.json({
      datasets: status,
      uploadHistory: db.uploadHistory.filter((u) => !u.team || spaces.includes(u.team)).slice(0, 50),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/datasets/upload/:team", requireSpaceAdmin("team"), (req, res, next) => {
  upload.single("file")(req, res, async (uploadErr) => {
    if (uploadErr) {
      const code = uploadErr.code === "LIMIT_FILE_SIZE" ? 413 : uploadErr.statusCode || 400;
      return res.status(code).json({
        error: uploadErr.code === "LIMIT_FILE_SIZE"
          ? `File exceeds ${Math.round(env.maxUploadBytes / (1024 * 1024))} MB upload limit.`
          : uploadErr.message,
      });
    }

    try {
      const team = String(req.params.team || "").toLowerCase();
      if (!ALLOWED_TEAMS[team]) {
        return res.status(400).json({ error: "Invalid dataset target. Expected 'native' or 'vmdr'." });
      }
      if (!req.file || !req.file.buffer) {
        return res.status(400).json({ error: "No CSV file uploaded under form field 'file'." });
      }

      const actor = req.session.user?.email || req.session.user?.name || "admin";
      const result = await validateAndSaveDatasetUpload({
        team,
        fileBuffer: req.file.buffer,
        originalName: req.file.originalname,
        uploadedBy: actor,
      });

      // Record ticket counts of this data sheet so the dashboard can trend them by upload date.
      await recordUploadSnapshot(team, result.uploadRecord.id);

      const datasetStatus = await getDatasetStatusSummary();
      res.json({ ...result, datasets: datasetStatus });
    } catch (err) {
      if (err.validation) {
        return res.status(err.statusCode || 400).json({
          error: err.message,
          validation: err.validation,
        });
      }
      next(err);
    }
  });
});

// Pull the current report straight from Zoho Creator (RMT) instead of uploading an exported CSV.
router.post("/datasets/sync/:team", requireSpaceAdmin("team"), async (req, res, next) => {
  try {
    const team = String(req.params.team || "").toLowerCase();
    const actor = req.session.user?.email || req.session.user?.name || "admin";
    const token = await getCreatorAccessToken(req);
    const result = await syncTeamFromCreator({ team, token, actor, dryRun: Boolean(req.body?.dryRun) });
    if (result.dryRun) return res.json(result);
    const datasetStatus = await getDatasetStatusSummary();
    return res.json({ ...result, datasets: datasetStatus });
  } catch (err) {
    if (err.validation) {
      return res.status(err.statusCode || 400).json({
        error: `${err.message} (Creator columns received: ${(err.validation.details?.headers || []).slice(0, 80).join(", ") || "none"})`,
        validation: err.validation,
      });
    }
    if (err.userFacing || err.code?.startsWith?.("CREATOR_")) {
      return res.status(err.statusCode || 502).json({ error: err.message, code: err.code });
    }
    return next(err);
  }
});

// Automatic sync schedule, per module. A module admin manages only the modules they administer.
// Enabling stores the saving admin's Zoho refresh token (encrypted) so syncs run while nobody is signed in.
router.get("/admin/auto-sync", requireAnyAdmin, (req, res) => {
  res.json({ autoSync: publicAutoSync(managedSpaces(req)) });
});

router.put("/admin/auto-sync", requireAnyAdmin, async (req, res, next) => {
  try {
    const team = String(req.body?.team || "").toLowerCase();
    if (!ALLOWED_TEAMS[team] || !managedSpaces(req).includes(team)) {
      return res.status(403).json({ error: `You are not an administrator of the ${team.toUpperCase() || "requested"} module.`, code: "FORBIDDEN_MODULE_ADMIN" });
    }
    const actor = req.session.user?.email || req.session.user?.name || "admin";
    const all = readDb().autoSync.teams || {};
    const current = all[team] || {};
    const enabled = Boolean(req.body?.enabled);

    if (!enabled) {
      await updateAutoSync({ teams: { ...all, [team]: { ...current, enabled: false, tokenEnc: "", nextRunAt: null } } });
      await appendAuditLog({ actor, action: "AUTO_SYNC_DISABLED", target: `${team}.csv`, status: "success" });
      return res.json({ ok: true, autoSync: publicAutoSync(managedSpaces(req)) });
    }

    const settings = validateAutoSyncInput(req.body, current);
    const refreshToken = req.session.zohoTokens?.refreshToken;
    if (!refreshToken && !current.tokenEnc && !env.creatorRefreshToken) {
      return res.status(400).json({
        error: "Your session has no Zoho refresh token. Sign out and sign in again, then save Auto sync.",
      });
    }
    const next = {
      ...current,
      ...settings,
      enabled: true,
      // With CREATOR_REFRESH_TOKEN set in .env every auto sync uses that one token, so the saving admin's own login is not stored.
      tokenEnc: env.creatorRefreshToken ? "" : refreshToken ? sealToken(refreshToken) : current.tokenEnc,
      configuredBy: env.creatorRefreshToken || refreshToken ? actor : current.configuredBy,
    };
    next.nextRunAt = computeNextRun(next);
    await updateAutoSync({ teams: { ...all, [team]: next } });
    await appendAuditLog({
      actor,
      action: "AUTO_SYNC_ENABLED",
      target: `${team}.csv`,
      status: "success",
      details: { mode: next.mode, intervalMinutes: next.intervalMinutes, times: next.times },
    });
    return res.json({ ok: true, autoSync: publicAutoSync(managedSpaces(req)) });
  } catch (err) {
    if (err.userFacing) return res.status(err.statusCode || 400).json({ error: err.message });
    return next(err);
  }
});

// Zoho Cliq bot: posts the per-person pending summary to a Cliq channel on a schedule. Module admins manage their modules only.
function requireCliqTeam(req, res) {
  const team = String(req.body?.team || req.query?.team || "").toLowerCase();
  if (!ALLOWED_TEAMS[team] || !managedSpaces(req).includes(team)) {
    res.status(403).json({ error: `You are not an administrator of the ${team.toUpperCase() || "requested"} module.`, code: "FORBIDDEN_MODULE_ADMIN" });
    return null;
  }
  return team;
}

router.get("/admin/cliq", requireAnyAdmin, (req, res) => {
  res.json({ cliq: publicCliq(managedSpaces(req)), botPullEnabled: Boolean(env.cliqBotToken) });
});

router.put("/admin/cliq", requireAnyAdmin, async (req, res, next) => {
  try {
    const team = requireCliqTeam(req, res);
    if (!team) return undefined;
    const actor = req.session.user?.email || req.session.user?.name || "admin";
    const all = readDb().cliq.teams || {};
    const current = all[team] || {};

    if (!req.body?.enabled) {
      // Keep the webhook and schedule even when posting is OFF, so "Post now" works after saving.
      let kept = { ...current, enabled: false, nextRunAt: null };
      if (String(req.body?.webhookUrl || "").trim()) kept.webhookEnc = sealToken(validateWebhookUrl(req.body.webhookUrl));
      try { kept = { ...kept, ...validateCliqInput(req.body, current), enabled: false, nextRunAt: null }; } catch { /* keep previous schedule */ }
      kept.configuredBy = actor;
      await updateCliq({ teams: { ...all, [team]: kept } });
      await appendAuditLog({ actor, action: "CLIQ_SCHEDULE_DISABLED", target: `${team}.csv`, status: "success" });
      return res.json({ ok: true, cliq: publicCliq(managedSpaces(req)) });
    }

    const settings = validateCliqInput(req.body, current);
    let webhookEnc = current.webhookEnc;
    if (String(req.body?.webhookUrl || "").trim()) webhookEnc = sealToken(validateWebhookUrl(req.body.webhookUrl));
    if (!webhookEnc) return res.status(400).json({ error: "Paste the Zoho Cliq webhook URL to enable posting." });

    const next = { ...current, ...settings, webhookEnc, enabled: true, configuredBy: actor };
    next.nextRunAt = computeNextCliqRun(next);
    await updateCliq({ teams: { ...all, [team]: next } });
    await appendAuditLog({ actor, action: "CLIQ_SCHEDULE_ENABLED", target: `${team}.csv`, status: "success", details: { days: next.days, times: next.times, months: next.months } });
    return res.json({ ok: true, cliq: publicCliq(managedSpaces(req)) });
  } catch (err) {
    if (err.userFacing) return res.status(err.statusCode || 400).json({ error: err.message });
    return next(err);
  }
});

// Preview (dryRun) shows the exact text; otherwise posts it to Cliq right now.
router.post("/admin/cliq/send", requireAnyAdmin, async (req, res, next) => {
  try {
    const team = requireCliqTeam(req, res);
    if (!team) return undefined;
    if (req.body?.dryRun) {
      const months = req.body?.months || readDb().cliq.teams?.[team]?.months || 6;
      const summary = await buildPendingSummary(team, months);
      return res.json({ ok: true, preview: formatSummaryMessages(summary).join("\n\n"), total: summary.total, people: summary.rows.length });
    }
    const actor = req.session.user?.email || req.session.user?.name || "admin";
    const result = await sendSummaryNow(team, actor);
    return res.json({ ok: true, ...result, cliq: publicCliq(managedSpaces(req)) });
  } catch (err) {
    if (err.userFacing) return res.status(err.statusCode || 400).json({ error: err.message });
    return next(err);
  }
});

router.get("/history", (req, res) => {
  const db = readDb();
  const statusFilter = String(req.query.status || "").trim().toLowerCase();
  const userFilter = String(req.query.user || "").trim().toLowerCase();
  const startDate = String(req.query.startDate || "").trim();
  const endDate = String(req.query.endDate || "").trim();

  const spaces = resolveSpaces(req);
  const runs = db.associationRuns.filter((run) => {
    if (Array.isArray(run.teams) && run.teams.length && !run.teams.some((t) => spaces.includes(t))) return false;
    if (statusFilter && statusFilter !== "all" && String(run.status).toLowerCase() !== statusFilter) return false;
    if (userFilter && !String(run.initiatedBy || "").toLowerCase().includes(userFilter)) return false;
    const day = String(run.executedAt || "").slice(0, 10);
    if (startDate && day < startDate) return false;
    if (endDate && day > endDate) return false;
    return true;
  });

  res.json({
    runs,
    total: runs.length,
  });
});

router.get("/analytics", async (req, res, next) => {
  try {
    const team = String(req.query.team || "all").toLowerCase();
    const startDate = String(req.query.startDate || "").trim();
    const endDate = String(req.query.endDate || "").trim();
    const spaces = resolveSpaces(req);
    if (team !== "all" && !spaces.includes(team)) {
      return res.status(403).json({ error: `You do not have access to the ${team.toUpperCase()} space.`, code: "FORBIDDEN_SPACE" });
    }
    const report = await getAnalyticsReport({ team, startDate, endDate, spaces });
    res.json(report);
  } catch (err) {
    next(err);
  }
});

router.get("/config", (_req, res) => {
  const db = readDb();
  res.json({ config: db.runtimeConfig });
});

// A module admin may only change the settings of the modules they administer; everything else is kept as saved.
function scopeConfigToSpaces(current, incoming, managed) {
  const next = { ...current };
  const take = (key) => {
    if (incoming[key] !== undefined) next[key] = incoming[key];
  };
  if (managed.includes("native")) ["nativeDebuggerNames", "nativeAssigneeNames"].forEach(take);
  if (managed.includes("endpoint")) ["endpointDebuggerNames", "endpointAssigneeNames"].forEach(take);
  if (managed.includes("vmdr")) ["vmdrDebuggerNames", "vmdrDeveloperGroups", "vmdrCurrentGroups"].forEach(take);
  next.supportSplitRules = { ...(current.supportSplitRules || {}) };
  for (const team of managed) {
    if (incoming.supportSplitRules?.[team]) next.supportSplitRules[team] = incoming.supportSplitRules[team];
  }
  return next;
}

router.put("/config", requireAnyAdmin, async (req, res, next) => {
  try {
    const submitted = req.body?.config || req.body || {};
    const incoming = isAdminSession(req)
      ? submitted
      : scopeConfigToSpaces(readDb().runtimeConfig, submitted, managedSpaces(req));
    const updated = await updateRuntimeConfig(incoming);
    invalidateDatasetCache();
    const actor = req.session.user?.email || req.session.user?.name || "admin";
    await appendAuditLog({
      actor,
      action: "RUNTIME_CONFIG_UPDATED",
      target: "association_rules",
      status: "success",
    });
    res.json({ ok: true, config: updated });
  } catch (err) {
    next(err);
  }
});

router.get("/search", async (req, res, next) => {
  try {
    const query = String(req.query.q || "").trim().toLowerCase();
    if (!query || query.length < 2) {
      return res.json({ results: [] });
    }
    const spaces = resolveSpaces(req);
    const empty = { tickets: [] };
    const [nativeData, vmdrData, endpointData] = await Promise.all([
      spaces.includes("native") ? loadProcessedTeam("native") : Promise.resolve(empty),
      spaces.includes("vmdr") ? loadProcessedTeam("vmdr") : Promise.resolve(empty),
      spaces.includes("endpoint") ? loadProcessedTeam("endpoint") : Promise.resolve(empty),
    ]);

    const matches = [];
    const scan = (team, tickets) => {
      for (const t of tickets) {
        if (matches.length >= 25) break;
        const hay = [
          t.ticket_id,
          t.ticket_subject,
          t.module,
          t.ticket_classification,
          t.status,
          t.association_id,
          t.__assignedTo,
          ...(t.developers || []),
        ]
          .join(" ")
          .toLowerCase();
        if (hay.includes(query)) {
          matches.push({
            team,
            ticket_id: t.ticket_id,
            ticket_subject: t.ticket_subject || t.module || t.ticket_classification || "Support Ticket",
            status: t.status,
            module: t.module,
            isPending: t.__isPending,
            category: t.__category,
            assignedTo: t.__canonicalAssignee || t.__assignedTo || "",
            created_at: t.created_at,
          });
        }
      }
    };

    scan("native", nativeData.tickets);
    scan("vmdr", vmdrData.tickets);
    scan("endpoint", endpointData.tickets);
    res.json({ results: matches });
  } catch (err) {
    next(err);
  }
});

router.get("/notifications", (req, res) => {
  const db = readDb();
  const isAdmin = isAdminSession(req);
  const items = isAdmin
    ? db.auditLogs.slice(0, 20)
    : db.auditLogs
        .filter((log) => ["DATASET_UPLOAD_COMMITTED", "ASSOCIATION_RUN_EXECUTED"].includes(log.action))
        .slice(0, 20);
  res.json({ notifications: items });
});

function scopeTeamLists(lists, managed) {
  return Object.fromEntries(Object.entries(lists || {}).filter(([team]) => managed.includes(team)));
}

router.get("/admin/access", requireAnyAdmin, (req, res) => {
  const db = readDb();
  res.json({ teamAccess: scopeTeamLists(db.teamAccess, managedSpaces(req)), accessConfigured: accessConfigured() });
});

router.put("/admin/access", requireAnyAdmin, async (req, res, next) => {
  try {
    const submitted = req.body?.teamAccess || req.body || {};
    const managed = managedSpaces(req);
    const incoming = { ...readDb().teamAccess };
    for (const team of managed) {
      if (Array.isArray(submitted[team])) incoming[team] = submitted[team];
    }
    const updated = await updateTeamAccess(incoming);
    const actor = req.session.user?.email || req.session.user?.name || "admin";
    await appendAuditLog({
      actor,
      action: "TEAM_ACCESS_UPDATED",
      target: "team_access",
      status: "success",
      details: { vmdr: updated.vmdr.length, native: updated.native.length },
    });
    res.json({ ok: true, teamAccess: scopeTeamLists(updated, managed), accessConfigured: accessConfigured() });
  } catch (err) {
    next(err);
  }
});

// Module admins per space. A super admin edits every module; a module admin can add or remove admins of THEIR modules only.
router.get("/admin/space-admins", requireAnyAdmin, (req, res) => {
  res.json({ spaceAdmins: scopeTeamLists(readDb().spaceAdmins, managedSpaces(req)) });
});

router.put("/admin/space-admins", requireAnyAdmin, async (req, res, next) => {
  try {
    const submitted = req.body?.spaceAdmins || req.body || {};
    const managed = managedSpaces(req);
    const merged = { ...readDb().spaceAdmins };
    for (const team of managed) {
      if (Array.isArray(submitted[team])) merged[team] = submitted[team];
    }
    const updated = await updateSpaceAdmins(merged);
    const actor = req.session.user?.email || req.session.user?.name || "admin";
    await appendAuditLog({
      actor,
      action: "SPACE_ADMINS_UPDATED",
      target: managed.join(","),
      status: "success",
      details: Object.fromEntries(managed.map((t) => [t, updated[t]])),
    });
    res.json({ ok: true, spaceAdmins: scopeTeamLists(updated, managed) });
  } catch (err) {
    next(err);
  }
});

router.get("/admin/overview", requireAnyAdmin, async (req, res, next) => {
  try {
    const db = readDb();
    const superAdmin = isAdminSession(req);
    const managed = managedSpaces(req);
    const datasets = Object.fromEntries(
      Object.entries(await getDatasetStatusSummary()).filter(([team]) => managed.includes(team))
    );
    const mem = process.memoryUsage();
    // Super admins see everything; a module admin sees only history that belongs entirely to their modules.
    // Only super admins see the history and audit log; module admins get none of it.
    const scope = superAdmin
      ? { uploadHistory: db.uploadHistory, associationRuns: db.associationRuns, auditLogs: db.auditLogs }
      : { uploadHistory: [], associationRuns: [], auditLogs: [] };
    res.json({
      datasets,
      isSuperAdmin: superAdmin,
      managedSpaces: managed,
      uploadHistory: scope.uploadHistory,
      associationRuns: scope.associationRuns.slice(0, 50),
      auditLogs: scope.auditLogs.slice(0, 100),
      counts: {
        uploadHistory: scope.uploadHistory.length,
        associationRuns: scope.associationRuns.length,
        auditLogs: scope.auditLogs.length,
      },
      config: db.runtimeConfig,
      teamAccess: scopeTeamLists(db.teamAccess, managed),
      spaceAdmins: scopeTeamLists(db.spaceAdmins, managed),
      accessConfigured: accessConfigured(),
      system: {
        status: "healthy",
        nodeVersion: process.version,
        platform: process.platform,
        uptimeSeconds: Math.round(process.uptime()),
        memoryRssMb: Math.round(mem.rss / (1024 * 1024)),
        heapUsedMb: Math.round(mem.heapUsed / (1024 * 1024)),
        zohoConfigured: Boolean(env.zohoClientSecret),
        maxUploadMb: Math.round(env.maxUploadBytes / (1024 * 1024)),
      },
    });
  } catch (err) {
    next(err);
  }
});


// ---- Audit log browser (super admin only): filtered, paged ------------------------------------------------------------
const AUDIT_CATEGORIES = {
  data: /DATASET_|ASSOCIATION_RUN/,
  schedules: /AUTO_SYNC|CLIQ_/,
  access: /ELEVATION|TEAM_ACCESS|SPACE_ADMINS|RUNTIME_CONFIG/,
  signin: /ZOHO_|USER_GLOBAL_LOGOUT/,
  cleanup: /HISTORY_CLEARED/,
};
const auditCategory = (action) => Object.entries(AUDIT_CATEGORIES).find(([, re]) => re.test(String(action || "")))?.[0] || "other";

router.get("/admin/audit", requireAdmin, (req, res) => {
  const db = readDb();
  const q = String(req.query.q || "").trim().toLowerCase();
  const status = String(req.query.status || "").toLowerCase();
  const category = String(req.query.category || "").toLowerCase();
  const actor = String(req.query.actor || "");
  const sinceMs = Number(req.query.sinceHours) > 0 ? Date.now() - Number(req.query.sinceHours) * 3600 * 1000 : 0;
  const pageSize = Math.min(100, Math.max(5, Number(req.query.pageSize) || 25));
  const page = Math.max(1, Number(req.query.page) || 1);

  const base = db.auditLogs.map((l) => ({ ...l, category: auditCategory(l.action) }));
  const inWindow = sinceMs ? base.filter((l) => new Date(l.timestamp).getTime() >= sinceMs) : base;
  const matches = inWindow.filter((l) => {
    if (status && String(l.status || "").toLowerCase() !== status) return false;
    if (actor && l.actor !== actor) return false;
    if (q && !`${l.actor} ${l.action} ${l.target} ${JSON.stringify(l.details || {})}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const categoryCounts = { all: matches.length };
  matches.forEach((l) => { categoryCounts[l.category] = (categoryCounts[l.category] || 0) + 1; });
  const filtered = category && category !== "all" ? matches.filter((l) => l.category === category) : matches;
  const dayAgo = Date.now() - 24 * 3600 * 1000;

  res.json({
    items: filtered.slice((page - 1) * pageSize, page * pageSize),
    total: filtered.length,
    page,
    pageSize,
    pages: Math.max(1, Math.ceil(filtered.length / pageSize)),
    categoryCounts,
    actors: [...new Set(base.map((l) => l.actor))].sort(),
    summary: {
      total: base.length,
      last24h: base.filter((l) => new Date(l.timestamp).getTime() >= dayAgo).length,
      failed: base.filter((l) => String(l.status).toLowerCase() === "failed" || String(l.status).toLowerCase() === "error").length,
    },
    counts: { auditLogs: db.auditLogs.length, associationRuns: db.associationRuns.length, uploadHistory: db.uploadHistory.length },
  });
});

router.delete("/admin/history/:target", requireAdmin, async (req, res, next) => {
  try {
    const target = String(req.params.target || "").toLowerCase();
    if (!["runs", "uploads", "audits", "all"].includes(target)) {
      return res.status(400).json({ error: "Invalid clear target. Expected runs, uploads, audits, or all." });
    }
    const actor = req.session.user?.email || req.session.user?.name || "admin";
    const counts = await clearHistoryStore(target, actor);
    res.json({ ok: true, target, counts });
  } catch (err) {
    next(err);
  }
});

export default router;
