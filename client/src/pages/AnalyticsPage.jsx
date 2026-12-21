import React, { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { BarChart3, Filter, RefreshCw } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { pageVariants } from "../animations/variants";
import AnimatedCounter from "../components/common/AnimatedCounter";
import ChartTooltip from "../components/common/ChartTooltip";
import GlassCard from "../components/common/GlassCard";
import { DashboardSkeleton } from "../components/common/SkeletonLoader";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../services/api";

const COLORS = ["#8b7cff", "#ff8a4c", "#10b981", "#f59e0b", "#f43f5e", "#a855f7"];

export default function AnalyticsPage() {
  const { spaces } = useAuth();
  const { pushToast } = useToast();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [team, setTeam] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAnalytics({ team, startDate, endDate });
      setReport(res);
    } catch (err) {
      pushToast({ type: "error", title: "Analytics Load Error", message: err.message });
    } finally {
      setLoading(false);
    }
  }, [team, startDate, endDate, pushToast]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (loading && !report) {
    return <DashboardSkeleton />;
  }

  const summary = report?.summary || {};
  const monthlyTrend = report?.monthlyTrend || [];
  const unassociated = report?.unassociatedBreakdown || {};
  const uploadFrequency = report?.uploadFrequency || [];
  const performanceHistory = report?.processingPerformance || [];

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      style={{ display: "grid", gap: 20 }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 14 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: "1.35rem", fontWeight: 700 }}>Analytics & Reporting</h2>
          <p style={{ margin: "4px 0 0", fontSize: "0.86rem", color: "var(--text-secondary)" }}>
            Deep distribution trends, unassociated ticket root-cause breakdown, and processing telemetry.
          </p>
        </div>

        <button type="button" className="aw-btn aw-btn-secondary" onClick={loadAnalytics}>
          <RefreshCw size={15} />
          Refresh Analytics
        </button>
      </div>

      {/* Filters */}
      <GlassCard style={{ padding: 16 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.8rem", fontWeight: 600, color: "var(--text-secondary)" }}>
            <Filter size={14} />
            Scope:
          </div>
          <select className="aw-select" style={{ width: 170 }} value={team} onChange={(e) => setTeam(e.target.value)}>
            <option value="all">{spaces.length > 1 ? "All Teams (Combined)" : "My Space"}</option>
            {spaces.includes("native") && <option value="native">Native Team Only</option>}
            {spaces.includes("vmdr") && <option value="vmdr">VMDR Team Only</option>}
            {spaces.includes("endpoint") && <option value="endpoint">Endpoint Security Only</option>}
          </select>
          <input type="date" className="aw-input" style={{ width: 160 }} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          <span style={{ color: "var(--text-muted)" }}>to</span>
          <input type="date" className="aw-input" style={{ width: 160 }} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          {(team !== "all" || startDate || endDate) && (
            <button
              type="button"
              className="aw-btn aw-btn-ghost"
              onClick={() => {
                setTeam("all");
                setStartDate("");
                setEndDate("");
              }}
            >
              Reset
            </button>
          )}
        </div>
      </GlassCard>

      {/* Summary Strip */}
      <div className="kpi-grid">
        <GlassCard hover style={{ padding: 18 }}>
          <div style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>Filtered Tickets</div>
          <div style={{ fontSize: "1.65rem", fontWeight: 700, marginTop: 6 }}>
            <AnimatedCounter value={summary.total || 0} />
          </div>
        </GlassCard>
        <GlassCard hover style={{ padding: 18 }}>
          <div style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>Associated</div>
          <div style={{ fontSize: "1.65rem", fontWeight: 700, marginTop: 6, color: "var(--accent-emerald)" }}>
            <AnimatedCounter value={summary.associated || 0} />
          </div>
        </GlassCard>
        <GlassCard hover style={{ padding: 18 }}>
          <div style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>Unassociated (Pending)</div>
          <div style={{ fontSize: "1.65rem", fontWeight: 700, marginTop: 6, color: "var(--accent-amber)" }}>
            <AnimatedCounter value={summary.unassociated || 0} />
          </div>
        </GlassCard>
        <GlassCard hover style={{ padding: 18 }}>
          <div style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>Association Rate</div>
          <div style={{ fontSize: "1.65rem", fontWeight: 700, marginTop: 6, color: "var(--accent-indigo)" }}>
            <AnimatedCounter value={summary.associationRate || 0} decimals={2} suffix="%" />
          </div>
        </GlassCard>
      </div>

      {/* Association Trends & Unassociated Categories */}
      <div className="charts-grid-2">
        <GlassCard hover style={{ padding: 20 }}>
          <h3 style={{ margin: "0 0 14px", fontSize: "0.98rem" }}>Monthly Association Volume & Rate (%)</h3>
          {monthlyTrend.length > 0 ? (
            <div style={{ height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={monthlyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                  <XAxis dataKey="month" stroke="var(--chart-axis)" fontSize={11} />
                  <YAxis yAxisId="left" stroke="var(--chart-axis)" fontSize={11} />
                  <YAxis yAxisId="right" orientation="right" stroke="#a855f7" fontSize={11} domain={[0, 100]} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar yAxisId="left" dataKey="unassociated" name="Unassociated" stackId="a" fill="#f59e0b" />
                  <Bar yAxisId="left" dataKey="associated" name="Associated" stackId="a" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Line yAxisId="right" type="monotone" dataKey="rate" name="Success Rate %" stroke="#a855f7" strokeWidth={2.5} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div style={{ padding: 30, textAlign: "center", color: "var(--text-muted)" }}>No data for selected range.</div>
          )}
        </GlassCard>

        <GlassCard hover style={{ padding: 20 }}>
          <h3 style={{ margin: "0 0 14px", fontSize: "0.98rem" }}>Unassociated Ticket Routing Breakdown</h3>
          <div style={{ height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={unassociated.byCategory || []}
                  dataKey="count"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={95}
                  paddingAngle={4}
                >
                  {(unassociated.byCategory || []).map((_, idx) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>
      </div>

      {/* Top Unassociated Modules & Classifications */}
      <div className="charts-grid-2">
        <GlassCard hover style={{ padding: 20 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
            <h3 style={{ margin: 0, fontSize: "0.98rem" }}>Top Unassociated Modules</h3>
            <BarChart3 size={16} color="#ff8a4c" />
          </div>
          {(unassociated.byModule || []).length > 0 ? (
            <div style={{ height: 290 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={unassociated.byModule} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                  <XAxis type="number" stroke="var(--chart-axis)" fontSize={11} />
                  <YAxis type="category" dataKey="name" stroke="var(--chart-axis)" fontSize={11} width={130} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="count" name="Pending Tickets" fill="#ff8a4c" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div style={{ padding: 30, textAlign: "center", color: "var(--text-muted)" }}>No module data.</div>
          )}
        </GlassCard>

        <GlassCard hover style={{ padding: 20 }}>
          <h3 style={{ margin: "0 0 14px", fontSize: "0.98rem" }}>Unassociated Ticket Classifications</h3>
          {(unassociated.byClassification || []).length > 0 ? (
            <div style={{ height: 290 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={unassociated.byClassification} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                  <XAxis type="number" stroke="var(--chart-axis)" fontSize={11} />
                  <YAxis type="category" dataKey="name" stroke="var(--chart-axis)" fontSize={11} width={140} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="count" name="Pending Tickets" fill="#8b7cff" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div style={{ padding: 30, textAlign: "center", color: "var(--text-muted)" }}>No classification data.</div>
          )}
        </GlassCard>
      </div>

      {/* Upload Frequency & Processing Performance */}
      <div className="charts-grid-2">
        <GlassCard hover style={{ padding: 20 }}>
          <h3 style={{ margin: "0 0 14px", fontSize: "0.98rem" }}>Processing Duration Telemetry (ms)</h3>
          {performanceHistory.length > 0 ? (
            <div style={{ height: 240 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={performanceHistory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                  <XAxis dataKey="id" stroke="var(--chart-axis)" fontSize={11} />
                  <YAxis stroke="var(--chart-axis)" fontSize={11} />
                  <Tooltip content={<ChartTooltip />} />
                  <Line type="monotone" dataKey="durationMs" name="Duration (ms)" stroke="#10b981" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div style={{ padding: 36, textAlign: "center", color: "var(--text-muted)", fontSize: "0.84rem" }}>
              Record snapshots to capture real processing telemetry.
            </div>
          )}
        </GlassCard>

        <GlassCard hover style={{ padding: 20 }}>
          <h3 style={{ margin: "0 0 14px", fontSize: "0.98rem" }}>Upload Frequency by Date</h3>
          {uploadFrequency.length > 0 ? (
            <div style={{ height: 240 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={uploadFrequency}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                  <XAxis dataKey="date" stroke="var(--chart-axis)" fontSize={11} />
                  <YAxis allowDecimals={false} stroke="var(--chart-axis)" fontSize={11} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="success" name="Succeeded" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="failed" name="Rejected" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div style={{ padding: 36, textAlign: "center", color: "var(--text-muted)", fontSize: "0.84rem" }}>
              No UI upload frequency records yet.
            </div>
          )}
        </GlassCard>
      </div>
    </motion.div>
  );
}
