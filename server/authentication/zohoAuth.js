import { env } from "../config/env.js";

/**
 * Zoho OAuth 2.0 & Global SSO Lifecycle:
 * - Authorization: https://accounts.zoho.in/oauth/v2/auth (supports prompt=none for silent SSO check)
 * - Token exchange: https://accounts.zoho.in/oauth/v2/token
 * - User info: GET https://accounts.zoho.in/oauth/user/info (Authorization: Zoho-oauthtoken <token>)
 * - Token revocation: POST https://accounts.zoho.in/oauth/v2/revoke/token
 * - Global Zoho SSO Logout: GET https://accounts.zoho.in/logout?serviceurl=<url>
 */
export function buildZohoAuthorizeUrl(state, options = {}) {
  const url = new URL(env.zohoAuthUrl);
  url.searchParams.set("scope", env.zohoScope);
  url.searchParams.set("client_id", env.zohoClientId);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("access_type", options.accessType || "offline");
  url.searchParams.set("redirect_uri", env.zohoRedirectUri);
  url.searchParams.set("state", state);
  if (options.prompt) {
    url.searchParams.set("prompt", options.prompt);
  }
  return url.toString();
}

export function buildZohoLogoutUrl(postLogoutReturnUrl) {
  const url = new URL(env.zohoLogoutUrl);
  if (postLogoutReturnUrl) {
    url.searchParams.set("serviceurl", postLogoutReturnUrl);
  }
  return url.toString();
}

function decodeJwtPayload(jwtToken) {
  try {
    const parts = String(jwtToken || "").split(".");
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    return JSON.parse(Buffer.from(padded, "base64").toString("utf8"));
  } catch {
    return null;
  }
}

export async function fetchZohoUserInfo(accessToken) {
  if (!accessToken || !env.zohoUserInfoUrl) return { ok: false, status: 401, data: null };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(env.zohoUserInfoUrl, {
      method: "GET",
      headers: {
        Authorization: `Zoho-oauthtoken ${accessToken}`,
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return { ok: false, status: res.status, error: errText, data: null };
    }
    const info = await res.json();
    return { ok: true, status: 200, data: info && typeof info === "object" ? info : null };
  } catch (err) {
    return { ok: false, status: 0, error: err?.message || "network_error", data: null };
  } finally {
    clearTimeout(timer);
  }
}

export async function refreshZohoAccessToken(refreshToken) {
  if (!refreshToken || !env.zohoClientSecret) return { ok: false };
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    client_id: env.zohoClientId,
    client_secret: env.zohoClientSecret,
    refresh_token: refreshToken,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(env.zohoTokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      signal: controller.signal,
    });
    if (!res.ok) return { ok: false };
    const json = await res.json();
    if (!json || typeof json.access_token !== "string") return { ok: false };
    return {
      ok: true,
      accessToken: json.access_token,
      expiresIn: Number(json.expires_in || 3600),
    };
  } catch {
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}

export async function revokeZohoToken(token, tokenType = "refresh_token") {
  if (!token || !env.zohoClientSecret || !env.zohoRevokeUrl) return false;
  const basicAuth = Buffer.from(`${env.zohoClientId}:${env.zohoClientSecret}`).toString("base64");
  const body = new URLSearchParams({
    token: String(token),
    token_type: tokenType,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(env.zohoRevokeUrl, {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicAuth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
      signal: controller.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function exchangeZohoAuthorizationCode(code) {
  if (!env.zohoClientSecret) {
    return { ok: false, reason: "ZOHO_CLIENT_SECRET is not configured on the server" };
  }

  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: env.zohoClientId,
    client_secret: env.zohoClientSecret,
    redirect_uri: env.zohoRedirectUri,
    code: String(code || ""),
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(env.zohoTokenUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
      signal: controller.signal,
    });

    const text = await response.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }

    if (!response.ok) {
      return {
        ok: false,
        reason: `Zoho token endpoint returned HTTP ${response.status}`,
      };
    }

    if (!json || typeof json.access_token !== "string" || !json.access_token.trim()) {
      const errCode = json && json.error ? String(json.error).toLowerCase() : "missing_access_token";
      return {
        ok: false,
        reason: `Zoho token endpoint error: ${errCode}`,
      };
    }

    const userInfoRes = await fetchZohoUserInfo(json.access_token);
    const userInfo = userInfoRes.ok ? userInfoRes.data : null;
    if (!userInfoRes.ok && userInfoRes.error) {
      console.warn(`[Zoho UserInfo] HTTP ${userInfoRes.status}: ${userInfoRes.error}`);
    }
    const idClaims = json.id_token ? decodeJwtPayload(json.id_token) : null;

    const email = String(
      userInfo?.Email || userInfo?.email || idClaims?.email || ""
    )
      .trim()
      .toLowerCase();

    const fullNameFromParts = [
      userInfo?.First_Name || userInfo?.first_name || "",
      userInfo?.Last_Name || userInfo?.last_name || "",
    ]
      .filter(Boolean)
      .join(" ")
      .trim();

    const displayName = String(
      userInfo?.Display_Name ||
        userInfo?.display_name ||
        fullNameFromParts ||
        idClaims?.name ||
        (email ? email.split("@")[0] : "Zoho One User")
    ).trim();

    const zuid = String(userInfo?.ZUID || userInfo?.zuid || idClaims?.sub || `zoho-${Date.now()}`);

    return {
      ok: true,
      accessToken: json.access_token,
      refreshToken: json.refresh_token || null,
      expiresIn: Number(json.expires_in || 3600),
      apiDomain: json.api_domain || "https://www.zohoapis.in",
      userProfile: {
        id: zuid,
        name: displayName,
        firstName: userInfo?.First_Name || "",
        lastName: userInfo?.Last_Name || "",
        email: email || "authenticated@zohocorp.com",
        provider: "zoho_oauth",
      },
    };
  } catch (err) {
    return {
      ok: false,
      reason: err?.name === "AbortError"
        ? "Zoho token endpoint request timed out"
        : "Zoho token endpoint request failed",
    };
  } finally {
    clearTimeout(timer);
  }
}
