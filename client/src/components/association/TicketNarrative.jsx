import React from "react";
import { FileText, Sparkles, UserRound, Wrench, Lightbulb } from "lucide-react";

const SECTIONS = [
  { key: "problem_description", label: "Problem description", icon: FileText },
  { key: "ai_summary", label: "AI summary", icon: Sparkles, accent: true },
  { key: "customer_description", label: "Customer description", icon: UserRound },
  { key: "developer_description", label: "Developer description", icon: Wrench },
  { key: "one_line_summary", label: "One-line summary", icon: FileText },
  { key: "ai_suggested_issue", label: "AI suggested issue / feature", icon: Lightbulb, accent: true },
];

/** All free-text details of a ticket (problem, AI summary, customer / developer notes), only those that exist. */
export default function TicketNarrative({ ticket, compact = false }) {
  const parts = SECTIONS.filter((s) => String(ticket[s.key] || "").trim());
  if (!parts.length) {
    return <div style={{ color: "var(--text-muted)", fontSize: "0.82rem" }}>No description fields were synced for this ticket.</div>;
  }
  // identical text in two fields (e.g. one-line equals problem) is shown once
  const seen = new Set();
  const unique = parts.filter((s) => {
    const text = String(ticket[s.key]).trim();
    if (seen.has(text)) return false;
    seen.add(text);
    return true;
  });
  return (
    <div style={{ display: "grid", gap: compact ? 8 : 10, gridTemplateColumns: compact ? "repeat(auto-fit, minmax(300px, 1fr))" : "1fr" }}>
      {unique.map(({ key, label, icon: Icon, accent }) => (
        <div
          key={key}
          style={{
            padding: "10px 12px",
            borderRadius: 12,
            background: accent ? "rgba(255, 138, 76, 0.08)" : "var(--bg-surface-soft)",
            border: `1px ${accent ? "solid" : "dashed"} ${accent ? "rgba(255, 138, 76, 0.3)" : "var(--border-subtle)"}`,
          }}
        >
          <div
            className="aw-mono"
            style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.66rem", letterSpacing: "0.08em", textTransform: "uppercase", color: accent ? "var(--accent-cyan)" : "var(--text-muted)", marginBottom: 4 }}
          >
            <Icon size={12} /> {label}
          </div>
          <div style={{ whiteSpace: "pre-wrap", fontSize: "0.83rem", lineHeight: 1.6, color: "var(--text-primary)" }}>
            {String(ticket[key]).trim()}
          </div>
        </div>
      ))}
    </div>
  );
}
