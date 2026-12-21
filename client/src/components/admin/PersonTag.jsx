import React from "react";
import { X } from "lucide-react";

/** Deterministic hue (0-359) from a name so each person keeps the same colour. */
const hueOf = (name) => {
  let h = 0;
  for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
};

const initialsOf = (name) => {
  const parts = String(name).split(/[._\s-]+/).filter(Boolean);
  return ((parts[0]?.[0] || "?") + (parts[1]?.[0] || "")).toUpperCase();
};

/** Name-tag style chip: coloured initials disc, name, and a remove button revealed on hover/focus. */
export default function PersonTag({ name, onRemove, avatarOnly }) {
  if (avatarOnly) {
    return (
      <span className="aw-person-av aw-person-av-lg" style={{ ["--h"]: hueOf(name) }} title={name}>
        {initialsOf(name)}
      </span>
    );
  }
  return (
    <span className="aw-person" style={{ ["--h"]: hueOf(name) }}>
      <span className="aw-person-av">{initialsOf(name)}</span>
      <span className="aw-person-name aw-mono">{name}</span>
      {onRemove && (
        <button type="button" className="aw-person-x" title={`Remove ${name}`} aria-label={`Remove ${name}`} onClick={onRemove}>
          <X size={11} />
        </button>
      )}
    </span>
  );
}
