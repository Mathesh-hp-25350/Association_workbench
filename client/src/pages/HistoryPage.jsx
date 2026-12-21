import React, { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ChevronDown, ChevronRight, Clock, Filter, Play, RefreshCw } from "lucide-react";
import { pageVariants } from "../animations/variants";
import GlassCard from "../components/common/GlassCard";
import { TableSkeleton } from "../components/common/SkeletonLoader";
import StatusBadge from "../components/common/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../services/api";

export default function HistoryPage() {
  const { isAdmin } = useAuth();
  const { pushToast } = useToast();

  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [expandedId, setExpandedId] = useState(null);

  const [statusFilter, setStatusFilter] = useState("all");
  const [userFilter, setUserFilter] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getHistory({
        status: statusFilter,
        user: userFilter,
        startDate,
        endDate,
      });
      setRuns(res.runs || []);
    } catch (err) {
      pushToast({ type: "error", title: "Failed to Load History", message: err.message });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, userFilter, startDate, endDate, pushToast]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const triggerRun = async () => {
    setRunning(true);
    try {
      const res = await api.runAssociation(["native", "vmdr", "endpoint"], "snapshot");
      pushToast({
        type: "success",
        title: "Snapshot Recorded",
        message: `Run completed in ${res.run.durationMs} ms.`,
      });
      await loadHistory();
    } catch (err) {
      pushToast({ type: "error", title: "Run Failed", message: err.message });
    } finally {
      setRunning(false);
    }
  };

  if (loading && runs.length === 0) {
    return <TableSkeleton rows={7} />;
  }

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      style={{ display: "grid", gap: 18 }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 14 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: "1.35rem", fontWeight: 700 }}>Snapshot History</h2>
          <p style={{ margin: "4px 0 0", fontSize: "0.86rem", color: "var(--text-secondary)" }}>
            Persistent ledger of recorded snapshots (actual ticket counts at that moment), preserved across uploads and restarts.
          </p>
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          <button type="button" className="aw-btn aw-btn-secondary" onClick={loadHistory}>
            <RefreshCw size={15} />
            Refresh
          </button>
          {isAdmin && (
            <button type="button" className="aw-btn aw-btn-primary" onClick={triggerRun} disabled={running}>
              <Play size={15} />
              {running ? "Executing..." : "Run New Snapshot"}
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <GlassCard style={{ padding: 16 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.8rem", color: "var(--text-secondary)", fontWeight: 600 }}>
            <Filter size={14} />
            Filter Runs:
          </div>
          <select
            className="aw-select"
            style={{ width: 160 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="completed">Completed</option>
            <option value="empty_dataset">Empty Dataset</option>
          </select>
          <input
            className="aw-input"
            style={{ width: 220 }}
            placeholder="Filter by initiating user..."
            value={userFilter}
            onChange={(e) => setUserFilter(e.target.value)}
          />
          <input
            type="date"
            className="aw-input"
            style={{ width: 160 }}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <span style={{ color: "var(--text-muted)" }}>to</span>
          <input
            type="date"
            className="aw-input"
            style={{ width: 160 }}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
      </GlassCard>

      {/* Runs Table */}
      <GlassCard style={{ padding: 20 }}>
        {runs.length === 0 ? (
          <div style={{ padding: 36, textAlign: "center", color: "var(--text-muted)" }}>
            <Clock size={28} style={{ marginBottom: 10, opacity: 0.6 }} />
            <div style={{ fontSize: "0.92rem", fontWeight: 600, color: "var(--text-secondary)" }}>
              No Snapshots Found
            </div>
            <div style={{ fontSize: "0.8rem", marginTop: 4 }}>
              Click "Run new snapshot" on the Dashboard, Data Management, or Admin Panel to record one.
            </div>
          </div>
        ) : (
          <div className="aw-table-wrap">
            <table className="aw-table">
              <thead>
                <tr>
                  <th style={{ width: 40 }} />
                  <th>Execution Time</th>
                  <th>Teams</th>
                  <th>Total Records</th>
                  <th>Associated</th>
                  <th>Unassociated</th>
                  <th>Success Rate</th>
                  <th>Duration</th>
                  <th>Initiated By</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => {
                  const expanded = expandedId === run.id;
                  return (
                    <React.Fragment key={run.id}>
                      <tr
                        onClick={() => setExpandedId(expanded ? null : run.id)}
                        style={{ cursor: "pointer" }}
                      >
                        <td>{expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}</td>
                        <td className="aw-mono" style={{ fontSize: "0.78rem" }}>
                          {new Date(run.executedAt).toLocaleString()}
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: 5 }}>
                            {(run.teams || []).map((t) => (
                              <span key={t} className="aw-badge aw-badge-cyan">{t.toUpperCase()}</span>
                            ))}
                          </div>
                        </td>
                        <td className="aw-mono">{run.totalProcessed.toLocaleString()}</td>
                        <td className="aw-mono" style={{ color: "var(--accent-emerald)" }}>{run.successfullyAssociated.toLocaleString()}</td>
                        <td className="aw-mono" style={{ color: "var(--accent-amber)" }}>{run.unassociated.toLocaleString()}</td>
                        <td className="aw-mono">{run.associationRate}%</td>
                        <td className="aw-mono">{run.durationMs} ms</td>
                        <td>{run.initiatedBy}</td>
                        <td><StatusBadge status={run.status} /></td>
                      </tr>
                      {expanded && (
                        <tr>
                          <td colSpan={10} style={{ background: "var(--bg-surface-soft)", padding: 16 }}>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
                              {["native", "vmdr", "endpoint"].map((t) => {
                                const teamSummary = run.summary?.[t];
                                const ref = run.datasetRefs?.[t];
                                if (!teamSummary) return null;
                                return (
                                  <div
                                    key={t}
                                    style={{
                                      padding: 12,
                                      borderRadius: 10,
                                      background: "var(--bg-surface-deep)",
                                      border: "1px solid var(--border-subtle)",
                                      fontSize: "0.79rem",
                                    }}
                                  >
                                    <div style={{ fontWeight: 700, color: "#ff8a4c", marginBottom: 6 }}>
                                      {t.toUpperCase()} Dataset Breakdown
                                    </div>
                                    <div>Total: <span className="aw-mono">{teamSummary.totalTickets}</span></div>
                                    <div>Associated: <span className="aw-mono">{teamSummary.associatedTickets}</span></div>
                                    <div>Pending: <span className="aw-mono">{teamSummary.unassociatedTickets}</span></div>
                                    <div>
                                      Debugger / Dev / Support:{" "}
                                      <span className="aw-mono">
                                        {teamSummary.categoryBreakdown?.debugger || 0} /{" "}
                                        {teamSummary.categoryBreakdown?.developer || 0} /{" "}
                                        {teamSummary.categoryBreakdown?.support || 0}
                                      </span>
                                    </div>
                                    {ref && (
                                      <div style={{ color: "var(--text-muted)", fontSize: "0.72rem", marginTop: 6 }}>
                                        Ref: {ref.fileName} ({Math.round(ref.sizeBytes / 1024)} KB)
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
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
      </GlassCard>
    </motion.div>
  );
}
