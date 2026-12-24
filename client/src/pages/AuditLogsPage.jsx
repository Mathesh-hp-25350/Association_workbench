import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ChevronDown, ChevronLeft, ChevronRight, Download, RefreshCw, Search, ShieldAlert, Trash2 } from "lucide-react";
import { pageVariants } from "../animations/variants";
import GlassCard from "../components/common/GlassCard";
import StatusBadge from "../components/common/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../services/api";

const CATEGORIES = [
  { key: "all", label: "All" },
  { key: "data", label: "Data & snapshots" },
  { key: "schedules", label: "Auto sync & Cliq" },
  { key: "access", label: "Access & config" },
  { key: "signin", label: "Sign-ins" },
  { key: "cleanup", label: "Cleanups" },
  { key: "other", label: "Other" },
];
const WINDOWS = [
  { hours: 0, label: "All time" },
  { hours: 24, label: "24 hours" },
  { hours: 168, label: "7 days" },
  { hours: 720, label: "30 days" },
];

const ago = (iso) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
};
const pretty = (action) => String(action || "").replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

/** Super-admin only: browse the security / administrative audit log with filters and pages, plus history maintenance. */
export default function AuditLogsPage() {
  const { isAdmin } = useAuth();
  const { pushToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("");
  const [actor, setActor] = useState("");
  const [sinceHours, setSinceHours] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [open, setOpen] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [clearing, setClearing] = useState(null);
  const timer = useRef(null);

  useEffect(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { setQ(search); setPage(1); }, 300);
    return () => clearTimeout(timer.current);
  }, [search]);

  const params = useCallback(
    (extra = {}) => ({ page, pageSize, q, category, status, actor, sinceHours, ...extra }),
    [page, pageSize, q, category, status, actor, sinceHours]
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await api.getAuditLogs(params()));
    } catch (err) {
      pushToast({ type: "error", title: "Audit Log Failed", message: err.message });
    } finally {
      setLoading(false);
    }
  }, [params, pushToast]);

  useEffect(() => { load(); }, [load]);

  const exportCsv = async () => {
    try {
      const rows = [];
      for (let p = 1; p <= 10; p += 1) {
        const res = await api.getAuditLogs(params({ page: p, pageSize: 100 }));
        rows.push(...res.items);
        if (p >= res.pages) break;
      }
      const lines = ["timestamp,actor,action,category,target,status,details", ...rows.map((r) =>
        [r.timestamp, r.actor, r.action, r.category, r.target, r.status, JSON.stringify(r.details || {})].map(csvCell).join(","))];
      const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      pushToast({ type: "error", title: "Export Failed", message: err.message });
    }
  };

  const clear = async (target) => {
    if (confirmTarget !== target) { setConfirmTarget(target); return; }
    setConfirmTarget(null);
    setClearing(target);
    try {
      await api.clearAdminHistory(target);
      pushToast({ type: "success", title: "Logs Cleared", message: "Selected history was cleared." });
      setPage(1);
      await load();
    } catch (err) {
      pushToast({ type: "error", title: "Clear Failed", message: err.message });
    } finally {
      setClearing(null);
    }
  };

  const set = (setter) => (value) => { setter(value); setPage(1); };

  if (!isAdmin) {
    return (
      <GlassCard style={{ padding: 28, textAlign: "center" }}>
        <ShieldAlert size={28} color="var(--accent-amber)" />
        <h3>Super admin only</h3>
        <p style={{ color: "var(--text-secondary)" }}>The audit log is visible to super administrators only.</p>
      </GlassCard>
    );
  }

  const items = data?.items || [];
  const counts = data?.counts || {};
  const summary = data?.summary || {};
  const from = data?.total ? (data.page - 1) * data.pageSize + 1 : 0;
  const to = data ? Math.min(data.total, data.page * data.pageSize) : 0;

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit" style={{ display: "grid", gap: 18 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div>
          <h2 style={{ margin: 0 }}>Audit & Security Log</h2>
          <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>Who did what, and when. Newest first.</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className="aw-btn aw-btn-secondary" onClick={load} disabled={loading}><RefreshCw size={14} /> Refresh</button>
          <button type="button" className="aw-btn aw-btn-secondary" onClick={exportCsv}><Download size={14} /> Export CSV</button>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
        {[
          { label: "Total entries", value: summary.total ?? "-", color: "var(--accent-cyan)" },
          { label: "Last 24 hours", value: summary.last24h ?? "-", color: "var(--accent-emerald, #2dd4a8)" },
          { label: "Failed events", value: summary.failed ?? "-", color: "var(--accent-rose)" },
        ].map((k) => (
          <GlassCard key={k.label} style={{ padding: 16 }}>
            <div style={{ fontSize: "0.72rem", letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--text-muted)" }}>{k.label}</div>
            <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: "1.8rem", color: k.color }}>{k.value}</div>
          </GlassCard>
        ))}
      </div>

      <GlassCard style={{ padding: 18, display: "grid", gap: 14 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {CATEGORIES.map((c) => {
            const n = c.key === "all" ? data?.categoryCounts?.all : data?.categoryCounts?.[c.key] || 0;
            return (
              <button key={c.key} type="button" className={`aw-dir-tab ${category === c.key ? "is-active" : ""}`} onClick={() => set(setCategory)(c.key)}>
                <span>{c.label}</span><b>{n ?? "-"}</b>
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <label className="aw-dir-search" style={{ flex: "2 1 260px" }}>
            <Search size={14} />
            <input placeholder="Search actor, action, target or details..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          <select className="aw-select" style={{ flex: "1 1 130px" }} value={status} onChange={(e) => set(setStatus)(e.target.value)}>
            <option value="">Any status</option>
            <option value="success">Success</option>
            <option value="failed">Failed</option>
          </select>
          <select className="aw-select" style={{ flex: "1 1 170px" }} value={actor} onChange={(e) => set(setActor)(e.target.value)}>
            <option value="">Any person</option>
            {(data?.actors || []).map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <select className="aw-select" style={{ flex: "1 1 130px" }} value={sinceHours} onChange={(e) => set(setSinceHours)(Number(e.target.value))}>
            {WINDOWS.map((w) => <option key={w.hours} value={w.hours}>{w.label}</option>)}
          </select>
        </div>

        {items.length === 0 ? (
          <div style={{ padding: 28, textAlign: "center", color: "var(--text-muted)" }}>
            {loading ? "Loading..." : "No entries match these filters."}
          </div>
        ) : (
          <div className="aw-table-wrap">
            <table className="aw-table">
              <thead>
                <tr><th /><th>When</th><th>Who</th><th>Event</th><th>Target</th><th>Status</th></tr>
              </thead>
              <tbody>
                {items.map((log) => {
                  const isOpen = open === log.id;
                  const hasDetails = log.details && Object.keys(log.details).length > 0;
                  return (
                    <React.Fragment key={log.id}>
                      <tr onClick={() => hasDetails && setOpen(isOpen ? null : log.id)} style={{ cursor: hasDetails ? "pointer" : "default" }}>
                        <td style={{ width: 28 }}>{hasDetails && <ChevronDown size={14} style={{ transform: isOpen ? "rotate(180deg)" : "none", transition: "transform .2s" }} />}</td>
                        <td>
                          <div className="aw-mono" style={{ fontSize: "0.76rem" }}>{new Date(log.timestamp).toLocaleString()}</div>
                          <div style={{ fontSize: "0.7rem", color: "var(--text-muted)" }}>{ago(log.timestamp)}</div>
                        </td>
                        <td style={{ maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis" }}>{log.actor}</td>
                        <td>
                          <div style={{ fontWeight: 600, fontSize: "0.84rem" }}>{pretty(log.action)}</div>
                          <div className="aw-mono" style={{ fontSize: "0.68rem", color: "var(--accent-cyan)" }}>{log.action}</div>
                        </td>
                        <td className="aw-mono" style={{ fontSize: "0.78rem" }}>{log.target || "-"}</td>
                        <td><StatusBadge status={log.status} /></td>
                      </tr>
                      {isOpen && (
                        <tr>
                          <td />
                          <td colSpan={5}>
                            <pre className="aw-mono" style={{ margin: 0, padding: 12, borderRadius: 10, background: "var(--bg-surface-deep)", border: "1px solid var(--border-subtle)", fontSize: "0.76rem", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                              {JSON.stringify(log.details, null, 2)}
                            </pre>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10, fontSize: "0.8rem", color: "var(--text-secondary)" }}>
          <span>{data ? `Showing ${from}-${to} of ${data.total}` : ""}</span>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <select className="aw-select" style={{ width: 110 }} value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}>
              {[25, 50, 100].map((n) => <option key={n} value={n}>{n} / page</option>)}
            </select>
            <button type="button" className="aw-btn aw-btn-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}><ChevronLeft size={14} /></button>
            <span className="aw-mono">{page} / {data?.pages || 1}</span>
            <button type="button" className="aw-btn aw-btn-secondary" disabled={!data || page >= data.pages} onClick={() => setPage((p) => p + 1)}><ChevronRight size={14} /></button>
          </div>
        </div>
      </GlassCard>

      <GlassCard style={{ padding: 18, display: "grid", gap: 12 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: "1rem" }}>History & Log Maintenance</h3>
          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
            Clear persisted execution snapshots, CSV upload records, or audit logs (click twice to confirm).
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          {[
            { target: "runs", label: "Clear Execution History", count: counts.associationRuns || 0 },
            { target: "uploads", label: "Clear Upload History", count: counts.uploadHistory || 0 },
            { target: "audits", label: "Clear Audit Logs", count: counts.auditLogs || 0 },
            { target: "all", label: "Clear All History & Logs", count: (counts.associationRuns || 0) + (counts.uploadHistory || 0) + (counts.auditLogs || 0) },
          ].map((item) => {
            const confirming = confirmTarget === item.target;
            return (
              <button key={item.target} type="button" className={`aw-btn ${confirming ? "aw-btn-primary" : "aw-btn-danger"}`} disabled={clearing === item.target || item.count === 0} onClick={() => clear(item.target)}>
                <Trash2 size={14} />
                {clearing === item.target ? "Clearing..." : confirming ? `Confirm ${item.label}?` : `${item.label} (${item.count})`}
              </button>
            );
          })}
          {confirmTarget && <button type="button" className="aw-btn aw-btn-ghost" onClick={() => setConfirmTarget(null)}>Cancel</button>}
        </div>
      </GlassCard>
    </motion.div>
  );
}
