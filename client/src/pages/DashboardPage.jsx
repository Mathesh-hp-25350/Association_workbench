import React, { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Hourglass,
  ShieldCheck,
  Cpu,
  Database,
  Layers,
  Play,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
  UploadCloud,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { pageVariants, staggerContainer } from "../animations/variants";
import AnimatedCounter from "../components/common/AnimatedCounter";
import ChartTooltip from "../components/common/ChartTooltip";
import GlassCard from "../components/common/GlassCard";
import { DashboardSkeleton } from "../components/common/SkeletonLoader";
import StatusBadge from "../components/common/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../services/api";

const COLORS = ["#ff8a4c", "#8b7cff", "#10b981", "#f59e0b", "#f43f5e"];

function EmptyChartState({ message }) {
  return (
    <div
      style={{
        height: 240,
        display: "grid",
        placeItems: "center",
        textAlign: "center",
        color: "var(--text-muted)",
        fontSize: "0.84rem",
        padding: 20,
        border: "1px dashed rgba(148, 163, 184, 0.16)",
        borderRadius: 12,
      }}
    >
      {message}
    </div>
  );
}

export default function DashboardPage() {
  const { isAdmin, spaces, managedSpaces } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [trendMetric, setTrendMetric] = useState("Total"); // Total | Pending
  const hasVmdr = spaces.includes("vmdr");
  const hasNative = spaces.includes("native");
  const hasEndpoint = spaces.includes("endpoint");

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getDashboard();
      setData(res);
    } catch (err) {
      pushToast({ type: "error", title: "Dashboard Load Failed", message: err.message });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleRunAssociation = async () => {
    setRunning(true);
    try {
      const res = await api.runAssociation(isAdmin ? ["native", "vmdr", "endpoint"] : managedSpaces, "snapshot");
      setData(res.overview);
      pushToast({
        type: "success",
        title: "Snapshot Recorded",
        message: `Processed ${res.run.totalProcessed.toLocaleString()} tickets in ${res.run.durationMs} ms.`,
      });
    } catch (err) {
      pushToast({
        type: err.status === 403 ? "warning" : "error",
        title: err.status === 403 ? "Admin Role Required" : "Run Failed",
        message: err.message,
      });
    } finally {
      setRunning(false);
    }
  };

  if (loading && !data) {
    return <DashboardSkeleton />;
  }

  const kpis = data?.kpis || {};
  const trends = data?.runTrends || null;
  const dist = data?.distributions || {};
  const monthly = data?.monthlyActivity || [];
  const imports = data?.importActivity || [];
  const recentRuns = data?.recentRuns || [];

  const trend = data?.associationTrend || [];

  const categoryBreakdownData = [
    {
      name: "Native",
      Debugger: dist.categorySplit?.native?.debugger || 0,
      Developer: dist.categorySplit?.native?.developer || 0,
      Support: dist.categorySplit?.native?.support || 0,
    },
    {
      name: "VMDR",
      Debugger: dist.categorySplit?.vmdr?.debugger || 0,
      Developer: dist.categorySplit?.vmdr?.developer || 0,
      Support: dist.categorySplit?.vmdr?.support || 0,
    },
    {
      name: "Endpoint",
      Debugger: dist.categorySplit?.endpoint?.debugger || 0,
      Developer: dist.categorySplit?.endpoint?.developer || 0,
      Support: dist.categorySplit?.endpoint?.support || 0,
    },
  ].filter((row) => (row.name === "VMDR" ? hasVmdr : row.name === "Endpoint" ? hasEndpoint : hasNative));

  const kpiCards = [
    {
      title: "Total Native Tickets",
      value: kpis.totalNativeTickets || 0,
      icon: Layers,
      accent: "#ff8a4c",
      sub: "Loaded from shared native.csv",
      trend: null,
      show: hasNative,
    },
    {
      title: "Total VMDR Tickets",
      value: kpis.totalVmdrTickets || 0,
      icon: Cpu,
      accent: "#8b7cff",
      sub: "Loaded from shared vmdr.csv",
      trend: null,
      show: hasVmdr,
    },
    {
      title: "Total Endpoint Security Tickets",
      value: kpis.totalEndpointTickets || 0,
      icon: ShieldCheck,
      accent: "#14b8a6",
      sub: "Loaded from shared endpoint.csv",
      trend: null,
      show: hasEndpoint,
    },
    {
      title: "Total Tickets Pending in Endpoint Security",
      value: kpis.pendingEndpointTickets || 0,
      icon: Hourglass,
      accent: "#f59e0b",
      sub: "Endpoint tickets with no association ID",
      trend: null,
      show: hasEndpoint,
    },
    {
      title: "Total Tickets Pending in Native",
      value: kpis.pendingNativeTickets || 0,
      icon: Hourglass,
      accent: "#ff8a4c",
      sub: "Native tickets with no association ID",
      trend: null,
      show: hasNative,
    },
    {
      title: "Total Tickets Pending in VMDR",
      value: kpis.pendingVmdrTickets || 0,
      icon: Hourglass,
      accent: "#f97316",
      sub: "VMDR tickets with no association ID",
      trend: null,
      show: hasVmdr,
    },
    {
      title: "Successfully Associated",
      value: kpis.successfullyAssociatedTickets || 0,
      icon: CheckCircle2,
      accent: "#10b981",
      sub: "Tickets with valid association ID",
      trend: trends ? trends.associatedDelta : null,
    },
    {
      title: "Unassociated (Pending)",
      value: kpis.unassociatedTickets || 0,
      icon: ShieldAlert,
      accent: "#f59e0b",
      sub: "Routed via Workbench rules",
      trend: null,
    },
    {
      title: "Association Success Rate",
      value: kpis.associationSuccessRate || 0,
      decimals: 2,
      suffix: "%",
      icon: TrendingUp,
      accent: "#a855f7",
      sub: "Associated / total valid rows",
      trend: trends ? trends.rateDelta : null,
      trendSuffix: "%",
    },
    {
      title: "Latest Data Import",
      textValue: kpis.latestDataImport?.uploadedAt
        ? new Date(kpis.latestDataImport.uploadedAt).toLocaleString()
        : "No imports",
      icon: UploadCloud,
      accent: "#06b6d4",
      sub: kpis.latestDataImport
        ? `${kpis.latestDataImport.fileName} (${kpis.latestDataImport.uploadedBy})`
        : "Awaiting CSV upload",
    },
    {
      title: "Total Snapshots",
      value: kpis.totalAssociationRuns || 0,
      icon: Activity,
      accent: "#f43f5e",
      sub: kpis.totalAssociationRuns ? "Persisted execution history" : "No runs triggered yet",
    },
  ];

  const visibleKpiCards = kpiCards.filter((card) => card.show !== false);
  const trendSeries = [
    hasVmdr && { key: `vmdr${trendMetric}`, name: `VMDR ${trendMetric.toLowerCase()}`, color: "#8b7cff" },
    hasNative && { key: `native${trendMetric}`, name: `Native ${trendMetric.toLowerCase()}`, color: "#ff8a4c" },
    hasEndpoint && { key: `endpoint${trendMetric}`, name: `Endpoint ${trendMetric.toLowerCase()}`, color: "#14b8a6" },
  ].filter(Boolean);

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      style={{ display: "grid", gap: 22 }}
    >
      {/* Header Action Strip */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 14 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: "1.35rem", fontWeight: 700, letterSpacing: "-0.02em" }}>
            Association Intelligence Overview
          </h2>
          <p style={{ margin: "4px 0 0", fontSize: "0.86rem", color: "var(--text-secondary)" }}>
            Real-time metrics computed directly from active Native & VMDR datasets and persisted execution runs.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button type="button" className="aw-btn aw-btn-secondary" onClick={loadDashboard} disabled={loading}>
            <RefreshCw size={15} />
            Refresh
          </button>
          <button
            type="button"
            className="aw-btn aw-btn-secondary"
            onClick={() => navigate(`/space/${hasVmdr ? "vmdr" : hasNative ? "native" : "endpoint"}`)}
            disabled={!hasVmdr && !hasNative && !hasEndpoint}
          >
            Open Workbench
          </button>
          {(isAdmin || managedSpaces.length > 0) && (
            <button
              type="button"
              className="aw-btn aw-btn-primary"
              onClick={handleRunAssociation}
              disabled={running}
            >
              <Play size={15} />
              {running ? "Recording..." : "Run new snapshot"}
            </button>
          )}
        </div>
      </div>

      {/* 7 Animated KPI Cards */}
      <motion.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        className="kpi-grid"
      >
        {visibleKpiCards.map((card) => {
          const Icon = card.icon;
          const hasTrend = card.trend !== null && card.trend !== undefined;
          const positive = (card.trend || 0) >= 0;
          return (
            <GlassCard key={card.title} hover style={{ padding: 18, overflow: "hidden" }}>
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  height: 2,
                  background: `linear-gradient(90deg, ${card.accent}, transparent)`,
                  opacity: 0.75,
                }}
              />
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                <span style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)" }}>
                  {card.title}
                </span>
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 9,
                    background: `${card.accent}1f`,
                    border: `1px solid ${card.accent}44`,
                    display: "grid",
                    placeItems: "center",
                    color: card.accent,
                  }}
                >
                  <Icon size={16} />
                </div>
              </div>

              <div style={{ fontSize: card.textValue ? "1.02rem" : "1.75rem", fontWeight: 700, lineHeight: 1.2 }}>
                {card.textValue ? (
                  <span className="aw-mono" style={{ fontSize: "0.95rem" }}>{card.textValue}</span>
                ) : (
                  <AnimatedCounter
                    value={card.value}
                    decimals={card.decimals || 0}
                    suffix={card.suffix || ""}
                  />
                )}
              </div>

              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 10 }}>
                <span style={{ fontSize: "0.74rem", color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {card.sub}
                </span>
                {hasTrend && (
                  <span
                    className={`aw-badge ${positive ? "aw-badge-emerald" : "aw-badge-rose"}`}
                    style={{ fontSize: "0.7rem" }}
                  >
                    {positive ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                    {positive ? "+" : ""}
                    {card.trend}
                    {card.trendSuffix || ""}
                  </span>
                )}
              </div>
            </GlassCard>
          );
        })}
      </motion.div>

      {/* Association Trend: ticket count of every uploaded data sheet, by upload date */}
      <GlassCard hover style={{ padding: 20 }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 14 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: "0.98rem" }}>Association Trend</h3>
            <div style={{ fontSize: "0.77rem", color: "var(--text-muted)" }}>
              Ticket count in each uploaded data sheet, by upload date
            </div>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            {["Total", "Pending"].map((metric) => (
              <button
                key={metric}
                type="button"
                className={`aw-btn ${trendMetric === metric ? "aw-btn-primary" : "aw-btn-secondary"}`}
                style={{ padding: "5px 12px", fontSize: "0.76rem" }}
                onClick={() => setTrendMetric(metric)}
              >
                {metric === "Total" ? "Total tickets" : "Pending tickets"}
              </button>
            ))}
          </div>
        </div>

        {trend.length > 0 ? (
          <div style={{ height: 300 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                <XAxis dataKey="date" stroke="var(--chart-axis)" fontSize={11} />
                <YAxis allowDecimals={false} stroke="var(--chart-axis)" fontSize={11} />
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {trendSeries.map((series) => (
                  <Line
                    key={series.key}
                    type="monotone"
                    dataKey={series.key}
                    name={series.name}
                    stroke={series.color}
                    strokeWidth={2.4}
                    dot={{ r: 4 }}
                    activeDot={{ r: 6 }}
                    connectNulls
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyChartState message="No data sheets uploaded yet. Each CSV upload adds a point to this trend." />
        )}
      </GlassCard>

      {/* Row 1 Charts: Native vs VMDR + Associated vs Unassociated */}
      <div className="charts-grid-2">
        <GlassCard hover style={{ padding: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: "0.98rem" }}>Native vs VMDR Distribution</h3>
              <div style={{ fontSize: "0.77rem", color: "var(--text-muted)" }}>
                Ticket volume & pending routing categories by team
              </div>
            </div>
            <Database size={16} color="#ff8a4c" />
          </div>

          {kpis.totalTickets > 0 ? (
            <div style={{ height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryBreakdownData} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                  <XAxis dataKey="name" stroke="var(--chart-axis)" fontSize={12} />
                  <YAxis stroke="var(--chart-axis)" fontSize={12} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="Debugger" stackId="a" fill="#8b7cff" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Developer" stackId="a" fill="#ff8a4c" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Support" stackId="a" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyChartState message="No tickets loaded yet. Upload native.csv, vmdr.csv or endpoint.csv in Data Management." />
          )}
        </GlassCard>

        <GlassCard hover style={{ padding: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: "0.98rem" }}>Associated vs Unassociated Tickets</h3>
              <div style={{ fontSize: "0.77rem", color: "var(--text-muted)" }}>
                Combined success rate across all active datasets
              </div>
            </div>
            <span className="aw-badge aw-badge-indigo">
              {kpis.associationSuccessRate || 0}% Associated
            </span>
          </div>

          {kpis.totalTickets > 0 ? (
            <div style={{ height: 260, display: "grid", gridTemplateColumns: "1fr 180px", alignItems: "center" }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={dist.associationStatus || []}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={92}
                    paddingAngle={4}
                  >
                    {(dist.associationStatus || []).map((_, idx) => (
                      <Cell key={idx} fill={idx === 0 ? "#10b981" : "#f59e0b"} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              <div style={{ display: "grid", gap: 12 }}>
                {(dist.associationStatus || []).map((item, idx) => (
                  <div
                    key={item.name}
                    style={{
                      padding: "10px 12px",
                      borderRadius: 10,
                      background: "var(--bg-surface-soft)",
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 7, fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                      <span
                        style={{
                          width: 9,
                          height: 9,
                          borderRadius: 999,
                          background: idx === 0 ? "#10b981" : "#f59e0b",
                        }}
                      />
                      {item.name}
                    </div>
                    <div className="aw-mono" style={{ fontSize: "1.15rem", fontWeight: 700, marginTop: 4 }}>
                      {item.value.toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <EmptyChartState message="Upload CSV datasets to inspect associated vs pending ticket ratios." />
          )}
        </GlassCard>
      </div>

      {/* Row 2 Charts: Association Activity Over Time + Data Import Activity */}
      <div className="charts-grid-2">
        <GlassCard hover style={{ padding: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: "0.98rem" }}>Ticket & Association Activity Over Time</h3>
              <div style={{ fontSize: "0.77rem", color: "var(--text-muted)" }}>
                Monthly Native & VMDR volume based on TicketCreatedTime
              </div>
            </div>
          </div>

          {monthly.length > 0 ? (
            <div style={{ height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthly}>
                  <defs>
                    <linearGradient id="gradNative" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ff8a4c" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#ff8a4c" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="gradVmdr" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b7cff" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#8b7cff" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                  <XAxis dataKey="month" stroke="var(--chart-axis)" fontSize={11} />
                  <YAxis stroke="var(--chart-axis)" fontSize={11} />
                  <Tooltip content={<ChartTooltip />} />
                  <Area type="monotone" dataKey="native" name="Native" stroke="#ff8a4c" fill="url(#gradNative)" strokeWidth={2} />
                  <Area type="monotone" dataKey="vmdr" name="VMDR" stroke="#8b7cff" fill="url(#gradVmdr)" strokeWidth={2} />
                  {hasEndpoint && <Area type="monotone" dataKey="endpoint" name="Endpoint" stroke="#14b8a6" fill="none" strokeWidth={2} />}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyChartState message="No monthly timeline data available." />
          )}
        </GlassCard>

        <GlassCard hover style={{ padding: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: "0.98rem" }}>Data Import Activity</h3>
              <div style={{ fontSize: "0.77rem", color: "var(--text-muted)" }}>
                Validated CSV uploads recorded via Data Management APIs
              </div>
            </div>
            <UploadCloud size={16} color="#06b6d4" />
          </div>

          {imports.length > 0 ? (
            <div style={{ height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={imports}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                  <XAxis dataKey="date" stroke="var(--chart-axis)" fontSize={11} />
                  <YAxis allowDecimals={false} stroke="var(--chart-axis)" fontSize={11} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="nativeUploads" name="Native CSV" fill="#ff8a4c" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="vmdrUploads" name="VMDR CSV" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="failed" name="Failed" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyChartState message="No CSV uploads have been submitted through the Workbench UI yet. Initial datasets are served from shared-data." />
          )}
        </GlassCard>
      </div>

      {/* Recent Association Execution History */}
      <GlassCard style={{ padding: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: "0.98rem" }}>Recent Association Execution History</h3>
            <div style={{ fontSize: "0.77rem", color: "var(--text-muted)" }}>
              Persisted execution runs across Native & VMDR datasets
            </div>
          </div>
          <button type="button" className="aw-btn aw-btn-secondary" onClick={() => navigate("/history")}>
            <Clock size={14} />
            View Full History
          </button>
        </div>

        {recentRuns.length === 0 ? (
          <div
            style={{
              padding: "28px 18px",
              textAlign: "center",
              border: "1px dashed rgba(148, 163, 184, 0.16)",
              borderRadius: 12,
              color: "var(--text-secondary)",
              fontSize: "0.86rem",
            }}
          >
            No snapshots have been recorded yet.{" "}
            {isAdmin
              ? "Click 'Run new snapshot' above to record the current ticket counts."
              : "An administrator can record a snapshot from the Dashboard or Admin Panel."}
          </div>
        ) : (
          <div className="aw-table-wrap">
            <table className="aw-table">
              <thead>
                <tr>
                  <th>Executed At</th>
                  <th>Teams</th>
                  <th>Total Records</th>
                  <th>Associated</th>
                  <th>Unassociated</th>
                  <th>Duration</th>
                  <th>Initiated By</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentRuns.map((run) => (
                  <tr key={run.id}>
                    <td className="aw-mono" style={{ fontSize: "0.78rem" }}>
                      {new Date(run.executedAt).toLocaleString()}
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6 }}>
                        {(run.teams || []).map((t) => (
                          <span key={t} className="aw-badge aw-badge-cyan">{t.toUpperCase()}</span>
                        ))}
                      </div>
                    </td>
                    <td className="aw-mono">{run.totalProcessed.toLocaleString()}</td>
                    <td className="aw-mono" style={{ color: "var(--accent-emerald)" }}>{run.successfullyAssociated.toLocaleString()}</td>
                    <td className="aw-mono" style={{ color: "var(--accent-amber)" }}>{run.unassociated.toLocaleString()}</td>
                    <td className="aw-mono">{run.durationMs} ms</td>
                    <td>{run.initiatedBy}</td>
                    <td><StatusBadge status={run.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>
    </motion.div>
  );
}
