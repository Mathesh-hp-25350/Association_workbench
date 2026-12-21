import React from "react";

export function SkeletonBox({ width = "100%", height = 20, style = {} }) {
  return <div className="skeleton-shimmer" style={{ width, height, ...style }} />;
}

export function DashboardSkeleton() {
  return (
    <div style={{ display: "grid", gap: 20 }}>
      <div className="kpi-grid">
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={i} className="glass-card" style={{ padding: 20, display: "grid", gap: 12 }}>
            <SkeletonBox width="45%" height={14} />
            <SkeletonBox width="60%" height={30} />
            <SkeletonBox width="75%" height={12} />
          </div>
        ))}
      </div>
      <div className="charts-grid-2">
        <div className="glass-card" style={{ padding: 22, height: 320 }}>
          <SkeletonBox width="40%" height={18} style={{ marginBottom: 18 }} />
          <SkeletonBox width="100%" height={240} />
        </div>
        <div className="glass-card" style={{ padding: 22, height: 320 }}>
          <SkeletonBox width="40%" height={18} style={{ marginBottom: 18 }} />
          <SkeletonBox width="100%" height={240} />
        </div>
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 6 }) {
  return (
    <div className="glass-card" style={{ padding: 18, display: "grid", gap: 12 }}>
      <SkeletonBox width="100%" height={36} />
      {Array.from({ length: rows }).map((_, i) => (
        <SkeletonBox key={i} width="100%" height={42} />
      ))}
    </div>
  );
}
