import ScrollArea from "../common/ScrollArea";
import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  Columns,
  Download,
  FileText,
  Info,
  Link2,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  COLUMN_LABELS,
  VISIBLE_COLUMN_KEYS,
  displayValue,
  formatMonthLabel,
  normalizeName,
} from "@shared/associationEngine";
import { modalBackdrop, modalPanel } from "../../animations/variants";
import StatusBadge from "../common/StatusBadge";
import { buildAssociateUrl } from "../../utils/associationLink";

export default function DrilldownModal({
  drilldown,
  tickets = [],
  visibleCols,
  setVisibleCols,
  onClose,
  onSelectTicket,
  onExportCsv,
  onExportTxt,
}) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState({ key: "created_at", dir: "desc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [showCols, setShowCols] = useState(false);

  useEffect(() => {
    setSearch("");
    setPage(1);
    setShowCols(false);
  }, [drilldown]);

  useEffect(() => {
    if (!drilldown) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drilldown, onClose]);

  const categoryCounts = useMemo(() => {
    return tickets.reduce(
      (acc, t) => {
        const cat = normalizeName(t.__category || "support");
        if (cat === "debugger") acc.debugger += 1;
        else if (cat === "developer") acc.developer += 1;
        else if (cat === "associated") acc.associated += 1;
        else acc.support += 1;
        return acc;
      },
      { debugger: 0, developer: 0, support: 0, associated: 0 }
    );
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    let list = tickets;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((t) => {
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

    if (sort.key) {
      const factor = sort.dir === "asc" ? 1 : -1;
      list = [...list].sort((a, b) => {
        if (sort.key === "created_at") {
          return (new Date(a.created_at).getTime() - new Date(b.created_at).getTime()) * factor;
        }
        return (
          displayValue(a, sort.key).localeCompare(displayValue(b, sort.key), undefined, {
            numeric: true,
            sensitivity: "base",
          }) * factor
        );
      });
    }
    return list;
  }, [tickets, search, sort]);

  const totalPages = Math.max(1, Math.ceil(filteredTickets.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageTickets = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredTickets.slice(start, start + pageSize);
  }, [filteredTickets, safePage, pageSize]);

  return createPortal(
    <AnimatePresence>
      {drilldown && (
        <motion.div
          variants={modalBackdrop}
          initial="initial"
          animate="animate"
          exit="exit"
          onClick={onClose}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1050,
            background: "rgba(2, 6, 23, 0.72)",
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
            display: "grid",
            placeItems: "center",
            padding: 18,
          }}
        >
          <motion.div
            variants={modalPanel}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            className="glass-panel"
            style={{
              position: "relative",
              width: "min(1160px, 100%)",
              maxHeight: "calc(100vh - 36px)",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              borderRadius: 20,
              color: "var(--text-primary)",
              border: "1px solid var(--border-glow)",
              boxShadow: "0 28px 70px -15px rgba(2, 6, 23, 0.8), 0 0 42px -10px rgba(255, 138, 76, 0.3)",
            }}
          >
            {/* Glossy Top Luminous Accent */}
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: 3,
                background: "linear-gradient(90deg, #ff8a4c, #8b7cff, #10b981, #ff8a4c)",
              }}
            />

            {/* Header */}
            <div
              style={{
                padding: "18px 22px",
                borderBottom: "1px solid var(--border-subtle)",
                background: "linear-gradient(180deg, rgba(255, 138, 76, 0.08), transparent)",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 14,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 12,
                    background: "var(--brand-grad)",
                    display: "grid",
                    placeItems: "center",
                    fontWeight: 800,
                    fontSize: "1rem",
                    color: "#fff",
                    boxShadow: "0 8px 20px -6px rgba(255, 106, 61, 0.6)",
                    flexShrink: 0,
                  }}
                >
                  {String(drilldown.assignee || "U").slice(0, 1).toUpperCase()}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span className="aw-mono" style={{ fontSize: "1.05rem", fontWeight: 700 }}>
                      {drilldown.assignee}
                    </span>
                    <span className="aw-badge aw-badge-cyan">
                      <Sparkles size={11} />
                      {drilldown.month === "all" ? "All Months" : formatMonthLabel(drilldown.month)}
                    </span>
                    <span className="aw-badge aw-badge-indigo aw-mono">
                      {filteredTickets.length.toLocaleString()} Tickets
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
                    {categoryCounts.debugger > 0 && (
                      <span className="aw-badge aw-badge-indigo">Debugger: {categoryCounts.debugger}</span>
                    )}
                    {categoryCounts.developer > 0 && (
                      <span className="aw-badge aw-badge-cyan">Developer: {categoryCounts.developer}</span>
                    )}
                    {categoryCounts.support > 0 && (
                      <span className="aw-badge aw-badge-violet">Support: {categoryCounts.support}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Toolbar */}
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                <div style={{ position: "relative", width: 210 }}>
                  <Search
                    size={14}
                    style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }}
                  />
                  <input
                    className="aw-input"
                    style={{ paddingLeft: 30, paddingTop: 7, paddingBottom: 7, fontSize: "0.79rem" }}
                    placeholder="Filter tickets..."
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                  />
                </div>

                <div style={{ position: "relative" }}>
                  <button
                    type="button"
                    className="aw-btn aw-btn-secondary"
                    style={{ padding: "7px 11px", fontSize: "0.78rem" }}
                    onClick={() => setShowCols((s) => !s)}
                  >
                    <Columns size={14} />
                    Columns
                  </button>
                  {showCols && (
                    <div
                      className="glass-panel"
                      style={{
                        position: "absolute",
                        right: 0,
                        top: "calc(100% + 8px)",
                        width: 240,
                        padding: 12,
                        zIndex: 40,
                        display: "grid",
                        gap: 6,
                      }}
                    >
                      <div style={{ fontSize: "0.76rem", fontWeight: 700, color: "var(--text-secondary)", marginBottom: 4 }}>
                        Visible Columns
                      </div>
                      {VISIBLE_COLUMN_KEYS.map((col) => (
                        <label key={col} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.78rem", cursor: "pointer" }}>
                          <input
                            type="checkbox"
                            checked={visibleCols.includes(col)}
                            onChange={() =>
                              setVisibleCols((prev) =>
                                prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]
                              )
                            }
                          />
                          {COLUMN_LABELS[col] || col}
                        </label>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  className="aw-btn aw-btn-secondary"
                  style={{ padding: "7px 11px", fontSize: "0.78rem" }}
                  onClick={() => onExportCsv(filteredTickets)}
                >
                  <Download size={14} />
                  CSV
                </button>
                <button
                  type="button"
                  className="aw-btn aw-btn-secondary"
                  style={{ padding: "7px 11px", fontSize: "0.78rem" }}
                  onClick={() => onExportTxt(filteredTickets)}
                >
                  <FileText size={14} />
                  TXT
                </button>

                <button
                  type="button"
                  className="aw-btn aw-btn-ghost"
                  onClick={onClose}
                  style={{ padding: 7 }}
                  aria-label="Close drilldown modal"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Table Body */}
            <ScrollArea style={{ padding: "14px 22px" }}>
              <div className="aw-table-wrap">
                <table className="aw-table">
                  <thead>
                    <tr>
                      <th>Association</th>
                      {visibleCols.map((col) => (
                        <th key={col}>
                          <button
                            type="button"
                            onClick={() =>
                              setSort((prev) =>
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
                            <ArrowDownUp size={11} style={{ opacity: sort.key === col ? 1 : 0.35 }} />
                          </button>
                        </th>
                      ))}
                      <th className="aw-sticky-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageTickets.length === 0 ? (
                      <tr>
                        <td colSpan={visibleCols.length + 2} style={{ textAlign: "center", padding: 32, color: "var(--text-muted)" }}>
                          No tickets match the current filter.
                        </td>
                      </tr>
                    ) : (
                      pageTickets.map((ticket, i) => (
                        <motion.tr
                          key={`${ticket.ticket_id}-${i}`}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.16, delay: Math.min(0.2, i * 0.012) }}
                          onClick={() => onSelectTicket(ticket)}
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
                          {visibleCols.map((col) => {
                            const val = displayValue(ticket, col);
                            if (col === "ticket_url" && val && val.startsWith("http")) {
                              return (
                                <td key={col} onClick={(e) => e.stopPropagation()}>
                                  <a
                                    href={val}
                                    target="_blank"
                                    rel="noreferrer"
                                    style={{ color: "var(--accent-cyan)", textDecoration: "none", fontSize: "0.78rem" }}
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
                                style={{ maxWidth: 230, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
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
                        </motion.tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </ScrollArea>

            {/* Footer Pagination */}
            <div
              style={{
                padding: "12px 22px",
                borderTop: "1px solid var(--border-subtle)",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                background: "var(--bg-surface-soft)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.79rem", color: "var(--text-secondary)" }}>
                <span>Rows per page:</span>
                <select
                  className="aw-select"
                  style={{ width: 78, padding: "4px 8px" }}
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
                  Page {safePage} of {totalPages} • Click any row for full match explanation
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
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
