import React from "react";
import TicketLoader from "./TicketLoader";

export function SkeletonBox({ width = "100%", height = 20, style = {} }) {
  return <div className="skeleton-shimmer" style={{ width, height, ...style }} />;
}

export function DashboardSkeleton() {
  return (
    <div style={{ display: "grid", gap: 20 }}>
      <TicketLoader title="Opening the ticket desk" />
      <div className="kpi-grid" style={{ opacity: 0.7 }}>
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="glass-card" style={{ padding: 20, display: "grid", gap: 12 }}>
            <SkeletonBox width="45%" height={12} />
            <SkeletonBox width="60%" height={28} />
            <SkeletonBox width="75%" height={10} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 6 }) {
  return (
    <div className="glass-card" style={{ padding: 18, display: "grid", gap: 12 }}>
      <TicketLoader title="Sorting the ticket pile" compact />
      {Array.from({ length: Math.min(rows, 5) }).map((_, i) => (
        <div key={i} className="tl-ghost" style={{ opacity: 1 - i * 0.14 }} />
      ))}
    </div>
  );
}
