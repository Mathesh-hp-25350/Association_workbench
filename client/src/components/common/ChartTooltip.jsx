import React from "react";

export default function ChartTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;

  return (
    <div
      style={{
        background: "var(--tooltip-bg)",
        backdropFilter: "blur(14px)",
        border: "1px solid var(--border-glow)",
        borderRadius: 12,
        padding: "10px 13px",
        boxShadow: "var(--shadow-card)",
        fontSize: "0.78rem",
        color: "var(--text-primary)",
      }}
    >
      {label !== undefined && label !== "" && (
        <div style={{ fontWeight: 700, marginBottom: 6, color: "var(--text-secondary)" }}>{label}</div>
      )}
      <div style={{ display: "grid", gap: 4 }}>
        {payload.map((entry, idx) => (
          <div key={idx} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14 }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--text-secondary)" }}>
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 999,
                  background: entry.color || entry.fill || "#38bdf8",
                }}
              />
              {entry.name}
            </span>
            <span className="aw-mono" style={{ fontWeight: 700, color: "var(--text-primary)" }}>
              {typeof entry.value === "number" ? entry.value.toLocaleString() : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
