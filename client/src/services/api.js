let onUnauthorizedCallback = null;

export function setUnauthorizedHandler(fn) {
  onUnauthorizedCallback = fn;
}

async function request(url, options = {}) {
  const response = await fetch(url, {
    credentials: "include",
    headers: {
      ...(options.body && !(options.body instanceof FormData)
        ? { "Content-Type": "application/json" }
        : {}),
      ...(options.headers || {}),
    },
    ...options,
  });

  if (response.status === 401 && url !== "/api/auth/session") {
    if (typeof onUnauthorizedCallback === "function") {
      onUnauthorizedCallback();
    }
  }

  let data = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    data = await response.json();
  } else {
    const text = await response.text();
    data = text ? { message: text } : null;
  }

  if (!response.ok) {
    const err = new Error(data?.error || data?.message || `Request failed (${response.status})`);
    err.status = response.status;
    err.validation = data?.validation || null;
    err.code = data?.code || null;
    throw err;
  }

  return data;
}

export const api = {
  getSession: (verify = false) => request(`/api/auth/session${verify ? "?verify=1" : ""}`),
  logout: () => request("/auth/logout", { method: "POST" }),
  elevateAdmin: (username, password) =>
    request("/api/auth/admin-elevate", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  revokeAdmin: () => request("/api/auth/admin-revoke", { method: "POST" }),

  getDashboard: () => request("/api/dashboard"),
  getWorkspace: (team, refresh = false) =>
    request(`/api/association/workspace/${encodeURIComponent(team)}${refresh ? "?refresh=1" : ""}`),
  runAssociation: (teams = ["native", "vmdr", "endpoint"], triggerType = "manual") =>
    request("/api/association/run", {
      method: "POST",
      body: JSON.stringify({ teams, triggerType }),
    }),

  getDatasetsStatus: () => request("/api/datasets/status"),
  getHistory: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request(`/api/history${suffix}`);
  },
  getAnalytics: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request(`/api/analytics${suffix}`);
  },

  getConfig: () => request("/api/config"),
  updateConfig: (config) =>
    request("/api/config", {
      method: "PUT",
      body: JSON.stringify({ config }),
    }),

  getSpaceAdmins: () => request("/api/admin/space-admins"),
  saveSpaceAdmins: (spaceAdmins) =>
    request("/api/admin/space-admins", {
      method: "PUT",
      body: JSON.stringify({ spaceAdmins }),
    }),
  getCliq: () => request("/api/admin/cliq"),
  saveCliq: (settings) =>
    request("/api/admin/cliq", { method: "PUT", body: JSON.stringify(settings) }),
  cliqSend: (team, dryRun = false, months) =>
    request("/api/admin/cliq/send", { method: "POST", body: JSON.stringify({ team, dryRun, months }) }),
  getAutoSync: () => request("/api/admin/auto-sync"),
  saveAutoSync: (settings) =>
    request("/api/admin/auto-sync", {
      method: "PUT",
      body: JSON.stringify(settings),
    }),

  syncDataset: (team, dryRun = false) =>
    request(`/api/datasets/sync/${encodeURIComponent(team)}`, {
      method: "POST",
      body: JSON.stringify({ dryRun }),
    }),

  updateTeamAccess: (teamAccess) =>
    request("/api/admin/access", {
      method: "PUT",
      body: JSON.stringify({ teamAccess }),
    }),

  searchTickets: (q) => request(`/api/search?q=${encodeURIComponent(q)}`),
  getNotifications: () => request("/api/notifications"),
  getAdminOverview: () => request("/api/admin/overview"),
  getAuditLogs: (params) => request(`/api/admin/audit?${new URLSearchParams(params).toString()}`),
  clearAdminHistory: (target) =>
    request(`/api/admin/history/${encodeURIComponent(target)}`, {
      method: "DELETE",
    }),
};

export function uploadDatasetWithProgress(team, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/datasets/upload/${encodeURIComponent(team)}`);
    xhr.withCredentials = true;

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && typeof onProgress === "function") {
        const pct = Math.round((event.loaded / event.total) * 100);
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      let data = null;
      try {
        data = JSON.parse(xhr.responseText || "{}");
      } catch {
        data = {};
      }
      if (xhr.status === 401 && typeof onUnauthorizedCallback === "function") {
        onUnauthorizedCallback();
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data);
      } else {
        const err = new Error(data?.error || `Upload failed (${xhr.status})`);
        err.status = xhr.status;
        err.validation = data?.validation || null;
        reject(err);
      }
    };

    xhr.onerror = () => reject(new Error("Network error occurred while uploading CSV."));

    const formData = new FormData();
    formData.append("file", file);
    xhr.send(formData);
  });
}
