import crypto from "node:crypto";
import session from "express-session";
import { env } from "../config/env.js";
import { readDb } from "../database/store.js";

const runtimeSessionSecret = env.sessionSecret && env.sessionSecret.length >= 32
  ? env.sessionSecret
  : crypto.randomBytes(32).toString("hex");

export const sessionMiddleware = session({
  name: "aw_sid",
  secret: runtimeSessionSecret,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: env.cookieSecure,
    // Session cookie (cleared when browser closes); server-side expiresAt enforces 480-min TTL
  },
});

export function validateAllowedHost(req, res, next) {
  if (!env.allowedHosts.length) return next();
  const rawHost = String(req.headers.host || "").toLowerCase();
  const hostname = rawHost.includes(":") ? rawHost.split(":")[0] : rawHost;
  if (!hostname || env.allowedHosts.includes(hostname)) {
    return next();
  }
  return res.status(404).type("text/plain").send("Not found.");
}

export function isSessionValid(req) {
  if (!req.session || req.session.authenticated !== true) return false;
  if (req.session.expiresAt && Date.now() > req.session.expiresAt) {
    return false;
  }
  return true;
}

export function requireAuth(req, res, next) {
  if (!isSessionValid(req)) {
    if (req.session && req.session.authenticated) {
      req.session.destroy(() => {});
    }
    return res.status(401).json({
      error: "Authentication required",
      code: "UNAUTHENTICATED",
      loginUrl: "/auth/login",
    });
  }
  req.session.expiresAt = Date.now() + env.sessionTtlMinutes * 60 * 1000;
  return next();
}

export function isAdminSession(req) {
  if (!isSessionValid(req)) return false;
  return req.session.user?.role === "admin" || req.session.adminAuthenticated === true;
}

export function requireAdmin(req, res, next) {
  if (!isSessionValid(req)) {
    return res.status(401).json({
      error: "Authentication required",
      code: "UNAUTHENTICATED",
      loginUrl: "/auth/login",
    });
  }
  if (!isAdminSession(req)) {
    return res.status(403).json({
      error: "Administrator privileges required for this operation.",
      code: "FORBIDDEN_ADMIN_ONLY",
    });
  }
  return next();
}

export function verifyScryptPassword(plainPassword, storedHash) {
  if (!plainPassword || !storedHash || !storedHash.includes(":")) return false;
  const [salt, expectedHex] = storedHash.split(":");
  if (!salt || !expectedHex) return false;
  try {
    const expectedBuf = Buffer.from(expectedHex, "hex");
    const derivedBuf = crypto.scryptSync(String(plainPassword), salt, expectedBuf.length, {
      N: 16384,
      r: 8,
      p: 1,
    });
    return (
      derivedBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(derivedBuf, expectedBuf)
    );
  } catch {
    return false;
  }
}

export function timingSafeEqualString(a, b) {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

export const ALL_SPACES = Object.freeze(["vmdr", "native", "endpoint"]);

/**
 * Resolves which team spaces (vmdr / native) the signed-in user may open.
 *  - Administrators always get both spaces.
 *  - Everyone else gets the spaces whose admin-managed bucket lists them (by email or email user-name).
 *  - A module admin sees only the module(s) they administer plus any bucket they are listed in.
 *  - A user who is not listed in any module and administers none has no access.
 *    so that an upgrade of an existing deployment does not lock everybody out.
 */
function matchesBucket(req, bucket) {
  const email = String(req.session.user?.email || "").trim().toLowerCase();
  const handle = email.split("@")[0];
  return bucket.includes(email) || Boolean(handle && bucket.includes(handle));
}

/**
 * Spaces this user administers. Super admins (ADMIN_ZOHO_EMAILS / password elevation) manage every space;
 * a module admin manages only the spaces whose admin list (set by a super admin) contains them.
 */
export function managedSpaces(req) {
  if (!isSessionValid(req)) return [];
  if (isAdminSession(req)) return [...ALL_SPACES];
  const { spaceAdmins } = readDb();
  return ALL_SPACES.filter((team) => matchesBucket(req, spaceAdmins?.[team] || []));
}

export function canManageSpace(req, team) {
  return managedSpaces(req).includes(String(team || "").toLowerCase());
}

export function requireAnyAdmin(req, res, next) {
  if (!isSessionValid(req)) {
    return res.status(401).json({ error: "Authentication required", code: "UNAUTHENTICATED", loginUrl: "/auth/login" });
  }
  if (!managedSpaces(req).length) {
    return res.status(403).json({ error: "Administrator privileges required for this operation.", code: "FORBIDDEN_ADMIN_ONLY" });
  }
  return next();
}

export function requireSpaceAdmin(paramName = "team") {
  return (req, res, next) => {
    if (!isSessionValid(req)) {
      return res.status(401).json({ error: "Authentication required", code: "UNAUTHENTICATED", loginUrl: "/auth/login" });
    }
    const team = String(req.params[paramName] || "").toLowerCase();
    if (!canManageSpace(req, team)) {
      return res.status(403).json({
        error: `You are not an administrator of the ${team.toUpperCase()} module.`,
        code: "FORBIDDEN_MODULE_ADMIN",
      });
    }
    return next();
  };
}

export function resolveSpaces(req) {
  if (!isSessionValid(req)) return [];
  if (isAdminSession(req)) return [...ALL_SPACES];
  const { teamAccess } = readDb();
  const managed = managedSpaces(req);
  const bucketed = ALL_SPACES.filter((team) => matchesBucket(req, teamAccess?.[team] || []));
  // A module admin sees only the module(s) they administer plus any bucket they were added to,
  // never the "open to everyone" fallback below.
  if (managed.length) return ALL_SPACES.filter((team) => managed.includes(team) || bucketed.includes(team));
  // Not listed anywhere: no access at all.
  return bucketed;
}

/** Blocks every API call for a signed-in user who has no module access at all (and is not an admin). */
export function requireSomeAccess(req, res, next) {
  if (isAdminSession(req) || managedSpaces(req).length || resolveSpaces(req).length) return next();
  return res.status(403).json({ error: "You have not been given access to any module. Ask an administrator.", code: "NO_ACCESS" });
}

export function accessConfigured() {
  const { teamAccess } = readDb();
  return ALL_SPACES.some((team) => (teamAccess?.[team] || []).length > 0);
}

export function requireSpaceParam(paramName = "team") {
  return (req, res, next) => {
    const team = String(req.params[paramName] || "").toLowerCase();
    if (!resolveSpaces(req).includes(team)) {
      return res.status(403).json({
        error: `You do not have access to the ${team.toUpperCase()} space.`,
        code: "FORBIDDEN_SPACE",
      });
    }
    return next();
  };
}
