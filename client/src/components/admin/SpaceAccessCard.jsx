import React, { useEffect, useState } from "react";
import { Cpu, Laptop, Layers, Plus, Save, Trash2, Users } from "lucide-react";
import GlassCard from "../common/GlassCard";
import { useUnsavedChanges } from "../../context/UnsavedContext";

const SPACES = [
  { key: "vmdr", title: "VMDR Space", icon: Cpu, accent: "#8b7cff" },
  { key: "native", title: "Native Space", icon: Layers, accent: "#ff8a4c" },
  { key: "endpoint", title: "Endpoint Security Space", icon: Laptop, accent: "#14b8a6" },
];

const clean = (value) => String(value || "").trim().toLowerCase();

/**
 * Admin-managed buckets: people listed under VMDR see the VMDR space, under Native the Native space,
 * under both they get both (switchable). Entries are Zoho emails or email user-names (e.g. "mathesh.hp").
 */
export default function SpaceAccessCard({
  teamAccess,
  accessConfigured,
  saving,
  onSave,
  visibleSpaces = ["vmdr", "native", "endpoint"],
  title = "Space Access",
  saveLabel = "Save Access",
  description = null,
  adminList = false,
}) {
  const [draft, setDraft] = useState({ vmdr: [], native: [], endpoint: [] });
  const [inputs, setInputs] = useState({ vmdr: "", native: "", endpoint: "" });

  useEffect(() => {
    setDraft({ vmdr: teamAccess?.vmdr || [], native: teamAccess?.native || [], endpoint: teamAccess?.endpoint || [] });
  }, [teamAccess]);

  const add = (space) => {
    // Allow pasting several names at once (comma / semicolon / whitespace separated)
    const names = inputs[space].split(/[,;\s]+/).map(clean).filter(Boolean);
    if (!names.length) return;
    setDraft((prev) => ({ ...prev, [space]: [...new Set([...prev[space], ...names])] }));
    setInputs((prev) => ({ ...prev, [space]: "" }));
  };

  const remove = (space, name) =>
    setDraft((prev) => ({ ...prev, [space]: prev[space].filter((n) => n !== name) }));

  const dirty =
    JSON.stringify(draft) !==
    JSON.stringify({ vmdr: teamAccess?.vmdr || [], native: teamAccess?.native || [], endpoint: teamAccess?.endpoint || [] });

  useUnsavedChanges(title, dirty);

  const bothSpaces = draft.vmdr.filter((n) => draft.native.includes(n));

  return (
    <GlassCard style={{ padding: 20, display: "grid", gap: 16 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: "1rem", display: "flex", alignItems: "center", gap: 8 }}>
            <Users size={17} color="#ff8a4c" /> {title}
          </h3>
          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", maxWidth: 640, lineHeight: 1.5 }}>
            {description || (
              <>
                Add people to the VMDR and/or Native bucket. A user sees only the space tab(s) they are listed in;
                someone in both gets both spaces and can switch between them. Use the Zoho email or its user-name
                (e.g. <span className="aw-mono">mathesh.hp</span>). Administrators always see both.
              </>
            )}
          </div>
        </div>
        <div style={{ display: "grid", gap: 6, justifyItems: "end" }}>
        {dirty && <span className="aw-unsaved-note">Unsaved changes</span>}
        <button type="button" className={`aw-btn aw-btn-primary${dirty ? " aw-btn-attention" : ""}`} onClick={() => onSave(draft)} disabled={saving || !dirty}>
          <Save size={15} />
          {saving ? "Saving..." : saveLabel}
        </button>
        </div>
      </div>

      {!adminList && !accessConfigured && !dirty && (
        <div
          style={{
            padding: "10px 14px",
            borderRadius: 10,
            fontSize: "0.8rem",
            background: "rgba(245, 158, 11, 0.1)",
            border: "1px solid rgba(245, 158, 11, 0.3)",
            color: "var(--text-secondary)",
          }}
        >
          No one has been added yet, so every signed-in user currently sees both spaces. Once you save at least one name,
          only the listed people (and admins) get access.
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 14 }}>
        {SPACES.filter((s) => visibleSpaces.includes(s.key)).map(({ key, title, icon: Icon, accent }) => (
          <div
            key={key}
            style={{
              padding: 14,
              borderRadius: 12,
              background: "var(--bg-surface-deep)",
              border: "1px solid var(--border-subtle)",
              display: "grid",
              gap: 10,
              alignContent: "start",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ fontSize: "0.86rem", fontWeight: 700, display: "flex", alignItems: "center", gap: 7 }}>
                <Icon size={15} color={accent} /> {title}{adminList ? " Admins" : ""}
              </div>
              <span className="aw-badge aw-badge-slate aw-mono">{draft[key].length}</span>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <input
                className="aw-input"
                placeholder="Add person (user-name or email)..."
                value={inputs[key]}
                onChange={(e) => setInputs((p) => ({ ...p, [key]: e.target.value }))}
                onKeyDown={(e) => e.key === "Enter" && add(key)}
              />
              <button type="button" className="aw-btn aw-btn-secondary" onClick={() => add(key)}>
                <Plus size={14} />
              </button>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, maxHeight: 200, overflowY: "auto" }}>
              {draft[key].length === 0 && (
                <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>Nobody added.</span>
              )}
              {draft[key].map((name) => (
                <span key={name} className="aw-badge aw-badge-cyan aw-mono" style={{ gap: 6 }}>
                  {name}
                  <button
                    type="button"
                    onClick={() => remove(key, name)}
                    title="Remove"
                    style={{ background: "transparent", border: "none", color: "var(--accent-rose)", cursor: "pointer", padding: 0, display: "grid" }}
                  >
                    <Trash2 size={11} />
                  </button>
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      {!adminList && bothSpaces.length > 0 && (
        <div style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>
          Both spaces (switchable): <span className="aw-mono">{bothSpaces.join(", ")}</span>
        </div>
      )}
    </GlassCard>
  );
}
