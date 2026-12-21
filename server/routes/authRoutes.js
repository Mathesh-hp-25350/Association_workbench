import crypto from "node:crypto";
import express from "express";
import { env } from "../config/env.js";
import { appendAuditLog } from "../database/store.js";
import {
  isAdminSession,
  isSessionValid,
  requireAuth,
  managedSpaces,
  resolveSpaces,
  timingSafeEqualString,
  verifyScryptPassword,
} from "../middleware/auth.js";
import {
  buildZohoAuthorizeUrl,
  buildZohoLogoutUrl,
  exchangeZohoAuthorizationCode,
  fetchZohoUserInfo,
  refreshZohoAccessToken,
  revokeZohoToken,
} from "../authentication/zohoAuth.js";

const router = express.Router();
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000; // 600s, matching auth.asp
const activeTokenRefreshes = new Map();

async function refreshSessionTokenSafely(req) {
  const sessionId = req.sessionID;
  if (activeTokenRefreshes.has(sessionId)) {
    return activeTokenRefreshes.get(sessionId);
  }
  const promise = (async () => {
    try {
      const refreshToken = req.session.zohoTokens?.refreshToken;
      if (!refreshToken) return { ok: false };
      const refreshed = await refreshZohoAccessToken(refreshToken);
      if (refreshed.ok && req.session.zohoTokens) {
        req.session.zohoTokens.accessToken = refreshed.accessToken;
        req.session.zohoTokens.expiresAt = Date.now() + refreshed.expiresIn * 1000;
      }
      return refreshed;
    } finally {
      activeTokenRefreshes.delete(sessionId);
    }
  })();
  activeTokenRefreshes.set(sessionId, promise);
  return promise;
}

function sanitizeReturnTo(raw) {
  const value = String(raw || "/").trim();
  if (/^\/(?!\/)/.test(value) && !value.startsWith("/auth/")) {
    return value;
  }
  return "/";
}

function renderAuthErrorHtml(statusCode, title, message) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} - Association Workbench</title>
  <style>
    body {
      margin: 0; min-height: 100vh; display: grid; place-items: center;
      background: #060913; color: #e2e8f0; font-family: Inter, system-ui, sans-serif; padding: 24px;
    }
    .card {
      max-width: 480px; width: 100%; padding: 32px; border-radius: 16px;
      background: rgba(15, 23, 42, 0.85); border: 1px solid rgba(148, 163, 184, 0.2);
      box-shadow: 0 24px 48px rgba(0, 0, 0, 0.45);
    }
    h1 { margin: 0 0 12px; font-size: 1.35rem; color: #f87171; }
    p { margin: 0 0 24px; color: #94a3b8; line-height: 1.6; }
    .btn {
      display: inline-block; padding: 10px 18px; border-radius: 10px;
      background: linear-gradient(135deg, #0ea5e9, #6366f1); color: #fff;
      text-decoration: none; font-weight: 600;
    }
    .meta { margin-top: 16px; font-size: 0.8rem; color: #64748b; }
  </style>
</head>
<body>
  <div class="card">
    <h1>${title}</h1>
    <p>${message}</p>
    <a class="btn" href="/auth/login">Retry Zoho One Sign-In</a>
    <div class="meta">HTTP ${statusCode}</div>
  </div>
</body>
</html>`;
}

// Initiate interactive Zoho OAuth 2.0 Authorization Code flow
router.get("/auth/login", (req, res) => {
  if (isSessionValid(req) && req.query.prompt !== "login") {
    return res.redirect("/");
  }

  const state = crypto.randomBytes(32).toString("hex");
  req.session.oauthState = {
    value: state,
    createdAt: Date.now(),
    silentTopLevel: false,
    returnTo: sanitizeReturnTo(req.query.returnTo),
  };

  const prompt = req.query.prompt === "login" ? "login" : undefined;

  req.session.save((err) => {
    if (err) {
      return res
        .status(500)
        .send(renderAuthErrorHtml(500, "Session Error", "Could not initialize authentication state."));
    }
    return res.redirect(buildZohoAuthorizeUrl(state, { prompt }));
  });
});

// Top-level silent Zoho SSO check (prompt=none, access_type=online) with 10-min rate guard
router.get("/auth/sso-verify", (req, res) => {
  const returnTo = sanitizeReturnTo(req.query.returnTo);
  if (!isSessionValid(req)) {
    return res.redirect("/?sso_ended=1");
  }

  const now = Date.now();
  const recentChecks = Array.isArray(req.session.ssoVerifyTimestamps)
    ? req.session.ssoVerifyTimestamps.filter((ts) => now - ts < 10 * 60 * 1000)
    : [];

  // Hard cap at 6 silent SSO checks per 10 minutes so we never trigger Zoho's 10/10min OAuth rate limit
  if (recentChecks.length >= 6) {
    req.session.ssoVerifyTimestamps = recentChecks;
    req.session.lastSsoVerifiedAt = now;
    return req.session.save(() => res.redirect(returnTo));
  }

  recentChecks.push(now);
  req.session.ssoVerifyTimestamps = recentChecks;

  const state = crypto.randomBytes(32).toString("hex");
  req.session.oauthState = {
    value: state,
    createdAt: now,
    silentTopLevel: true,
    returnTo,
  };

  req.session.save((err) => {
    if (err) {
      return res.redirect(returnTo);
    }
    return res.redirect(buildZohoAuthorizeUrl(state, { prompt: "none", accessType: "online" }));
  });
});

// Zoho OAuth 2.0 Callback
router.get("/auth/callback", async (req, res) => {
  const errorParam = String(req.query.error || "").trim();
  const code = String(req.query.code || "");
  const returnedState = String(req.query.state || "");
  const expectedStateObj = req.session?.oauthState;
  const isSilentTopLevel = Boolean(expectedStateObj?.silentTopLevel);
  const returnTo = sanitizeReturnTo(expectedStateObj?.returnTo);

  if (errorParam) {
    if (req.session) delete req.session.oauthState;
    if (isSilentTopLevel) {
      const lowered = errorParam.toLowerCase();
      if (lowered === "consent_required") {
        return res.redirect(`/auth/login?returnTo=${encodeURIComponent(returnTo)}`);
      }
      // login_required / access_denied / interaction_required => user signed out of one.zoho.in or another Zoho site
      const actor = req.session?.user?.email || "zoho-user";
      await appendAuditLog({
        actor,
        action: "ZOHO_SSO_REMOTE_LOGOUT",
        target: "session",
        status: "success",
        details: { error: errorParam },
      });
      if (req.session) {
        req.session.destroy(() => {
          res.clearCookie("aw_sid", {
            httpOnly: true,
            sameSite: "lax",
            secure: env.cookieSecure,
          });
          res.redirect("/?sso_ended=1");
        });
        return;
      }
      return res.redirect("/?sso_ended=1");
    }

    return res
      .status(401)
      .send(renderAuthErrorHtml(401, "Zoho Sign-In Cancelled", "Zoho sign-in was not completed. Please try again."));
  }

  if (
    !code ||
    code.length > 4096 ||
    !expectedStateObj?.value ||
    !timingSafeEqualString(returnedState, expectedStateObj.value)
  ) {
    if (req.session) delete req.session.oauthState;
    if (isSilentTopLevel) {
      return res.redirect("/?sso_ended=1");
    }
    return res
      .status(400)
      .send(renderAuthErrorHtml(400, "Invalid OAuth State", "Invalid Zoho sign-in response. Please start again."));
  }

  const ageMs = Date.now() - Number(expectedStateObj.createdAt || 0);
  if (ageMs < 0 || ageMs > OAUTH_STATE_TTL_MS) {
    delete req.session.oauthState;
    if (isSilentTopLevel) {
      return res.redirect(`/auth/sso-verify?returnTo=${encodeURIComponent(returnTo)}`);
    }
    return res
      .status(400)
      .send(renderAuthErrorHtml(400, "Sign-In Expired", "Zoho sign-in state expired. Please start again."));
  }

  delete req.session.oauthState;

  const tokenResult = await exchangeZohoAuthorizationCode(code);
  if (!tokenResult.ok) {
    if (isSilentTopLevel) {
      if (req.session) {
        req.session.destroy(() => {
          res.clearCookie("aw_sid", {
            httpOnly: true,
            sameSite: "lax",
            secure: env.cookieSecure,
          });
          res.redirect("/?sso_ended=1");
        });
        return;
      }
      return res.redirect("/?sso_ended=1");
    }

    await appendAuditLog({
      actor: "anonymous",
      action: "ZOHO_LOGIN_FAILED",
      target: "auth/callback",
      status: "failed",
      details: { reason: tokenResult.reason },
    });
    return res
      .status(502)
      .send(
        renderAuthErrorHtml(
          502,
          "Zoho Verification Failed",
          `Zoho sign-in could not be verified (${tokenResult.reason}). Check server configuration and sign in again.`
        )
      );
  }

  const email = tokenResult.userProfile.email;
  const isWhitelistedAdmin = env.adminZohoEmails.includes(email);

  // If this was a top-level silent verification and session is active:
  if (isSilentTopLevel && req.session?.authenticated) {
    const prevEmail = String(req.session.user?.email || "").toLowerCase();
    // If user switched Zoho accounts on one.zoho.in, update identity or require fresh login
    if (prevEmail && email && prevEmail !== email) {
      await appendAuditLog({
        actor: prevEmail,
        action: "ZOHO_SSO_ACCOUNT_SWITCHED",
        target: "session",
        status: "success",
        details: { newEmail: email },
      });
      req.session.user = {
        ...tokenResult.userProfile,
        role: isWhitelistedAdmin ? "admin" : "user",
      };
      req.session.adminAuthenticated = isWhitelistedAdmin;
    }

    req.session.lastSsoVerifiedAt = Date.now();
    req.session.expiresAt = Date.now() + env.sessionTtlMinutes * 60 * 1000;
    req.session.zohoTokens = {
      accessToken: tokenResult.accessToken,
      refreshToken: tokenResult.refreshToken || req.session.zohoTokens?.refreshToken || null,
      expiresAt: Date.now() + tokenResult.expiresIn * 1000,
      apiDomain: tokenResult.apiDomain,
    };

    req.session.save(() => {
      res.redirect(returnTo);
    });
    return;
  }

  const sessionUser = {
    ...tokenResult.userProfile,
    role: isWhitelistedAdmin ? "admin" : "user",
  };

  req.session.regenerate(async (regenErr) => {
    if (regenErr) {
      return res
        .status(500)
        .send(renderAuthErrorHtml(500, "Session Error", "Could not establish authenticated session."));
    }

    const now = Date.now();
    req.session.authenticated = true;
    req.session.authenticatedAt = now;
    req.session.lastSsoVerifiedAt = now;
    req.session.expiresAt = now + env.sessionTtlMinutes * 60 * 1000;
    req.session.user = sessionUser;
    req.session.adminAuthenticated = isWhitelistedAdmin;
    req.session.zohoTokens = {
      accessToken: tokenResult.accessToken,
      refreshToken: tokenResult.refreshToken,
      expiresAt: now + tokenResult.expiresIn * 1000,
      apiDomain: tokenResult.apiDomain,
    };

    await appendAuditLog({
      actor: sessionUser.email || sessionUser.name,
      action: "ZOHO_LOGIN_SUCCEEDED",
      target: "session",
      status: "success",
      details: { role: sessionUser.role },
    });

    req.session.save(() => {
      res.redirect(returnTo);
    });
  });
});

function getOriginFromRequest(req) {
  const proto = req.headers["x-forwarded-proto"] || req.protocol || "http";
  const host = req.headers["x-forwarded-host"] || req.headers.host || `localhost:${env.publicPort}`;
  return `${proto}://${host}`;
}

async function handleLogout(req, res, isPost = false) {
  const actor = req.session?.user?.email || req.session?.user?.name || "user";
  const wasAuthed = Boolean(req.session?.authenticated);
  const tokens = req.session?.zohoTokens || {};

  if (tokens.refreshToken) {
    await revokeZohoToken(tokens.refreshToken, "refresh_token");
  } else if (tokens.accessToken) {
    await revokeZohoToken(tokens.accessToken, "access_token");
  }

  const returnUrl = `${getOriginFromRequest(req)}/?logged_out=1`;
  const zohoLogoutUrl = buildZohoLogoutUrl(returnUrl);

  req.session.destroy(async () => {
    res.clearCookie("aw_sid", {
      httpOnly: true,
      sameSite: "lax",
      secure: env.cookieSecure,
    });
    if (wasAuthed) {
      await appendAuditLog({
        actor,
        action: "USER_GLOBAL_LOGOUT",
        target: "zoho_sso_session",
        status: "success",
      });
    }
    if (isPost) {
      return res.json({ ok: true, logoutUrl: zohoLogoutUrl });
    }
    return res.redirect(zohoLogoutUrl);
  });
}

router.get("/auth/logout", (req, res) => handleLogout(req, res, false));
router.post("/auth/logout", (req, res) => handleLogout(req, res, true));

// Session inspection endpoint (never returns tokens or secrets, never cached)
router.get("/api/auth/session", async (req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  if (!isSessionValid(req)) {
    return res.json({
      authenticated: false,
      user: null,
      zohoConfigured: Boolean(env.zohoClientSecret),
      loginUrl: "/auth/login",
    });
  }

  if (req.query.verify === "1" && req.session.zohoTokens?.accessToken) {
    const tokenExpiresAt = Number(req.session.zohoTokens.expiresAt || 0);
    // Only refresh when the cached 1-hour access_token is actually within 60s of expiry
    if (tokenExpiresAt > 0 && Date.now() >= tokenExpiresAt - 60000 && req.session.zohoTokens.refreshToken) {
      await refreshSessionTokenSafely(req);
    }
    let infoCheck = await fetchZohoUserInfo(req.session.zohoTokens.accessToken);
    if (!infoCheck.ok && infoCheck.status === 401 && req.session.zohoTokens.refreshToken) {
      const refreshed = await refreshSessionTokenSafely(req);
      if (refreshed.ok) {
        infoCheck = await fetchZohoUserInfo(refreshed.accessToken);
      }
    }
    if (!infoCheck.ok && (infoCheck.status === 401 || infoCheck.status === 400)) {
      const actor = req.session.user?.email || "user";
      await appendAuditLog({
        actor,
        action: "ZOHO_TOKEN_REVOKED_LOGOUT",
        target: "session",
        status: "success",
      });
      req.session.destroy(() => {
        res.clearCookie("aw_sid", {
          httpOnly: true,
          sameSite: "lax",
          secure: env.cookieSecure,
        });
        res.json({
          authenticated: false,
          user: null,
          reason: "zoho_token_invalidated",
          zohoConfigured: Boolean(env.zohoClientSecret),
          loginUrl: "/auth/login",
        });
      });
      return;
    }
  }

  return res.json({
    authenticated: true,
    user: {
      id: req.session.user?.id || "zoho-user",
      name: req.session.user?.name || "Zoho One User",
      firstName: req.session.user?.firstName || "",
      lastName: req.session.user?.lastName || "",
      email: req.session.user?.email || "authenticated@zohocorp.com",
      role: isAdminSession(req) ? "admin" : "user",
      provider: req.session.user?.provider || "zoho_oauth",
      adminAuthenticated: Boolean(req.session.adminAuthenticated),
      spaces: resolveSpaces(req),
      managedSpaces: managedSpaces(req),
    },
    authenticatedAt: req.session.authenticatedAt,
    lastSsoVerifiedAt: req.session.lastSsoVerifiedAt || req.session.authenticatedAt || 0,
    expiresAt: req.session.expiresAt,
    zohoConfigured: Boolean(env.zohoClientSecret),
  });
});

// Admin privilege elevation
router.post("/api/auth/admin-elevate", requireAuth, async (req, res) => {
  const { username, password } = req.body || {};
  const actor = req.session.user?.email || req.session.user?.name || "user";

  if (!env.adminPasswordHash) {
    return res.status(503).json({
      error: "Password-based admin elevation is not configured on the server.",
    });
  }

  const validUser = timingSafeEqualString(String(username || "").trim(), env.adminUsername);
  const validPass = verifyScryptPassword(String(password || ""), env.adminPasswordHash);

  if (!validUser || !validPass) {
    await appendAuditLog({
      actor,
      action: "ADMIN_ELEVATION_FAILED",
      target: "admin_role",
      status: "failed",
      details: { suppliedUsername: String(username || "").trim() },
    });
    return res.status(401).json({ error: "Invalid administrator credentials." });
  }

  req.session.adminAuthenticated = true;
  req.session.user = {
    ...req.session.user,
    role: "admin",
  };

  await appendAuditLog({
    actor,
    action: "ADMIN_ELEVATION_GRANTED",
    target: "admin_role",
    status: "success",
  });

  req.session.save(() => {
    res.json({
      ok: true,
      user: {
        ...req.session.user,
        adminAuthenticated: true,
      },
    });
  });
});

router.post("/api/auth/admin-revoke", requireAuth, async (req, res) => {
  const actor = req.session.user?.email || req.session.user?.name || "user";
  const isWhitelisted = env.adminZohoEmails.includes(String(req.session.user?.email || "").toLowerCase());
  if (!isWhitelisted) {
    req.session.adminAuthenticated = false;
    req.session.user = { ...req.session.user, role: "user" };
    await appendAuditLog({
      actor,
      action: "ADMIN_ELEVATION_REVOKED",
      target: "admin_role",
      status: "success",
    });
  }
  req.session.save(() => {
    res.json({ ok: true, user: req.session.user });
  });
});

export default router;
