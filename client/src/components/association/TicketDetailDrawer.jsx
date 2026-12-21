import React from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Link2,
  GitBranch,
  Layers,
  Tag,
  UserCheck,
  X,
} from "lucide-react";
import { drawerPanel, modalBackdrop } from "../../animations/variants";
import StatusBadge from "../common/StatusBadge";
import { buildAssociateUrl } from "../../utils/associationLink";

export default function TicketDetailDrawer({ ticket, team, onClose }) {
  const isAssociated = ticket && !ticket.__isPending;
  const assignee = ticket?.__canonicalAssignee || ticket?.__assignedTo || ticket?.association_id || "unassigned";

  return createPortal(
    <AnimatePresence>
      {ticket && (
        <>
          <motion.div
            variants={modalBackdrop}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={onClose}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 1100,
              background: "rgba(2, 6, 23, 0.62)",
              backdropFilter: "blur(5px)",
            }}
          />
          <motion.aside
            variants={drawerPanel}
            initial="initial"
            animate="animate"
            exit="exit"
            className="glass-panel"
            style={{
              position: "fixed",
              top: 12,
              right: 12,
              bottom: 12,
              width: "min(540px, calc(100vw - 24px))",
              zIndex: 1110,
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              borderRadius: 18,
              color: "var(--text-primary)",
            }}
          >
            {/* Header */}
            <div
              style={{
                padding: "18px 22px",
                borderBottom: "1px solid var(--border-subtle)",
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "space-between",
                gap: 12,
                background: "var(--bg-surface-soft)",
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span className="aw-mono" style={{ fontSize: "1.05rem", fontWeight: 700, color: "var(--accent-cyan)" }}>
                    #{ticket.ticket_id}
                  </span>
                  <span className="aw-badge aw-badge-slate">{String(team || "").toUpperCase()}</span>
                  <StatusBadge
                    status={isAssociated ? "associated" : "pending"}
                    label={isAssociated ? "Associated" : "Unassociated (Pending)"}
                  />
                  {ticket.__category && ticket.__category !== "associated" && (
                    <StatusBadge status={ticket.__category} label={ticket.__category} />
                  )}
                </div>
                <div style={{ fontSize: "0.92rem", fontWeight: 600, marginTop: 8, lineHeight: 1.4, color: "var(--text-primary)" }}>
                  {ticket.ticket_subject || ticket.problem_description || ticket.module || "Support Ticket"}
                </div>
              </div>
              <button type="button" className="aw-btn aw-btn-ghost" onClick={onClose} style={{ padding: 6 }}>
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div style={{ flex: 1, overflowY: "auto", padding: 22, display: "grid", gap: 18, alignContent: "start" }}>
              {/* Association Relationship Visualization */}
              <div
                style={{
                  padding: 16,
                  borderRadius: 14,
                  background: "linear-gradient(135deg, rgba(255, 106, 61, 0.08), rgba(139, 124, 255, 0.08))",
                  border: "1px solid rgba(255, 138, 76, 0.24)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.78rem", fontWeight: 700, color: "var(--accent-cyan)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 12 }}>
                  <GitBranch size={14} />
                  Association Match Pipeline
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    flexWrap: "wrap",
                  }}
                >
                  <div
                    style={{
                      flex: "1 1 110px",
                      padding: "9px 11px",
                      borderRadius: 10,
                      background: "var(--bg-surface-deep)",
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    <div style={{ fontSize: "0.68rem", color: "var(--text-muted)" }}>Source Ticket</div>
                    <div className="aw-mono" style={{ fontSize: "0.84rem", fontWeight: 700, marginTop: 2, color: "var(--text-primary)" }}>
                      #{ticket.ticket_id}
                    </div>
                  </div>

                  <ArrowRight size={16} color="#ff8a4c" />

                  <div
                    style={{
                      flex: "1 1 130px",
                      padding: "9px 11px",
                      borderRadius: 10,
                      background: "var(--bg-surface-deep)",
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    <div style={{ fontSize: "0.68rem", color: "var(--text-muted)" }}>Matched Rule</div>
                    <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--accent-indigo)", marginTop: 2 }}>
                      {ticket.__matchRule || "Pending Classification"}
                    </div>
                  </div>

                  <ArrowRight size={16} color="#10b981" />

                  <div
                    style={{
                      flex: "1 1 120px",
                      padding: "9px 11px",
                      borderRadius: 10,
                      background: "var(--bg-surface-deep)",
                      border: "1px solid rgba(16, 185, 129, 0.35)",
                    }}
                  >
                    <div style={{ fontSize: "0.68rem", color: "var(--text-muted)" }}>
                      {isAssociated ? "Association Ref" : "Routed Assignee"}
                    </div>
                    <div className="aw-mono" style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--accent-emerald)", marginTop: 2 }}>
                      {assignee}
                    </div>
                  </div>
                </div>

                {ticket.__matchReason && (
                  <div
                    style={{
                      marginTop: 12,
                      padding: "10px 12px",
                      borderRadius: 10,
                      background: "var(--bg-surface-deep)",
                      fontSize: "0.81rem",
                      color: "var(--text-primary)",
                      lineHeight: 1.5,
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 8,
                    }}
                  >
                    <CheckCircle2 size={15} color="#ff8a4c" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{ticket.__matchReason}</span>
                  </div>
                )}
              </div>

              {/* Key Attributes Grid */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
                <MetaItem icon={Layers} label="Module" value={ticket.module || "-"} />
                <MetaItem icon={Tag} label="Classification" value={ticket.ticket_classification || "-"} />
                <MetaItem
                  icon={Calendar}
                  label="Created Time"
                  value={ticket.created_at ? new Date(ticket.created_at).toLocaleString() : "-"}
                />
                <MetaItem icon={Calendar} label="Closed Time" value={ticket.ticket_closed_time || "-"} />
                <MetaItem icon={UserCheck} label="Ticket State" value={ticket.status || "-"} />
                <MetaItem icon={UserCheck} label="Support Status" value={ticket.support_ticket_status || "-"} />
              </div>

              {/* Developers */}
              <div className="glass-card" style={{ padding: 14 }}>
                <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: 8, fontWeight: 600 }}>
                  Developers Listed on Ticket
                </div>
                {ticket.developers && ticket.developers.length > 0 ? (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {ticket.developers.map((dev) => (
                      <span key={dev} className="aw-badge aw-badge-cyan aw-mono">
                        {dev}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>None specified</div>
                )}
              </div>

              {/* Problem Description / AI Summary */}
              {(ticket.problem_description || ticket.ai_summary) && (
                <div className="glass-card" style={{ padding: 14, display: "grid", gap: 10 }}>
                  {ticket.problem_description && (
                    <div>
                      <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 600, marginBottom: 4 }}>
                        Problem Description
                      </div>
                      <div style={{ fontSize: "0.83rem", color: "var(--text-primary)", lineHeight: 1.55 }}>
                        {ticket.problem_description}
                      </div>
                    </div>
                  )}
                  {ticket.ai_summary && (
                    <div>
                      <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 600, marginBottom: 4 }}>
                        AI Summary
                      </div>
                      <div style={{ fontSize: "0.81rem", color: "var(--text-secondary)", whiteSpace: "pre-line", lineHeight: 1.55 }}>
                        {ticket.ai_summary}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div
              style={{
                padding: "14px 22px",
                borderTop: "1px solid var(--border-subtle)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
                background: "var(--bg-surface-soft)",
              }}
            >
              {ticket.__isPending && (
                <a
                  href={buildAssociateUrl(ticket)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="aw-btn aw-btn-primary"
                  style={{ textDecoration: "none" }}
                >
                  <Link2 size={14} />
                  Associate
                </a>
              )}
              {ticket.ticket_url ? (
                <a
                  href={ticket.ticket_url}
                  target="_blank"
                  rel="noreferrer"
                  className="aw-btn aw-btn-primary"
                  style={{ textDecoration: "none" }}
                >
                  Open in Zoho Desk
                  <ExternalLink size={14} />
                </a>
              ) : (
                <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>No external ticket URL</span>
              )}
              <button type="button" className="aw-btn aw-btn-secondary" onClick={onClose}>
                Close
              </button>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>,
    document.body
  );
}

function MetaItem({ icon: Icon, label, value }) {
  return (
    <div
      style={{
        padding: "10px 12px",
        borderRadius: 10,
        background: "var(--bg-surface-soft)",
        border: "1px solid var(--border-subtle)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.72rem", color: "var(--text-muted)" }}>
        <Icon size={12} />
        {label}
      </div>
      <div style={{ fontSize: "0.83rem", fontWeight: 600, marginTop: 4, wordBreak: "break-word", color: "var(--text-primary)" }}>
        {value}
      </div>
    </div>
  );
}
