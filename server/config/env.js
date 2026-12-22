import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WORKBENCH_ROOT = path.resolve(__dirname, "../..");

dotenv.config({ path: path.join(WORKBENCH_ROOT, ".env") });

const isDevProxyMode = process.argv.includes("--dev-proxy");
const publicPort = Number(process.env.PORT || 2404);
const internalApiPort = Number(process.env.INTERNAL_API_PORT || 2405);

function hasCsvFiles(dirPath) {
  try {
    return (
      fs.existsSync(path.join(dirPath, "native.csv")) ||
      fs.existsSync(path.join(dirPath, "vmdr.csv"))
    );
  } catch {
    return false;
  }
}

function resolveSharedDataDir() {
  const localDir = path.join(WORKBENCH_ROOT, "shared-data");
  const parentDir = path.resolve(WORKBENCH_ROOT, "../shared-data");
  const configured = process.env.SHARED_DATA_DIR
    ? path.resolve(WORKBENCH_ROOT, process.env.SHARED_DATA_DIR)
    : null;

  if (configured && hasCsvFiles(configured)) return configured;
  if (hasCsvFiles(localDir)) return localDir;
  if (hasCsvFiles(parentDir)) return parentDir;
  return configured || localDir;
}

export const env = {
  workbenchRoot: WORKBENCH_ROOT,
  clientDistDir: path.join(WORKBENCH_ROOT, "client", "dist"),
  nodeEnv: process.env.NODE_ENV || "development",
  isDevProxyMode,
  port: isDevProxyMode ? internalApiPort : publicPort,
  publicPort,
  internalApiPort,

  // Auto-resolves local ./shared-data or parent ../shared-data containing native.csv / vmdr.csv
  sharedDataDir: resolveSharedDataDir(),
  dataDir: path.resolve(WORKBENCH_ROOT, process.env.DATA_DIR || "./server/database"),

  // PostgreSQL (created and started by run.bat -> scripts/ensure-postgres.ps1, which also writes this into .env)
  databaseUrl: String(process.env.DATABASE_URL || "postgres://workbench:workbench@localhost:5433/association_workbench").trim(),

  // Zoho OAuth 2.0 configuration (preserved from Previous_project/auth.asp + profile userinfo scope)
  zohoClientId: String(process.env.ZOHO_CLIENT_ID || "1000.WAC86Z8NNKIJ70CH7T7PZGTYOOW3OM").trim(),
  // One shared Zoho refresh token (owner of the Zoho client) used by every auto sync, whoever enabled it.
  creatorRefreshToken: String(process.env.CREATOR_REFRESH_TOKEN || "").trim(),
  zohoClientSecret: String(process.env.ZOHO_CLIENT_SECRET || "").trim(),
  zohoScope: String(process.env.ZOHO_SCOPE || "aaaserver.profile.READ,ZOHOPEOPLE.forms.ALL,ZohoCreator.report.READ").trim(),
  zohoAuthUrl: String(process.env.ZOHO_AUTH_URL || "https://accounts.zoho.in/oauth/v2/auth").trim(),
  zohoTokenUrl: String(process.env.ZOHO_TOKEN_URL || "https://accounts.zoho.in/oauth/v2/token").trim(),
  zohoUserInfoUrl: String(process.env.ZOHO_USERINFO_URL || "https://accounts.zoho.in/oauth/user/info").trim(),
  zohoLogoutUrl: String(process.env.ZOHO_LOGOUT_URL || "https://accounts.zoho.in/logout").trim(),
  zohoRevokeUrl: String(process.env.ZOHO_REVOKE_URL || "https://accounts.zoho.in/oauth/v2/revoke/token").trim(),
  zohoRedirectUri: String(
    process.env.ZOHO_REDIRECT_URI || `http://localhost:${publicPort}/auth/callback`
  ).trim(),
  allowedHosts: String(
    process.env.ALLOWED_HOSTS ||
      "localhost,127.0.0.1,associationworkbench.csez.zohocorpin.com,associationworkbench.csez.zohocorp.in.com"
  )
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean),

  // Session & Security
  sessionSecret: String(process.env.SESSION_SECRET || "").trim(),
  cookieSecure: String(process.env.COOKIE_SECURE || "false").toLowerCase() === "true",
  sessionTtlMinutes: Math.max(15, Number(process.env.SESSION_TTL_MINUTES || 480)),

  // Admin RBAC
  adminUsername: String(process.env.ADMIN_USERNAME || "workbench_admin").trim(),
  adminPasswordHash: String(process.env.ADMIN_PASSWORD_HASH || "").trim(),
  adminZohoEmails: String(process.env.ADMIN_ZOHO_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),

  // Zoho Creator (RMT) report sync - uses the signed-in admin's OAuth token (scope ZohoCreator.report.READ)
  creatorApiBase: String(process.env.CREATOR_API_BASE || "https://www.zohoapis.in").trim().replace(/\/+$/, ""),
  creatorOwner: String(process.env.CREATOR_ACCOUNT_OWNER || "adventnetwebmaster").trim(),
  // Browser base for "Open in Creator" links (the API host is zohoapis.*, the app host is creatorapp.zoho.*)
  creatorAppBase: String(process.env.CREATOR_APP_BASE || "https://creatorapp.zoho.in").trim().replace(/\/+$/, ""),
  creatorApp: String(process.env.CREATOR_APP_LINK_NAME || "unified-rmt").trim(),
  creatorReports: {
    vmdr: String(process.env.CREATOR_REPORT_VMDR || "PV_SupportTktYetProcess").trim(),
    native: String(process.env.CREATOR_REPORT_NATIVE || "Agent_Remote_Notification_Tkt_Yet_To_Process").trim(),
    // Set CREATOR_REPORT_ENDPOINT in .env to the Creator report link name for Endpoint Security.
    endpoint: String(process.env.CREATOR_REPORT_ENDPOINT || "").trim(),
  },
  // Optional: lets a Zoho Cliq bot (Deluge) pull summaries from GET /bot/summary with header X-Cliq-Token
  cliqBotToken: String(process.env.CLIQ_BOT_TOKEN || "").trim(),
  creatorFieldConfig: String(process.env.CREATOR_FIELD_CONFIG || "all").trim(),
  creatorMaxRecords: Math.min(1000, Math.max(1, Number(process.env.CREATOR_MAX_RECORDS || 1000))),

  // CSV Upload Limits
  maxUploadBytes: Number(process.env.MAX_UPLOAD_BYTES || 100 * 1024 * 1024),
};

export function validateEnvironmentConfig() {
  const warnings = [];
  if (!process.env.DATABASE_URL) {
    warnings.push("DATABASE_URL is not set; using the default local PostgreSQL URL. Run run.bat to set up PostgreSQL automatically.");
  }
  if (!env.zohoClientSecret) {
    warnings.push("ZOHO_CLIENT_SECRET is not set. Zoho OAuth callback token exchange will fail until configured in .env.");
  }
  if (!env.sessionSecret || env.sessionSecret.length < 32) {
    warnings.push("SESSION_SECRET is missing or weak (<32 chars). Generating ephemeral runtime secret for this process.");
  }
  if (!env.adminPasswordHash) {
    warnings.push("ADMIN_PASSWORD_HASH is not set. Password-based admin elevation will be disabled (only ADMIN_ZOHO_EMAILS applies).");
  }
  if (!hasCsvFiles(env.sharedDataDir)) {
    warnings.push(`No native.csv or vmdr.csv found in ${env.sharedDataDir}. Upload CSVs in Data Management or verify SHARED_DATA_DIR.`);
  }
  return warnings;
}
