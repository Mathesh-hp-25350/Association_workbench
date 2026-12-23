import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { monitorEventLoopDelay } from "node:perf_hooks";
import compression from "compression";
import express from "express";
import helmet from "helmet";
import { env, validateEnvironmentConfig } from "./config/env.js";
import {
  requireAuth,
  resolveSpaces,
  sessionMiddleware,
  validateAllowedHost,
} from "./middleware/auth.js";
import { startAutoSyncScheduler } from "./creator/syncService.js";
import { buildPendingSummary, formatSummaryMessages, startCliqScheduler } from "./cliq/cliqService.js";
import crypto from "node:crypto";
import { initStore } from "./database/store.js";
import apiRoutes from "./routes/apiRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import { readManifest, streamProtectedCsv } from "./uploads/csvManager.js";

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
        imgSrc: ["'self'", "data:", "https:"],
        connectSrc: ["'self'"],
        frameSrc: ["'self'", "https://accounts.zoho.in"],
        upgradeInsecureRequests: null,
      },
    },
    hsts: env.cookieSecure ? undefined : false,
    crossOriginOpenerPolicy: false,
    originAgentCluster: false,
    frameguard: { action: "sameorigin" },
    crossOriginEmbedderPolicy: false,
  })
);
// Performance evidence for the log: requests slower than 800 ms, and event-loop stalls (a busy or CPU-starved process).
app.use((req, res, next) => {
  const t0 = process.hrtime.bigint();
  res.on("finish", () => {
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    if (ms > 800) console.log(`[Slow] ${req.method} ${req.originalUrl.split("?")[0]} ${Math.round(ms)}ms (status ${res.statusCode})`);
  });
  next();
});
const loopDelay = monitorEventLoopDelay({ resolution: 20 });
loopDelay.enable();
setInterval(() => {
  const p99 = loopDelay.percentile(99) / 1e6;
  const max = loopDelay.max / 1e6;
  if (p99 > 100) console.log(`[Loop] event-loop delay p99=${Math.round(p99)}ms max=${Math.round(max)}ms (process is starved or blocked)`);
  loopDelay.reset();
}, 60000).unref();

app.use(compression());
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: false }));
app.use(validateAllowedHost);
app.use(sessionMiddleware);

// Health endpoint (non-sensitive operational check only)
// Public (no login) so Zoho Cliq can load the bot picture.
app.get("/bot-logo.png", (_req, res) => {
  res.set("Cache-Control", "public, max-age=86400");
  res.sendFile(path.join(path.dirname(fileURLToPath(import.meta.url)), "assets", "bot-logo.png"));
});

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "association-workbench",
    port: env.port,
    timestamp: new Date().toISOString(),
  });
});

// Authentication & Session Routes
app.use(authRoutes);

// Protected Shared CSV Assets (never exposed to unauthenticated requests)
const requireSpace = (team) => (req, res, next) =>
  resolveSpaces(req).includes(team)
    ? next()
    : res.status(403).json({ error: `You do not have access to the ${team.toUpperCase()} space.`, code: "FORBIDDEN_SPACE" });
app.get(["/shared-data/native.csv", "/native.csv"], requireAuth, requireSpace("native"), (_req, res) => {
  streamProtectedCsv("native", res);
});
app.get(["/shared-data/endpoint.csv", "/endpoint.csv"], requireAuth, requireSpace("endpoint"), (_req, res) => {
  streamProtectedCsv("endpoint", res);
});
app.get(["/shared-data/vmdr.csv", "/vmdr.csv"], requireAuth, requireSpace("vmdr"), (_req, res) => {
  streamProtectedCsv("vmdr", res);
});
app.get(["/shared-data/manifest.json", "/manifest.json"], requireAuth, async (_req, res, next) => {
  try {
    const manifest = await readManifest();
    res.setHeader("Cache-Control", "no-store");
    res.json(manifest);
  } catch (err) {
    next(err);
  }
});

// Protected API Routes
// Optional pull endpoint for a Zoho Cliq bot (Deluge invokeurl). Authenticated by the CLIQ_BOT_TOKEN header, not a login.
app.get("/bot/summary", async (req, res, next) => {
  try {
    const expected = env.cliqBotToken;
    const given = String(req.headers["x-cliq-token"] || "");
    const a = Buffer.from(expected);
    const b = Buffer.from(given);
    if (!expected || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return res.status(401).json({ error: "Invalid or missing X-Cliq-Token." });
    }
    const team = String(req.query.team || "vmdr").toLowerCase();
    const summary = await buildPendingSummary(team, Number(req.query.months) || 6);
    return res.json({ text: formatSummaryMessages(summary).join("\n\n"), total: summary.total, people: summary.rows.length });
  } catch (err) {
    return next(err);
  }
});

app.use("/api", apiRoutes);

// Serve built React SPA when not running behind Vite dev proxy
if (!env.isDevProxyMode) {
  if (fs.existsSync(env.clientDistDir)) {
    app.use(express.static(env.clientDistDir, { index: false, maxAge: "1y", immutable: true }));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api/") || req.path.startsWith("/auth/")) {
        return next();
      }
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      return res.sendFile(path.join(env.clientDistDir, "index.html"));
    });
  } else {
    app.get("/", (_req, res) => {
      res.status(503).type("html").send(`<!doctype html>
<html><body style="font-family:system-ui;background:#060913;color:#e2e8f0;padding:40px;">
<h2>Association Workbench Client Build Missing</h2>
<p>Run <code>npm run build</code> from <code>association-workbench/</code> and restart the server.</p>
</body></html>`);
    });
  }
}

// Global error handler (never expose internal stack traces or filesystem paths)
app.use((err, _req, res, _next) => {
  const statusCode = err?.statusCode || 500;
  console.error("[Server Error]", err?.message || err);
  res.status(statusCode).json({
    error: statusCode >= 500 ? "An internal server error occurred." : err.message,
  });
});

const warnings = validateEnvironmentConfig();
warnings.forEach((w) => console.warn(`[Config Warning] ${w}`));

try {
  await initStore();
  console.log("[DB] PostgreSQL connected.");
  startAutoSyncScheduler();
  startCliqScheduler();
} catch (err) {
  console.error(`\n[Startup Error] ${err.message}\n`);
  process.exit(1);
}

const server = app.listen(env.port, "0.0.0.0", () => {
  const hasNative = fs.existsSync(path.join(env.sharedDataDir, "native.csv"));
  const hasVmdr = fs.existsSync(path.join(env.sharedDataDir, "vmdr.csv"));
  console.log(`\n=======================================================`);
  console.log(`  Association Workbench Server`);
  console.log(`  Mode            : ${env.isDevProxyMode ? "API Proxy Backend" : "Unified Production Server"}`);
  console.log(`  Listening on    : http://localhost:${env.port}`);
  console.log(`  Zoho Redirect   : ${env.zohoRedirectUri}`);
  console.log(`  Zoho Scope      : ${env.zohoScope}`);
  console.log(`  Shared Data Dir : ${env.sharedDataDir}`);
  console.log(`  Datasets        : native.csv=${hasNative ? "FOUND" : "MISSING"}, vmdr.csv=${hasVmdr ? "FOUND" : "MISSING"}`);
  console.log(`=======================================================\n`);
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`\n[Startup Error] Port ${env.port} is already in use. Close the conflicting process or free port ${env.port} and retry.\n`);
    process.exit(1);
  }
  console.error("\n[Startup Error]", err.message);
  process.exit(1);
});
