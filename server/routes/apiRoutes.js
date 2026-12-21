import path from "node:path";
import express from "express";
import multer from "multer";
import { env } from "../config/env.js";
import { getCreatorAccessToken } from "../creator/creatorSync.js";
import { computeNextRun, publicAutoSync, syncTeamFromCreator, validateAutoSyncInput } from "../creator/syncService.js";
import { sealToken } from "../creator/tokenVault.js";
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
  updateRuntimeConfig,
  updateTeamAccess,
} from "../database/store.js";
import {
  accessConfigured,
  isAdminSession,
  requireAdmin,
  requireAuth,
  resolveSpaces,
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
    res.json(workspace);
  } catch (err) {
    next(err);
  }
});

router.post("/association/run", requireAdmin, async (req, res, next) => {
  try {
    const teams = Array.isArray(req.body?.teams) && req.body.teams.length
      ? req.body.teams
      : ["native", "vmdr"];
    const actor = req.session.user?.email || req.session.user?.name || "admin";
    const runRecord = await runAssociationProcess({
      initiatedBy: actor,
      triggerType: req.body?.triggerType || "manual",
      teams,
    });
    const overview = await getDashboardOverview();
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

router.post("/datasets/upload/:team", requireAdmin, (req, res, next) => {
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
router.post("/datasets/sync/:team", requireAdmin, async (req, res, next) => {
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

// Automatic sync schedule (admin only). Enabling stores the admin's Zoho refresh token, encrypted, in the database.
router.get("/admin/auto-sync", requireAdmin, (_req, res) => {
  res.json({ autoSync: publicAutoSync() });
});

router.put("/admin/auto-sync", requireAdmin, async (req, res, next) => {
  try {
    const actor = req.session.user?.email || req.session.user?.name || "admin";
    const current = readDb().autoSync;
    const enabled = Boolean(req.body?.enabled);

    if (!enabled) {
      const off = await updateAutoSync({ ...current, enabled: false, tokenEnc: "", nextRunAt: null });
      await appendAuditLog({ actor, action: "AUTO_SYNC_DISABLED", target: "auto_sync", status: "success" });
      return res.json({ ok: true, autoSync: publicAutoSync(), disabled: Boolean(off) });
    }

    const settings = validateAutoSyncInput(req.body);
    const refreshToken = req.session.zohoTokens?.refreshToken;
    if (!refreshToken && !current.tokenEnc) {
      return res.status(400).json({
        error: "Your session has no Zoho refresh token. Sign out and sign in again, then save Auto sync.",
      });
    }
    const next = {
      ...current,
      ...settings,
      enabled: true,
      tokenEnc: refreshToken ? sealToken(refreshToken) : current.tokenEnc,
      configuredBy: refreshToken ? actor : current.configuredBy,
    };
    next.nextRunAt = computeNextRun(next);
    await updateAutoSync(next);
    await appendAuditLog({
      actor,
      action: "AUTO_SYNC_ENABLED",
      target: "auto_sync",
      status: "success",
      details: { mode: next.mode, intervalMinutes: next.intervalMinutes, times: next.times, teams: next.teams },
    });
    return res.json({ ok: true, autoSync: publicAutoSync() });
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

router.put("/config", requireAdmin, async (req, res, next) => {
  try {
    const incoming = req.body?.config || req.body || {};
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
    const [nativeData, vmdrData] = await Promise.all([
      spaces.includes("native") ? loadProcessedTeam("native") : Promise.resolve(empty),
      spaces.includes("vmdr") ? loadProcessedTeam("vmdr") : Promise.resolve(empty),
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

router.get("/admin/access", requireAdmin, (_req, res) => {
  const db = readDb();
  res.json({ teamAccess: db.teamAccess, accessConfigured: accessConfigured() });
});

router.put("/admin/access", requireAdmin, async (req, res, next) => {
  try {
    const incoming = req.body?.teamAccess || req.body || {};
    const updated = await updateTeamAccess(incoming);
    const actor = req.session.user?.email || req.session.user?.name || "admin";
    await appendAuditLog({
      actor,
      action: "TEAM_ACCESS_UPDATED",
      target: "team_access",
      status: "success",
      details: { vmdr: updated.vmdr.length, native: updated.native.length },
    });
    res.json({ ok: true, teamAccess: updated, accessConfigured: accessConfigured() });
  } catch (err) {
    next(err);
  }
});

router.get("/admin/overview", requireAdmin, async (_req, res, next) => {
  try {
    const db = readDb();
    const datasets = await getDatasetStatusSummary();
    const mem = process.memoryUsage();
    res.json({
      datasets,
      uploadHistory: db.uploadHistory,
      associationRuns: db.associationRuns.slice(0, 50),
      auditLogs: db.auditLogs.slice(0, 100),
      counts: {
        uploadHistory: db.uploadHistory.length,
        associationRuns: db.associationRuns.length,
        auditLogs: db.auditLogs.length,
      },
      config: db.runtimeConfig,
      teamAccess: db.teamAccess,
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
