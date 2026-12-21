import { buildAssociateUrl } from "../utils/associationLink";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowDownUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns,
  Copy,
  Download,
  FileText,
  Filter,
  GitMerge,
  Info,
  Plus,
  ExternalLink,
  Link2,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  COLUMN_LABELS,
  DEFAULT_VISIBLE_COLUMNS,
  TEAM_CONFIG,
  VISIBLE_COLUMN_KEYS,
  applyTicketFilter,
  computeAssignments,
  displayValue,
  formatMonthLabel,
  generatePendingSummary,
  monthDesc,
  monthKey,
  normalizeName,
  shortMonthLabel,
} from "@shared/associationEngine";
import { pageVariants } from "../animations/variants";
import DrilldownModal from "../components/association/DrilldownModal";
import { getAssigneeOptions } from "../utils/assigneeOptions";
import SupportCalendarPanel from "../components/association/SupportCalendarPanel";
import TicketDetailDrawer from "../components/association/TicketDetailDrawer";
import ChartTooltip from "../components/common/ChartTooltip";
import GlassCard from "../components/common/GlassCard";
import { TableSkeleton } from "../components/common/SkeletonLoader";
import StatusBadge from "../components/common/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../services/api";

const PIE_PALETTE = [
  "#ff8a4c", "#8b7cff", "#10b981", "#f59e0b", "#f43f5e",
  "#a855f7", "#14b8a6", "#f97316", "#ec4899", "#84cc16",
];

function downloadBlob(fileName, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function toCsv(rows) {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  const escape = (v) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(","), ...rows.map((row) => headers.map((h) => escape(row[h])).join(","))].join("\n");
}

function toTxt(rows) {
  return rows.map((row) => Object.entries(row).map(([k, v]) => `${k}: ${v}`).join("\n")).join("\n\n");
}

export default function AssociationWorkbenchPage({ team }) {
  const { isAdmin, spaces } = useAuth();
  const { pushToast } = useToast();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const ticketQueryParam = searchParams.get("ticket") || "";

  const [subtab, setSubtab] = useState(`${team}_overall`);
  const [viewMode, setViewMode] = useState("month"); // month | user | explorer
  const [recordScope, setRecordScope] = useState("all"); // all | associated | pending (for explorer)

  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedMonths, setExpandedMonths] = useState({});

  const [filters, setFilters] = useState([]);
  const [filterMode, setFilterMode] = useState("AND");
  const [showFilters, setShowFilters] = useState(false);

  const [selectedDrilldown, setSelectedDrilldown] = useState(null);
  const [tableSearch, setTableSearch] = useState("");
  const [tableSort, setTableSort] = useState({ key: "created_at", dir: "desc" });
  const [userSummarySort, setUserSummarySort] = useState({ key: "total", dir: "desc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const [visibleCols, setVisibleCols] = useState(DEFAULT_VISIBLE_COLUMNS);
  const [showColPicker, setShowColPicker] = useState(false);

  const [showSummary, setShowSummary] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState(null);

  const loadWorkspace = useCallback(
    async (targetTeam, forceRefresh = false) => {
      if (forceRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await api.getWorkspace(targetTeam, forceRefresh);
        setWorkspace(res);
      } catch (err) {
        pushToast({ type: "error", title: "Workspace Load Error", message: err.message });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [pushToast]
  );

  useEffect(() => {
    loadWorkspace(team, false);
  }, [team, loadWorkspace]);

  // Open specific ticket if navigated from global search
  useEffect(() => {
    if (ticketQueryParam && workspace?.tickets?.length) {
      const hit = workspace.tickets.find((t) => String(t.ticket_id) === String(ticketQueryParam));
      if (hit) {
        setSelectedTicket(hit);
        setViewMode("explorer");
      }
    }
  }, [ticketQueryParam, workspace]);

  // Each team is its own routed space (/space/vmdr, /space/native); users with both can switch.
  const handleTeamChange = (nextTeam) => {
    if (nextTeam !== team) navigate(`/space/${nextTeam}`);
  };

  const allTickets = workspace?.tickets || [];
  const config = workspace?.config;

  const pendingTickets = useMemo(() => allTickets.filter((t) => t.__isPending), [allTickets]);
  const filteredPending = useMemo(
    () => applyTicketFilter(pendingTickets, filters, filterMode),
    [pendingTickets, filters, filterMode]
  );

  const assignments = useMemo(() => {
    if (!config) return {};
    return computeAssignments(filteredPending, subtab, config);
  }, [filteredPending, subtab, config]);

  const monthsDesc = useMemo(() => Object.keys(assignments).sort(monthDesc), [assignments]);

  const supportCalendarMonths = useMemo(() => {
    const set = new Set(pendingTickets.map((t) => monthKey(t.created_at)));
    Object.keys(config?.supportSplitRules?.[team] || {}).forEach((m) => set.add(m));
    return [...set].sort(monthDesc);
  }, [pendingTickets, config, team]);

  // Build User-wise map for By User view
  const userStats = useMemo(() => {
    const userMap = {};
    Object.entries(assignments).forEach(([m, assigneeMap]) => {
      Object.entries(assigneeMap).forEach(([assignee, list]) => {
        if (!userMap[assignee]) userMap[assignee] = {};
        userMap[assignee][m] = list;
      });
    });
    const users = Object.keys(userMap).sort();
    const months = [...new Set(Object.values(userMap).flatMap((m) => Object.keys(m)))].sort(monthDesc);
    const rows = users.map((u) => {
      const monthCounts = Object.fromEntries(months.map((m) => [m, (userMap[u][m] || []).length]));
      const total = months.reduce((sum, m) => sum + monthCounts[m], 0);
      return { user: u, total, monthCounts };
    });

    const factor = userSummarySort.dir === "asc" ? 1 : -1;
    rows.sort((a, b) => {
      if (userSummarySort.key === "user") return a.user.localeCompare(b.user) * factor;
      if (userSummarySort.key === "total") {
        if (a.total === b.total) return a.user.localeCompare(b.user);
        return (a.total - b.total) * factor;
      }
      if (userSummarySort.key.startsWith("month:")) {
        const m = userSummarySort.key.replace("month:", "");
        const av = a.monthCounts[m] || 0;
        const bv = b.monthCounts[m] || 0;
        if (av === bv) return a.user.localeCompare(b.user);
        return (av - bv) * factor;
      }
      return 0;
    });

    const stackedChartData = rows.slice(0, 18).map((r) => ({
      user: r.user.split(".")[0],
      fullUser: r.user,
      ...r.monthCounts,
      total: r.total,
    }));

    return { userMap, users, months, rows, stackedChartData };
  }, [assignments, userSummarySort]);

  const drilldownTickets = useMemo(() => {
    if (!selectedDrilldown) return [];
    const { month, assignee } = selectedDrilldown;
    if (month === "all") {
      return monthsDesc.flatMap((m) => assignments[m]?.[assignee] || []);
    }
    return assignments[month]?.[assignee] || [];
  }, [selectedDrilldown, monthsDesc, assignments]);

  // Tickets shown in Explorer table
  const tableTickets = useMemo(() => {
    let base = [];
    if (viewMode === "explorer") {
      base = applyTicketFilter(allTickets, filters, filterMode);
      if (recordScope === "associated") base = base.filter((t) => !t.__isPending);
      else if (recordScope === "pending") base = base.filter((t) => t.__isPending);
    }

    if (tableSearch.trim()) {
      const q = tableSearch.trim().toLowerCase();
      base = base.filter((t) => {
        const hay = [
          t.ticket_id,
          t.ticket_subject,
          t.module,
          t.ticket_classification,
          t.status,
          t.association_id,
          t.__canonicalAssignee,
          t.__assignedTo,
          ...(t.developers || []),
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      });
    }

    if (tableSort.key) {
      const factor = tableSort.dir === "asc" ? 1 : -1;
      base = [...base].sort((a, b) => {
        if (tableSort.key === "created_at") {
          return (new Date(a.created_at).getTime() - new Date(b.created_at).getTime()) * factor;
        }
        return (
          displayValue(a, tableSort.key).localeCompare(displayValue(b, tableSort.key), undefined, {
            numeric: true,
            sensitivity: "base",
          }) * factor
        );
      });
    }

    return base;
  }, [viewMode, allTickets, filters, filterMode, recordScope, selectedDrilldown, monthsDesc, assignments, tableSearch, tableSort]);

  const totalPages = Math.max(1, Math.ceil(tableTickets.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedTickets = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return tableTickets.slice(start, start + pageSize);
  }, [tableTickets, safePage, pageSize]);

  useEffect(() => {
    setPage(1);
  }, [selectedDrilldown, viewMode, recordScope, tableSearch, filters]);

  const summaryText = useMemo(() => generatePendingSummary(filteredPending), [filteredPending]);

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      pushToast({ type: "error", title: "Copy Failed", message: "Clipboard permission unavailable." });
    }
  };

  const handleExport = (format, customTickets = null) => {
    const sourceTickets = Array.isArray(customTickets) ? customTickets : tableTickets;
    if (!sourceTickets.length) return;
    const rows = sourceTickets.map((t) => ({
      ticket_id: t.ticket_id || "",
      created_at: t.created_at || "",
      category: t.__category || "",
      assigned_to: t.__canonicalAssignee || t.__assignedTo || "",
      developers: (t.developers || []).join(", "),
      developer_involved: t.developer_involved || "",
      status: t.status || "",
      association_id: t.association_id || "",
      match_reason: t.__matchReason || "",
      ticket_url: t.ticket_url || "",
    }));
    const suffix = selectedDrilldown ? `${selectedDrilldown.month}-${selectedDrilldown.assignee}` : viewMode;
    const baseName = `association-${team}-${subtab}-${suffix}`.toLowerCase().replace(/[^a-z0-9_-]/g, "_");
    if (format === "txt") {
      downloadBlob(`${baseName}.txt`, toTxt(rows), "text/plain;charset=utf-8");
    } else {
      downloadBlob(`${baseName}.csv`, toCsv(rows), "text/csv;charset=utf-8");
    }
  };

  const handleSaveSupportRules = async (targetTeam, updatedTeamRules) => {
    if (!config) return;
    try {
      const nextConfig = {
        ...config,
        supportSplitRules: {
          ...config.supportSplitRules,
          [targetTeam]: updatedTeamRules,
        },
      };
      await api.updateConfig(nextConfig);
      await loadWorkspace(team, true);
      pushToast({
        type: "success",
        title: "Support Rules Saved",
        message: `Updated ${targetTeam.toUpperCase()} monthly support split schedule.`,
      });
    } catch (err) {
      pushToast({ type: "error", title: "Failed to Save Rules", message: err.message });
    }
  };

  const isOverall = subtab.endsWith("_overall");
  const isSupport = subtab.endsWith("_support");

  if (loading && !workspace) {
    return <TableSkeleton rows={8} />;
  }

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      style={{ display: "grid", gap: 18 }}
    >
      {/* Top Control Header */}
      <GlassCard style={{ padding: 18, display: "grid", gap: 14 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          {/* Team Switcher */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            {["vmdr", "native", "endpoint"].filter((t) => spaces.includes(t)).map((t) => {
              const active = team === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => handleTeamChange(t)}
                  className={`aw-btn ${active ? "aw-btn-primary" : "aw-btn-secondary"}`}
                >
                  <GitMerge size={15} />
                  {TEAM_CONFIG[t].label}
                </button>
              );
            })}

            <div style={{ display: "flex", alignItems: "center", gap: 8, marginLeft: 8, flexWrap: "wrap" }}>
              <span className="aw-badge aw-badge-slate aw-mono">
                Total: {(workspace?.stats?.totalTickets || 0).toLocaleString()}
              </span>
              <span className="aw-badge aw-badge-emerald aw-mono">
                Associated: {(workspace?.stats?.associatedTickets || 0).toLocaleString()}
              </span>
              <span className="aw-badge aw-badge-amber aw-mono">
                Pending: {filteredPending.length.toLocaleString()}
              </span>
              <span className="aw-badge aw-badge-cyan aw-mono">
                Months: {monthsDesc.length}
              </span>
            </div>
          </div>

          {/* Right Toolbar */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className={`aw-btn ${showFilters ? "aw-btn-primary" : "aw-btn-secondary"}`}
              onClick={() => setShowFilters((s) => !s)}
            >
              <Filter size={14} />
              Filters {filters.filter((f) => f.value).length > 0 && `(${filters.filter((f) => f.value).length})`}
            </button>

            <button
              type="button"
              className={`aw-btn ${showSummary ? "aw-btn-primary" : "aw-btn-secondary"}`}
              onClick={() => setShowSummary((s) => !s)}
            >
              <Sparkles size={14} />
              Generate Summary
            </button>

            {isSupport && (
              <button
                type="button"
                className={`aw-btn ${showCalendar ? "aw-btn-primary" : "aw-btn-secondary"}`}
                onClick={() => setShowCalendar((s) => !s)}
              >
                Support Calendar
              </button>
            )}

            {workspace?.creatorUrl && (
              <a
                className="aw-btn aw-btn-secondary"
                href={workspace.creatorUrl}
                target="_blank"
                rel="noreferrer"
                title="Open this team's RMT report in Zoho Creator"
              >
                <ExternalLink size={14} />
                Open in Creator
              </a>
            )}

            <button
              type="button"
              className="aw-btn aw-btn-secondary"
              onClick={() => loadWorkspace(team, true)}
              disabled={refreshing}
            >
              <RefreshCw size={14} />
              {refreshing ? "Refreshing..." : "Refresh"}
            </button>
          </div>
        </div>

        {/* Subtabs & View Modes */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            paddingTop: 12,
            borderTop: "1px solid var(--border-subtle)",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {TEAM_CONFIG[team].subtabs.map((tab) => {
              const active = subtab === tab.id && viewMode !== "explorer";
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSubtab(tab.id);
                    setSelectedDrilldown(null);
                    if (viewMode === "explorer") setViewMode("month");
                  }}
                  className={`aw-btn ${active ? "aw-btn-primary" : "aw-btn-ghost"}`}
                  style={{ padding: "7px 13px", fontSize: "0.81rem" }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* View Mode Selector */}
          <div
            style={{
              display: "inline-flex",
              padding: 3,
              borderRadius: 10,
              background: "var(--bg-surface-deep)",
              border: "1px solid var(--border-subtle)",
              gap: 3,
            }}
          >
            {[
              { id: "month", label: "By Month" },
              { id: "user", label: "By User", icon: Users },
              { id: "explorer", label: "All Records Table" },
            ].map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  setViewMode(mode.id);
                  if (mode.id !== "explorer") setSelectedDrilldown(null);
                }}
                className={`aw-btn ${viewMode === mode.id ? "aw-btn-primary" : "aw-btn-ghost"}`}
                style={{ padding: "6px 12px", fontSize: "0.78rem" }}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>
      </GlassCard>

      {/* Multi-Condition AND/OR Filter Panel */}
      {showFilters && (
        <GlassCard animate={false} style={{ padding: 16, display: "grid", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
            <div style={{ fontSize: "0.84rem", fontWeight: 700 }}>
              Advanced Ticket Filters ({filterMode} logic)
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className="aw-btn aw-btn-secondary"
                style={{ padding: "6px 11px", fontSize: "0.78rem" }}
                onClick={() => setFilters((prev) => [...prev, { field: "status", value: "" }])}
              >
                <Plus size={13} />
                Add Filter
              </button>
              {filters.length > 0 && (
                <button
                  type="button"
                  className="aw-btn aw-btn-ghost"
                  style={{ padding: "6px 11px", fontSize: "0.78rem", color: "var(--accent-rose)" }}
                  onClick={() => setFilters([])}
                >
                  Clear All
                </button>
              )}
            </div>
          </div>

          {filters.length === 0 ? (
            <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
              No active filters. Click &ldquo;Add Filter&rdquo; to filter by Ticket State, Classification, Module, or Created Date.
            </div>
          ) : (
            <div style={{ display: "grid", gap: 8 }}>
              {filters.map((f, idx) => (
                <div key={idx} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                  {idx > 0 && (
                    <button
                      type="button"
                      className="aw-btn aw-btn-secondary aw-mono"
                      style={{ padding: "6px 10px", fontSize: "0.75rem" }}
                      onClick={() => setFilterMode((m) => (m === "AND" ? "OR" : "AND"))}
                    >
                      {filterMode}
                    </button>
                  )}
                  <select
                    className="aw-select"
                    style={{ width: 190 }}
                    value={f.field}
                    onChange={(e) => {
                      const field = e.target.value;
                      setFilters((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { field, value: "", ...(field === "created_at" ? { operator: "before" } : {}) }
                            : item
                        )
                      );
                    }}
                  >
                    <option value="status">Ticket State</option>
                    <option value="ticket_classification">Ticket Classification</option>
                    <option value="module">Support Issue Module</option>
                    <option value="created_at">Ticket Created Time</option>
                  </select>

                  {f.field === "created_at" && (
                    <select
                      className="aw-select"
                      style={{ width: 110 }}
                      value={f.operator || "before"}
                      onChange={(e) => {
                        const operator = e.target.value;
                        setFilters((prev) => prev.map((item, i) => (i === idx ? { ...item, operator } : item)));
                      }}
                    >
                      <option value="before">Before</option>
                      <option value="after">After</option>
                    </select>
                  )}

                  <input
                    className="aw-input"
                    style={{ flex: "1 1 220px", maxWidth: 320 }}
                    placeholder={f.field === "created_at" ? "YYYY-MM-DD (e.g. 2026-11-16)" : "Contains..."}
                    value={f.value || ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFilters((prev) => prev.map((item, i) => (i === idx ? { ...item, value: val } : item)));
                    }}
                  />

                  <button
                    type="button"
                    className="aw-btn aw-btn-danger"
                    style={{ padding: "8px 10px" }}
                    onClick={() => setFilters((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      )}

      {/* Pending Summary Panel */}
      {showSummary && (
        <GlassCard animate={false} style={{ padding: 18, display: "grid", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <div style={{ fontWeight: 700, fontSize: "0.94rem" }}>Generated Pending Ticket Summary</div>
            <button type="button" className="aw-btn aw-btn-secondary" onClick={handleCopySummary}>
              {copiedSummary ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
              {copiedSummary ? "Copied" : "Copy Summary"}
            </button>
          </div>
          <pre
            className="aw-mono"
            style={{
              margin: 0,
              padding: 14,
              borderRadius: 10,
              background: "var(--bg-surface-deep)",
              border: "1px solid var(--border-subtle)",
              fontSize: "0.8rem",
              color: "var(--text-primary)",
              whiteSpace: "pre-wrap",
              lineHeight: 1.55,
            }}
          >
            {summaryText}
          </pre>
        </GlassCard>
      )}

      {/* Support Calendar Panel */}
      {isSupport && showCalendar && (
        <SupportCalendarPanel
          team={team}
          months={supportCalendarMonths}
          supportRules={config?.supportSplitRules}
          assigneeOptions={getAssigneeOptions(config, team)}
          isAdmin={isAdmin}
          onSaveRules={handleSaveSupportRules}
        />
      )}

      {/* VIEW MODE 1: BY MONTH */}
      {viewMode === "month" && (
        <div style={{ display: "grid", gap: 16 }}>
          {monthsDesc.length === 0 ? (
            <GlassCard style={{ padding: 30, textAlign: "center", color: "var(--text-secondary)" }}>
              No pending tickets match the current page criteria.
            </GlassCard>
          ) : (
            monthsDesc.map((month) => {
              const assigneeMap = assignments[month] || {};
              const entries = Object.entries(assigneeMap)
                .map(([assignee, list]) => {
                  const counts = list.reduce(
                    (acc, t) => {
                      const cat = normalizeName(t.__category || "support");
                      if (cat === "debugger") acc.debugger += 1;
                      else if (cat === "developer") acc.developer += 1;
                      else acc.support += 1;
                      return acc;
                    },
                    { debugger: 0, developer: 0, support: 0 }
                  );
                  return { assignee, count: list.length, counts };
                })
                .sort((a, b) => b.count - a.count || a.assignee.localeCompare(b.assignee));

              const total = entries.reduce((sum, e) => sum + e.count, 0);
              const maxCount = Math.max(1, ...entries.map((e) => e.count));
              const catTotals = entries.reduce(
                (acc, e) => ({
                  debugger: acc.debugger + e.counts.debugger,
                  developer: acc.developer + e.counts.developer,
                  support: acc.support + e.counts.support,
                }),
                { debugger: 0, developer: 0, support: 0 }
              );

              return (
                <GlassCard key={month} animate={false} style={{ padding: 18 }}>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      paddingBottom: 12,
                      marginBottom: 14,
                      borderBottom: "1px solid var(--border-subtle)",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span style={{ fontWeight: 700, fontSize: "1rem" }}>{formatMonthLabel(month)}</span>
                      <span className="aw-badge aw-badge-cyan aw-mono">{total} Pending</span>
                    </div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", fontSize: "0.75rem" }}>
                      <span className="aw-badge aw-badge-indigo">
                        Debugger {catTotals.debugger} ({total ? ((catTotals.debugger / total) * 100).toFixed(1) : 0}%)
                      </span>
                      <span className="aw-badge aw-badge-cyan">
                        Developer {catTotals.developer} ({total ? ((catTotals.developer / total) * 100).toFixed(1) : 0}%)
                      </span>
                      <span className="aw-badge aw-badge-emerald">
                        Support {catTotals.support} ({total ? ((catTotals.support / total) * 100).toFixed(1) : 0}%)
                      </span>
                    </div>
                  </div>

                  {isOverall ? (
                    <div style={{ display: "grid", gap: 16 }}>
                      {/* month spectrum: how the pending pile splits across routes */}
                      <div style={{ display: "flex", height: 10, borderRadius: 999, overflow: "hidden", gap: 3 }}>
                        {[
                          { k: "debugger", c: "#8b7cff" },
                          { k: "developer", c: "#ff8a4c" },
                          { k: "support", c: "#2dd4a8" },
                        ].map(({ k, c }) =>
                          catTotals[k] > 0 ? (
                            <motion.div
                              key={k}
                              initial={{ flexGrow: 0 }}
                              animate={{ flexGrow: catTotals[k] }}
                              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                              title={`${k}: ${catTotals[k]}`}
                              style={{ flexBasis: 0, background: c, borderRadius: 999 }}
                            />
                          ) : null
                        )}
                      </div>

                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(236px, 1fr))", gap: 12 }}>
                        {(expandedMonths[month] ? entries : entries.slice(0, 12)).map((entry, idx) => {
                          const isSelected =
                            selectedDrilldown?.month === month && selectedDrilldown?.assignee === entry.assignee;
                          const share = Math.max(4, (entry.count / maxCount) * 100);
                          const pct = total ? ((entry.count / total) * 100).toFixed(1) : "0.0";
                          const isUnassigned = entry.assignee === "unassigned";
                          const initials = isUnassigned
                            ? "?"
                            : entry.assignee.split(/[._]/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
                          const dominant =
                            entry.counts.debugger >= entry.counts.developer && entry.counts.debugger >= entry.counts.support
                              ? "#8b7cff"
                              : entry.counts.developer >= entry.counts.support
                                ? "#ff8a4c"
                                : "#2dd4a8";
                          return (
                            <motion.button
                              key={entry.assignee}
                              type="button"
                              initial={{ opacity: 0, y: 12 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: Math.min(idx, 11) * 0.025, duration: 0.3 }}
                              whileHover={{ y: -3 }}
                              whileTap={{ scale: 0.985 }}
                              onClick={() => setSelectedDrilldown({ month, assignee: entry.assignee })}
                              style={{
                                position: "relative",
                                display: "grid",
                                gap: 12,
                                padding: "14px 14px 12px",
                                borderRadius: 14,
                                background: isSelected ? "rgba(255, 138, 76, 0.14)" : "var(--bg-surface-soft)",
                                border: `1px ${isUnassigned ? "dashed" : "solid"} ${isSelected ? "var(--accent-cyan)" : "var(--border-subtle)"}`,
                                color: "var(--text-primary)",
                                textAlign: "left",
                                cursor: "pointer",
                                transition: "background 0.18s ease, border-color 0.18s ease",
                              }}
                            >
                              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                <div
                                  style={{
                                    flexShrink: 0,
                                    width: 46,
                                    height: 46,
                                    borderRadius: "50%",
                                    padding: 3,
                                    background: `conic-gradient(${dominant} ${share}%, var(--bg-surface-deep) 0)`,
                                  }}
                                >
                                  <div
                                    style={{
                                      width: "100%",
                                      height: "100%",
                                      borderRadius: "50%",
                                      background: "var(--bg-glass-strong)",
                                      display: "grid",
                                      placeItems: "center",
                                      fontFamily: "var(--font-display)",
                                      fontWeight: 800,
                                      fontSize: "0.82rem",
                                    }}
                                  >
                                    {initials}
                                  </div>
                                </div>
                                <div style={{ minWidth: 0, flex: 1 }}>
                                  <div
                                    className="aw-mono"
                                    title={entry.assignee}
                                    style={{ fontSize: "0.8rem", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                                  >
                                    {entry.assignee}
                                  </div>
                                  <div className="aw-mono" style={{ fontSize: "0.68rem", color: "var(--text-muted)" }}>
                                    {pct}% of month
                                  </div>
                                </div>
                                {idx < 3 && (
                                  <span className="aw-badge aw-badge-amber" style={{ padding: "2px 7px" }}>
                                    #{idx + 1}
                                  </span>
                                )}
                              </div>

                              <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 8 }}>
                                <span
                                  style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: "1.9rem", lineHeight: 1, letterSpacing: "-0.03em" }}
                                >
                                  {entry.count}
                                  <span style={{ fontSize: "0.72rem", fontWeight: 600, color: "var(--text-muted)", marginLeft: 6, fontFamily: "var(--font-sans)", letterSpacing: 0 }}>
                                    pending
                                  </span>
                                </span>
                                <span className="aw-mono" style={{ fontSize: "0.68rem", color: "var(--text-secondary)", display: "flex", gap: 8 }}>
                                  {entry.counts.debugger > 0 && <span style={{ color: "#8b7cff" }}>D {entry.counts.debugger}</span>}
                                  {entry.counts.developer > 0 && <span style={{ color: "#ff8a4c" }}>Dev {entry.counts.developer}</span>}
                                  {entry.counts.support > 0 && <span style={{ color: "#2dd4a8" }}>S {entry.counts.support}</span>}
                                </span>
                              </div>

                              <div style={{ display: "flex", height: 5, borderRadius: 999, overflow: "hidden", background: "var(--bg-surface-deep)" }}>
                                <div style={{ width: `${(entry.counts.debugger / entry.count) * 100}%`, background: "#8b7cff" }} />
                                <div style={{ width: `${(entry.counts.developer / entry.count) * 100}%`, background: "#ff8a4c" }} />
                                <div style={{ width: `${(entry.counts.support / entry.count) * 100}%`, background: "#2dd4a8" }} />
                              </div>
                            </motion.button>
                          );
                        })}
                      </div>

                      {entries.length > 12 && (
                        <button
                          type="button"
                          className="aw-btn aw-btn-secondary"
                          style={{ justifySelf: "center" }}
                          onClick={() => setExpandedMonths((prev) => ({ ...prev, [month]: !prev[month] }))}
                        >
                          {expandedMonths[month] ? "Show top 12 only" : `Show all ${entries.length} people`}
                        </button>
                      )}
                    </div>
                  ) : (
                    <div style={{ display: "grid", gridTemplateColumns: "minmax(220px, 280px) 1fr", gap: 18, alignItems: "center" }}>
                      <div style={{ height: 220 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={entries}
                              dataKey="count"
                              nameKey="assignee"
                              cx="50%"
                              cy="50%"
                              innerRadius={48}
                              outerRadius={84}
                              paddingAngle={3}
                              onClick={(entry) => {
                                const target = entry?.assignee || entry?.payload?.assignee || entry?.name;
                                if (target) setSelectedDrilldown({ month, assignee: target });
                              }}
                            >
                              {entries.map((e, idx) => (
                                <Cell
                                  key={e.assignee}
                                  fill={PIE_PALETTE[idx % PIE_PALETTE.length]}
                                  style={{ cursor: "pointer" }}
                                />
                              ))}
                            </Pie>
                            <Tooltip content={<ChartTooltip />} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: 8 }}>
                        {entries.map((entry, idx) => {
                          const isSelected =
                            selectedDrilldown?.month === month && selectedDrilldown?.assignee === entry.assignee;
                          const color = PIE_PALETTE[idx % PIE_PALETTE.length];
                          return (
                          <motion.button
                            key={entry.assignee}
                            type="button"
                            whileHover={{ scale: 1.02, y: -2 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() => setSelectedDrilldown({ month, assignee: entry.assignee })}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: 8,
                              padding: "8px 11px",
                              borderRadius: 10,
                              background: isSelected ? "rgba(255, 138, 76, 0.16)" : "var(--bg-surface-soft)",
                              border: `1px solid ${isSelected ? "var(--accent-cyan)" : "var(--border-subtle)"}`,
                              color: "var(--text-primary)",
                              cursor: "pointer",
                              fontSize: "0.79rem",
                            }}
                          >
                            <span style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                              <span style={{ width: 9, height: 9, borderRadius: 999, background: color, flexShrink: 0 }} />
                              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {entry.assignee}
                              </span>
                            </span>
                            <span className="aw-mono" style={{ fontWeight: 700 }}>{entry.count}</span>
                          </motion.button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </GlassCard>
              );
            })
          )}
        </div>
      )}

      {/* VIEW MODE 2: BY USER */}
      {viewMode === "user" && (
        <div style={{ display: "grid", gap: 18 }}>
          <GlassCard animate={false} style={{ padding: 20 }}>
            <h3 style={{ margin: "0 0 14px", fontSize: "0.98rem" }}>User-wise Pending (Stacked By Month)</h3>
            {userStats.stackedChartData.length > 0 ? (
              <div style={{ height: 300 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={userStats.stackedChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                    <XAxis dataKey="user" stroke="var(--chart-axis)" fontSize={11} />
                    <YAxis stroke="var(--chart-axis)" fontSize={11} />
                    <Tooltip content={<ChartTooltip />} />
                    {userStats.months.slice(0, 10).map((m, idx) => (
                      <Bar
                        key={m}
                        dataKey={m}
                        name={shortMonthLabel(m)}
                        stackId="user"
                        fill={PIE_PALETTE[idx % PIE_PALETTE.length]}
                        onClick={(d) => {
                          const targetUser = d?.payload?.fullUser || d?.fullUser;
                          if (targetUser) setSelectedDrilldown({ month: m, assignee: targetUser });
                        }}
                        style={{ cursor: "pointer" }}
                      />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div style={{ color: "var(--text-muted)", fontSize: "0.84rem" }}>No user summary data available.</div>
            )}
          </GlassCard>

          <GlassCard animate={false} style={{ padding: 20 }}>
            <h3 style={{ margin: "0 0 14px", fontSize: "0.98rem" }}>User Pending Summary Matrix</h3>
            <div className="aw-table-wrap">
              <table className="aw-table">
                <thead>
                  <tr>
                    {[
                      { key: "user", label: "Assignee" },
                      { key: "total", label: "Total Pending" },
                      ...userStats.months.map((m) => ({ key: `month:${m}`, label: shortMonthLabel(m) })),
                    ].map((col) => (
                      <th key={col.key}>
                        <button
                          type="button"
                          onClick={() =>
                            setUserSummarySort((prev) =>
                              prev.key === col.key
                                ? { key: col.key, dir: prev.dir === "asc" ? "desc" : "asc" }
                                : { key: col.key, dir: col.key === "user" ? "asc" : "desc" }
                            )
                          }
                          style={{
                            background: "transparent",
                            border: "none",
                            color: "inherit",
                            font: "inherit",
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            padding: 0,
                          }}
                        >
                          {col.label}
                          {userSummarySort.key === col.key && (userSummarySort.dir === "asc" ? "▲" : "▼")}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {userStats.rows.map((row) => (
                    <tr key={row.user}>
                      <td className="aw-mono" style={{ fontWeight: 600 }}>{row.user}</td>
                      <td>
                        <button
                          type="button"
                          className="aw-badge aw-badge-cyan aw-mono"
                          style={{ cursor: "pointer" }}
                          onClick={() => setSelectedDrilldown({ month: "all", assignee: row.user })}
                        >
                          {row.total}
                        </button>
                      </td>
                      {userStats.months.map((m) => {
                        const c = row.monthCounts[m] || 0;
                        return (
                          <td key={m} className="aw-mono">
                            {c > 0 ? (
                              <button
                                type="button"
                                className="aw-btn aw-btn-ghost aw-mono"
                                style={{ padding: "3px 8px", fontSize: "0.78rem", color: "#ff8a4c" }}
                                onClick={() => setSelectedDrilldown({ month: m, assignee: row.user })}
                              >
                                {c}
                              </button>
                            ) : (
                              <span style={{ color: "var(--text-muted)" }}>-</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </GlassCard>
        </div>
      )}

      {/* ALL RECORDS TABLE */}
      {viewMode === "explorer" && (
        <GlassCard animate={false} style={{ padding: 20, display: "grid", gap: 14 }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: "1rem" }}>
                {viewMode === "explorer"
                  ? `${TEAM_CONFIG[team].label} — Complete Ticket Explorer`
                  : `${selectedDrilldown.assignee} • ${
                      selectedDrilldown.month === "all" ? "All Months" : formatMonthLabel(selectedDrilldown.month)
                    }`}
              </h3>
              <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginTop: 3 }}>
                Showing {tableTickets.length.toLocaleString()} matching records. Click any row to inspect association details.
              </div>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
              {viewMode === "explorer" && (
                <div style={{ display: "inline-flex", gap: 4, background: "var(--bg-surface-deep)", padding: 3, borderRadius: 8, border: "1px solid var(--border-subtle)" }}>
                  {[
                    { id: "all", label: "All" },
                    { id: "associated", label: "Associated" },
                    { id: "pending", label: "Unassociated" },
                  ].map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setRecordScope(s.id)}
                      className={`aw-btn ${recordScope === s.id ? "aw-btn-primary" : "aw-btn-ghost"}`}
                      style={{ padding: "5px 10px", fontSize: "0.76rem" }}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              )}

              <div style={{ position: "relative", width: 220 }}>
                <Search size={14} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }} />
                <input
                  className="aw-input"
                  style={{ paddingLeft: 30, paddingTop: 7, paddingBottom: 7, fontSize: "0.8rem" }}
                  placeholder="Filter table..."
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                />
              </div>

              <div style={{ position: "relative" }}>
                <button
                  type="button"
                  className="aw-btn aw-btn-secondary"
                  style={{ padding: "7px 11px", fontSize: "0.78rem" }}
                  onClick={() => setShowColPicker((s) => !s)}
                >
                  <Columns size={14} />
                  Columns
                </button>
                {showColPicker && (
                  <div
                    className="glass-panel"
                    style={{
                      position: "absolute",
                      right: 0,
                      top: "calc(100% + 8px)",
                      width: 240,
                      padding: 12,
                      zIndex: 60,
                      display: "grid",
                      gap: 6,
                    }}
                  >
                    <div style={{ fontSize: "0.76rem", fontWeight: 700, color: "var(--text-secondary)", marginBottom: 4 }}>
                      Visible Columns
                    </div>
                    {VISIBLE_COLUMN_KEYS.map((col) => {
                      const checked = visibleCols.includes(col);
                      return (
                        <label key={col} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.78rem", cursor: "pointer" }}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setVisibleCols((prev) =>
                                prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]
                              )
                            }
                          />
                          {COLUMN_LABELS[col] || col}
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <button type="button" className="aw-btn aw-btn-secondary" style={{ padding: "7px 11px", fontSize: "0.78rem" }} onClick={() => handleExport("csv")}>
                <Download size={14} />
                CSV
              </button>
              <button type="button" className="aw-btn aw-btn-secondary" style={{ padding: "7px 11px", fontSize: "0.78rem" }} onClick={() => handleExport("txt")}>
                <FileText size={14} />
                TXT
              </button>
            </div>
          </div>

          <div className="aw-table-wrap">
            <table className="aw-table">
              <thead>
                <tr>
                  <th>Association</th>
                  <th>Routed / Ref</th>
                  {visibleCols.map((col) => (
                    <th key={col}>
                      <button
                        type="button"
                        onClick={() =>
                          setTableSort((prev) =>
                            prev.key === col
                              ? { key: col, dir: prev.dir === "asc" ? "desc" : "asc" }
                              : { key: col, dir: "asc" }
                          )
                        }
                        style={{
                          background: "transparent",
                          border: "none",
                          color: "inherit",
                          font: "inherit",
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          padding: 0,
                        }}
                      >
                        {COLUMN_LABELS[col] || col}
                        <ArrowDownUp size={11} style={{ opacity: tableSort.key === col ? 1 : 0.35 }} />
                      </button>
                    </th>
                  ))}
                  <th className="aw-sticky-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedTickets.length === 0 ? (
                  <tr>
                    <td colSpan={visibleCols.length + 3} style={{ textAlign: "center", padding: 28, color: "var(--text-muted)" }}>
                      No tickets match the current search or filter criteria.
                    </td>
                  </tr>
                ) : (
                  paginatedTickets.map((ticket, i) => (
                    <tr
                      key={`${ticket.ticket_id}-${i}`}
                      onClick={() => setSelectedTicket(ticket)}
                      style={{ cursor: "pointer" }}
                    >
                      <td>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <StatusBadge
                            status={ticket.__isPending ? "pending" : "associated"}
                            label={ticket.__isPending ? "Pending" : "Associated"}
                          />
                          {ticket.__category && ticket.__category !== "associated" && (
                            <StatusBadge status={ticket.__category} label={ticket.__category} />
                          )}
                        </div>
                      </td>
                      <td className="aw-mono" style={{ fontSize: "0.78rem", color: "var(--accent-cyan)" }}>
                        {ticket.__canonicalAssignee || ticket.__assignedTo || ticket.association_id || "unassigned"}
                      </td>
                      {visibleCols.map((col) => {
                        const val = displayValue(ticket, col);
                        if (col === "ticket_url" && val && val.startsWith("http")) {
                          return (
                            <td key={col} onClick={(e) => e.stopPropagation()}>
                              <a
                                href={val}
                                target="_blank"
                                rel="noreferrer"
                                style={{ color: "#ff8a4c", textDecoration: "none", fontSize: "0.78rem" }}
                              >
                                Zoho Link
                              </a>
                            </td>
                          );
                        }
                        return (
                          <td
                            key={col}
                            className={col === "ticket_id" ? "aw-mono" : undefined}
                            style={{ maxWidth: 240, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                            title={val}
                          >
                            {val || "-"}
                          </td>
                        );
                      })}
                      <td className="aw-sticky-right" style={{ whiteSpace: "nowrap" }}>
                        {ticket.__isPending && (
                          <a
                              className="aw-btn aw-btn-primary"
                              href={buildAssociateUrl(ticket)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              title="Open the pre-filled Associate form in Zoho Creator"
                              style={{ padding: "4px 10px", fontSize: "0.75rem", textDecoration: "none", marginRight: 6 }}
                            >
                              <Link2 size={13} />
                              Associate
                            </a>
                        )}
                        <span className="aw-btn aw-btn-ghost" style={{ padding: "4px 8px", fontSize: "0.75rem" }}>
                          <Info size={13} />
                          Details
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.8rem", color: "var(--text-secondary)" }}>
              <span>Rows per page:</span>
              <select
                className="aw-select"
                style={{ width: 80, padding: "5px 8px" }}
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
              >
                {[25, 50, 100].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
              <span>
                Page {safePage} of {totalPages}
              </span>
            </div>

            <div style={{ display: "flex", gap: 6 }}>
              <button
                type="button"
                className="aw-btn aw-btn-secondary"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                style={{ padding: "6px 10px" }}
              >
                <ChevronLeft size={15} />
              </button>
              <button
                type="button"
                className="aw-btn aw-btn-secondary"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                style={{ padding: "6px 10px" }}
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        </GlassCard>
      )}

      {/* Glossy Pop-up Modal on Bar / Slice / Count Click */}
      <DrilldownModal
        drilldown={selectedDrilldown}
        tickets={drilldownTickets}
        visibleCols={visibleCols}
        setVisibleCols={setVisibleCols}
        onClose={() => setSelectedDrilldown(null)}
        onSelectTicket={(ticket) => setSelectedTicket(ticket)}
        onExportCsv={(list) => handleExport("csv", list)}
        onExportTxt={(list) => handleExport("txt", list)}
      />

      {/* Side Drawer Ticket Inspector */}
      <TicketDetailDrawer
        ticket={selectedTicket}
        team={team}
        onClose={() => setSelectedTicket(null)}
      />
    </motion.div>
  );
}
