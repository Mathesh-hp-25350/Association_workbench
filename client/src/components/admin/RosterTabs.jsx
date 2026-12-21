import React, { useEffect, useMemo, useState } from "react";
import { Plus, Search, X } from "lucide-react";

const hueOf = (name) => {
  let h = 0;
  for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
};
const initialsOf = (name) => {
  const p = String(name).split(/[._\s-]+/).filter(Boolean);
  return ((p[0]?.[0] || "?") + (p[1]?.[0] || "")).toUpperCase();
};

/** One tabbed directory for every roster: pick a list, search it, add or remove people. */
export default function RosterTabs({ sections, config, values, setValue, onAdd, onRemove }) {
  const [active, setActive] = useState(sections[0]?.field);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!sections.some((s) => s.field === active)) setActive(sections[0]?.field);
  }, [sections, active]);

  const section = sections.find((s) => s.field === active) || sections[0];
  const names = useMemo(() => (section ? config[section.field] || [] : []), [section, config]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? names.filter((n) => n.toLowerCase().includes(q)) : names;
  }, [names, query]);

  if (!section) return null;

  return (
    <div className="aw-dir" data-space={section.space}>
      <div className="aw-dir-tabs" role="tablist">
        {sections.map((s) => (
          <button
            key={s.field}
            type="button"
            role="tab"
            aria-selected={s.field === section.field}
            className={`aw-dir-tab ${s.field === section.field ? "is-active" : ""}`}
            data-space={s.space}
            onClick={() => { setActive(s.field); setQuery(""); }}
          >
            <span className="aw-dir-dot" />
            <span>{s.space.toUpperCase()} · {s.role}</span>
            <b>{(config[s.field] || []).length}</b>
          </button>
        ))}
      </div>

      <div className="aw-dir-tools">
        <label className="aw-dir-search">
          <Search size={14} />
          <input placeholder={`Search ${names.length} ${section.role.toLowerCase()}...`} value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="aw-dir-add">
          <input
            className="aw-input"
            placeholder="Add username..."
            value={values[section.inputKey] || ""}
            onChange={(e) => setValue(section.inputKey, e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && onAdd(section.field, section.inputKey)}
          />
          <button type="button" className="aw-btn aw-btn-secondary" onClick={() => onAdd(section.field, section.inputKey)}>
            <Plus size={14} /> Add
          </button>
        </div>
      </div>

      <div className="aw-dir-grid">
        {shown.map((name) => (
          <div key={name} className="aw-dir-item" style={{ ["--h"]: hueOf(name) }}>
            <span className="aw-dir-av">{initialsOf(name)}</span>
            <span className="aw-dir-name aw-mono" title={name}>{name}</span>
            <button type="button" className="aw-dir-x" aria-label={`Remove ${name}`} title="Remove" onClick={() => onRemove(section.field, name)}>
              <X size={13} />
            </button>
          </div>
        ))}
        {shown.length === 0 && <div className="aw-roster-empty">{names.length ? "No match." : `No ${section.role.toLowerCase()} added yet.`}</div>}
      </div>
    </div>
  );
}
