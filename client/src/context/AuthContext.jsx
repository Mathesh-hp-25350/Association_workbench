import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { api, setUnauthorizedHandler } from "../services/api";

const AuthContext = createContext(null);
const LOGOUT_SYNC_KEY = "aw_logout_sync_ts";
const TAB_VERIFIED_KEY = "aw_tab_sso_verified";
const SSO_RECHECK_GRACE_MS = 10000;

export function AuthProvider({ children }) {
  const [authState, setAuthState] = useState({
    checking: true,
    authenticated: false,
    user: null,
    zohoConfigured: true,
    expiresAt: null,
    error: null,
  });

  const redirectingSsoRef = useRef(false);

  const forceLocalUnauthenticated = useCallback((reason = null) => {
    try {
      sessionStorage.removeItem(TAB_VERIFIED_KEY);
    } catch {
      // Ignore storage error
    }
    setAuthState((prev) => ({
      ...prev,
      checking: false,
      authenticated: false,
      user: null,
      error: reason,
    }));
  }, []);

  const refreshSession = useCallback(async (verifyZoho = false) => {
    try {
      const data = await api.getSession(verifyZoho);
      setAuthState({
        checking: false,
        authenticated: Boolean(data.authenticated),
        user: data.user || null,
        zohoConfigured: data.zohoConfigured !== false,
        expiresAt: data.expiresAt || null,
        error: null,
      });
      return data;
    } catch (err) {
      setAuthState({
        checking: false,
        authenticated: false,
        user: null,
        zohoConfigured: true,
        expiresAt: null,
        error: err.message || "Unable to verify session",
      });
      return null;
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      forceLocalUnauthenticated();
    });

    const params = new URLSearchParams(window.location.search);
    const ssoEnded = params.get("sso_ended") === "1";

    api
      .getSession(false)
      .then((data) => {
        if (!data?.authenticated) {
          forceLocalUnauthenticated(
            ssoEnded ? "Signed out because your Zoho session ended on another Zoho site." : null
          );
          return;
        }

        let alreadyVerifiedInThisTab = false;
        try {
          alreadyVerifiedInThisTab = sessionStorage.getItem(TAB_VERIFIED_KEY) === "1";
        } catch {
          alreadyVerifiedInThisTab = false;
        }

        const lastVerified = Number(data.lastSsoVerifiedAt || 0);
        const recentlyVerified = Date.now() - lastVerified < SSO_RECHECK_GRACE_MS;

        // Freshly opened tab (after closing previous tab) and not just redirected from Zoho callback:
        // keep loading gate visible and verify once top-level with Zoho prompt=none (access_type=online)
        if (!alreadyVerifiedInThisTab && !recentlyVerified && !redirectingSsoRef.current) {
          try {
            sessionStorage.setItem(TAB_VERIFIED_KEY, "1");
          } catch {
            // Ignore storage error
          }
          redirectingSsoRef.current = true;
          const returnTo = `${window.location.pathname}${window.location.search}`;
          window.location.replace(`/auth/sso-verify?returnTo=${encodeURIComponent(returnTo)}`);
          return;
        }

        try {
          sessionStorage.setItem(TAB_VERIFIED_KEY, "1");
        } catch {
          // Ignore storage error
        }

        setAuthState({
          checking: false,
          authenticated: true,
          user: data.user || null,
          zohoConfigured: data.zohoConfigured !== false,
          expiresAt: data.expiresAt || null,
          error: null,
        });
      })
      .catch((err) => {
        forceLocalUnauthenticated(err.message || "Unable to verify session");
      });
  }, [forceLocalUnauthenticated]);

  // Cross-tab logout sync across open Association Workbench tabs
  useEffect(() => {
    let channel = null;
    try {
      channel = new BroadcastChannel("aw_auth_sync");
      channel.onmessage = (event) => {
        if (event?.data?.type === "LOGOUT") {
          forceLocalUnauthenticated("Signed out of Zoho account.");
        }
      };
    } catch {
      // BroadcastChannel optional
    }

    const onStorage = (e) => {
      if (e.key === LOGOUT_SYNC_KEY) {
        forceLocalUnauthenticated("Signed out of Zoho account.");
      }
    };

    window.addEventListener("storage", onStorage);
    return () => {
      if (channel) channel.close();
      window.removeEventListener("storage", onStorage);
    };
  }, [forceLocalUnauthenticated]);

  // Gentle periodic check against cached backend session & token validity (every 5 min; never calls /oauth/v2/auth)
  useEffect(() => {
    if (!authState.authenticated) return undefined;
    const intervalId = setInterval(() => {
      if (!document.hidden) {
        refreshSession(true);
      }
    }, 5 * 60 * 1000);
    return () => clearInterval(intervalId);
  }, [authState.authenticated, refreshSession]);

  const initiateZohoLogin = useCallback(() => {
    const params = new URLSearchParams(window.location.search);
    const shouldPromptLogin = params.get("logged_out") === "1" || params.get("sso_ended") === "1";
    window.location.assign(`/auth/login${shouldPromptLogin ? "?prompt=login" : ""}`);
  }, []);

  const logout = useCallback(async () => {
    try {
      sessionStorage.removeItem(TAB_VERIFIED_KEY);
      localStorage.setItem(LOGOUT_SYNC_KEY, String(Date.now()));
    } catch {
      // Ignore storage error
    }
    try {
      const ch = new BroadcastChannel("aw_auth_sync");
      ch.postMessage({ type: "LOGOUT" });
      ch.close();
    } catch {
      // Ignore BroadcastChannel error
    }

    try {
      const res = await api.logout();
      forceLocalUnauthenticated();
      if (res?.logoutUrl) {
        window.location.assign(res.logoutUrl);
        return;
      }
    } catch {
      window.location.assign("/auth/logout");
    }
  }, [forceLocalUnauthenticated]);

  const elevateAdmin = useCallback(async (username, password) => {
    const res = await api.elevateAdmin(username, password);
    setAuthState((prev) => ({
      ...prev,
      user: res.user,
    }));
    return res.user;
  }, []);

  const revokeAdmin = useCallback(async () => {
    const res = await api.revokeAdmin();
    setAuthState((prev) => ({
      ...prev,
      user: res.user,
    }));
    return res.user;
  }, []);

  const value = {
    ...authState,
    isAdmin: authState.user?.role === "admin",
    // Team spaces (vmdr / native / endpoint) this user can open. Admins always get all.
    spaces:
      authState.user?.role === "admin"
        ? ["vmdr", "native", "endpoint"]
        : Array.isArray(authState.user?.spaces)
          ? authState.user.spaces
          : [],
    // Spaces this user administers: super admins -> all, module admins -> only the spaces they were assigned.
    managedSpaces:
      authState.user?.role === "admin"
        ? ["vmdr", "native", "endpoint"]
        : Array.isArray(authState.user?.managedSpaces)
          ? authState.user.managedSpaces
          : [],
    refreshSession,
    initiateZohoLogin,
    logout,
    elevateAdmin,
    revokeAdmin,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
