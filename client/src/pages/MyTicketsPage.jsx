import React, { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ChevronDown, ChevronRight, ExternalLink, Link2, RefreshCw, Search } from "lucide-react";
import { computeAssignments, formatMonthLabel, monthDesc, monthKey } from "@shared/associationEngine";
import { pageVariants } from "../animations/variants";
import GlassCard from "../components/common/GlassCard";
import { TableSkeleton } from "../components/common/SkeletonLoader";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../services/api";
import { buildAssociateUrl } from "../utils/associationLink";

const TEAM_LABEL = { vmdr: "VMDR", native: "Native", endpoint: "Endpoint" };

function ageDays(iso) {
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86400000));
}

export default function MyTicketsPage() {
  const { user, isAdmin, spaces } = useAuth();
  const { pushToast } = useToast();
  const myHandle = String(user?.email || "").toLowerCase().split("@")[0];

  const [workspaces, setWorkspaces] = useState({});
  const [loading, setLoading] = useState(true);
  const [viewAs, setViewAs] = useState(myHandle);
  const [includeInvolved, setIncludeInvolved] = useState(true);
  const [teamFilter, setTeamFilter] = useState("all");
  const [monthFilter, setMonthFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const entries = await Promise.all(spaces.map(async (t) => [t, await api.getWorkspace(t)]));
      setWorkspaces(Object.fromEntries(entries));
    } catch (err) {
      pushToast({ type: "error", title: "Failed to Load Tickets", message: err.message });
    } finally {
      setLoading(false);
    }
  }, [spaces, pushToast]);

  useEffect(() => {
    load();
  }, [load]);

  // Every pending ticket routed to someone, per team, with the assignee it resolves to
  const routed = useMemo(() => {
    const out = [];
    Object.entries(workspaces).forEach(([team, ws]) => {
      if (!ws?.tickets || !ws.config) return;
      const pending = ws.tickets.filter((t) => t.__isPending);
      const assignments = computeAssignments(pending, `${team}_overall`, ws.config);
      Object.values(assignments).forEach((byAssignee) =>
        Object.entries(byAssignee).forEach(([assignee, list]) =>
          list.forEach((t) => out.push({ team, assignee, ticket: t }))
        )
      );
    });
    return out;
  }, [workspaces]);

  const assigneeOptions = useMemo(
    () => [...new Set([myHandle, ...routed.map((r) => r.assignee)])].filter(Boolean).sort(),
    [routed, myHandle]
  );

  const mine = useMemo(() => {
    const seen = new Set();
    const rows = [];
    routed.forEach(({ team, assignee, ticket }) => {
      const assigned = assignee === viewAs;
      const involved = includeInvolved && (ticket.developers || []).includes(viewAs);
      if (!assigned && !involved) return;
      const key = `${team}-${ticket.ticket_id}`;
      if (seen.has(key)) return;
      seen.add(key);
      rows.push({
        key,
        team,
        ticket,
        reason: assigned ? `Assigned (${ticket.__category || "routed"})` : "Listed developer",
        month: monthKey(ticket.created_at),
      });
    });
    return rows.sort((a, b) => new Date(a.ticket.created_at) - new Date(b.ticket.created_at));
  }, [routed, viewAs, includeInvolved]);

  const months = useMemo(() => [...new Set(mine.map((r) => r.month))].sort(monthDesc), [mine]);

  const visible = mine.filter((r) => {
    if (teamFilter !== "all" && r.team !== teamFilter) return false;
    if (monthFilter !== "all" && r.month !== monthFilter) return false;
    if (search) {
      const t = r.ticket;
      const hay = `${t.ticket_id} ${t.ticket_subject} ${t.module} ${t.ticket_classification} ${t.problem_description}`.toLowerCase();
      if (!hay.includes(search.toLowerCase())) return false;
    }
    return true;
  });

  if (loading && !Object.keys(workspaces).length) return <TableSkeleton rows={8} />;

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit" style={{ display: "grid", gap: 18 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: "1.35rem", fontWeight: 700 }}>My Tickets</h2>
          <p style={{ margin: "4px 0 0", fontSize: "0.86rem", color: "var(--text-secondary)" }}>
            Pending tickets routed to <span className="aw-mono">{viewAs}</span>. Review the problem description, then use
            <strong> Associate</strong> to open the pre-filled association form.
          </p>
        </div>
        <button type="button" className="aw-btn aw-btn-secondary" onClick={load} disabled={loading}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      <GlassCard style={{ padding: 14, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
        <span className="aw-badge aw-badge-amber aw-mono">Pending: {mine.length}</span>
        {spaces.length > 1 &&
          ["all", ...spaces].map((t) => (
            <button
              key={t}
              type="button"
              className={`aw-btn ${teamFilter === t ? "aw-btn-primary" : "aw-btn-secondary"}`}
              style={{ padding: "5px 10px", fontSize: "0.76rem" }}
              onClick={() => setTeamFilter(t)}
            >
              {t === "all" ? "All" : TEAM_LABEL[t]}
            </button>
          ))}
        <select className="aw-select" style={{ width: 160 }} value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)}>
          <option value="all">All months</option>
          {months.map((m) => (
            <option key={m} value={m}>{formatMonthLabel(m)}</option>
          ))}
        </select>
        <div style={{ position: "relative", flex: "1 1 200px", maxWidth: 320 }}>
          <Search size={14} style={{ position: "absolute", left: 10, top: 11, color: "var(--text-muted)" }} />
          <input className="aw-input" style={{ paddingLeft: 30 }} placeholder="Search ID, subject, module..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.78rem", color: "var(--text-secondary)" }}>
          <input type="checkbox" checked={includeInvolved} onChange={(e) => setIncludeInvolved(e.target.checked)} />
          Also tickets where I'm a listed developer
        </label>
        {isAdmin && (
          <select className="aw-select" style={{ width: 200 }} value={viewAs} onChange={(e) => setViewAs(e.target.value)} title="View another person's tickets">
            {assigneeOptions.map((a) => (
              <option key={a} value={a}>{a === myHandle ? `${a} (me)` : a}</option>
            ))}
          </select>
        )}
      </GlassCard>

      <GlassCard style={{ padding: 0, overflow: "hidden" }}>
        {visible.length === 0 ? (
          <div style={{ padding: 32, textAlign: "center", color: "var(--text-secondary)", fontSize: "0.88rem" }}>
            No pending tickets are routed to <span className="aw-mono">{viewAs}</span>
            {mine.length ? " with these filters." : "."}
          </div>
        ) : (
          <div className="aw-table-wrap">
            <table className="aw-table">
              <thead>
                <tr>
                  <th style={{ width: 28 }} />
                  <th>Ticket</th>
                  <th>Team</th>
                  <th>Module</th>
                  <th>Classification</th>
                  <th>Created</th>
                  <th>Why</th>
                  <th className="aw-sticky-right" style={{ textAlign: "right" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(({ key, team, ticket, reason }) => {
                  const open = expanded === key;
                  return (
                    <React.Fragment key={key}>
                      <tr style={{ cursor: "pointer" }} onClick={() => setExpanded(open ? null : key)}>
                        <td>{open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</td>
                        <td>
                          <div className="aw-mono" style={{ fontWeight: 700 }}>{ticket.ticket_id}</div>
                          <div style={{ fontSize: "0.74rem", color: "var(--text-muted)", maxWidth: 320, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {ticket.ticket_subject || "-"}
                          </div>
                        </td>
                        <td><span className="aw-badge aw-badge-slate">{TEAM_LABEL[team]}</span></td>
                        <td>{ticket.module || "-"}</td>
                        <td>{ticket.ticket_classification || "-"}</td>
                        <td className="aw-mono" style={{ fontSize: "0.76rem" }}>
                          {new Date(ticket.created_at).toLocaleDateString()}
                          <div style={{ color: "var(--text-muted)" }}>{ageDays(ticket.created_at)}d old</div>
                        </td>
                        <td style={{ fontSize: "0.76rem" }}>{reason}</td>
                        <td className="aw-sticky-right" style={{ textAlign: "right", whiteSpace: "nowrap" }} onClick={(e) => e.stopPropagation()}>
                          {ticket.ticket_url && (
                            <a className="aw-btn aw-btn-ghost" href={ticket.ticket_url} target="_blank" rel="noopener noreferrer" title="Open in Desk">
                              <ExternalLink size={14} />
                            </a>
                          )}
                          <a
                            className="aw-btn aw-btn-primary"
                            href={buildAssociateUrl(ticket)}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ marginLeft: 6, textDecoration: "none" }}
                          >
                            <Link2 size={14} /> Associate
                          </a>
                        </td>
                      </tr>
                      {open && (
                        <tr>
                          <td />
                          <td colSpan={7}>
                            <div style={{ display: "grid", gap: 10, padding: "6px 0 10px", fontSize: "0.84rem", lineHeight: 1.6 }}>
                              <div>
                                <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--text-muted)" }}>PROBLEM DESCRIPTION</div>
                                <div style={{ whiteSpace: "pre-wrap" }}>{ticket.problem_description || "Not provided."}</div>
                              </div>
                              {ticket.ai_summary && (
                                <div>
                                  <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--text-muted)" }}>AI SUMMARY</div>
                                  <div style={{ whiteSpace: "pre-wrap" }}>{ticket.ai_summary}</div>
                                </div>
                              )}
                              <div className="aw-mono" style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>
                                Developers: {(ticket.developers || []).join(", ") || "-"} · Status: {ticket.support_ticket_status || ticket.status || "-"} · Dept: {ticket.department || "-"}
                              </div>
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
