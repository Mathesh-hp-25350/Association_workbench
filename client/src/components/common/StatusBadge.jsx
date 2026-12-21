import React from "react";

const TONE_CLASSES = {
  associated: "aw-badge aw-badge-emerald",
  completed: "aw-badge aw-badge-emerald",
  validated_stored: "aw-badge aw-badge-emerald",
  healthy: "aw-badge aw-badge-emerald",
  pending: "aw-badge aw-badge-amber",
  unassociated: "aw-badge aw-badge-amber",
  debugger: "aw-badge aw-badge-indigo",
  developer: "aw-badge aw-badge-cyan",
  support: "aw-badge aw-badge-violet",
  admin: "aw-badge aw-badge-rose",
  failed: "aw-badge aw-badge-rose",
  user: "aw-badge aw-badge-slate",
};

export default function StatusBadge({ status, label, icon: Icon }) {
  const key = String(status || "").toLowerCase();
  const cls = TONE_CLASSES[key] || "aw-badge aw-badge-slate";
  return (
    <span className={cls}>
      {Icon && <Icon size={12} />}
      {label || status}
    </span>
  );
}
