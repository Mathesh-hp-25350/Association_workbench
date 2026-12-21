import React, { useEffect, useState } from "react";
import { Check, Pencil, Plus, Save, Trash2, Users, X } from "lucide-react";
import { normalizeName } from "@shared/associationEngine";
import GlassCard from "../common/GlassCard";

const SECTIONS = ["Patch", "Vulnerability"];

const parseNames = (raw) =>
  [...new Set(String(raw || "").split(/[;,\n]+/).map(normalizeName).filter(Boolean))];

/**
 * Developer grouping for the VMDR team (Patch / Vulnerability). Each group maps a list of developers to the
 * assignee who owns their tickets. These apply to tickets created from November 2026 onward.
 */
export default function VmdrGroupsCard({ groups, saving, onSave }) {
  const [draft, setDraft] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ label: "", assignee: "", developers: "", section: "Patch" });
  const [form, setForm] = useState({ label: "", assignee: "", developers: "", section: "Patch" });

  useEffect(() => {
    setDraft((groups || []).map((g) => ({ ...g })));
    setEditingId(null);
  }, [groups]);

  const dirty = JSON.stringify(draft) !== JSON.stringify(groups || []);

  const addGroup = () => {
    const assignee = normalizeName(form.assignee);
    const developers = parseNames(form.developers);
    if (!assignee || !developers.length) return;
    setDraft((prev) => [
      ...prev,
      {
        id: `group-${Date.now()}`,
        assignee,
        section: form.section,
        label: form.label.trim() || assignee,
        developers,
      },
    ]);
    setForm({ label: "", assignee: "", developers: "", section: form.section });
  };

  const startEdit = (group) => {
    setEditingId(group.id);
    setEditForm({
      label: group.label,
      assignee: group.assignee,
      developers: group.developers.join(", "),
      section: group.section,
    });
  };

  const saveEdit = () => {
    const assignee = normalizeName(editForm.assignee);
    const developers = parseNames(editForm.developers);
    if (!assignee || !developers.length) return;
    setDraft((prev) =>
      prev.map((g) =>
        g.id === editingId
          ? { ...g, assignee, developers, section: editForm.section, label: editForm.label.trim() || assignee }
          : g
      )
    );
    setEditingId(null);
  };

  const removeDeveloper = (id, name) =>
    setDraft((prev) =>
      prev
        .map((g) => (g.id === id ? { ...g, developers: g.developers.filter((d) => d !== name) } : g))
        .filter((g) => g.developers.length)
    );

  const removeGroup = (id) => setDraft((prev) => prev.filter((g) => g.id !== id));

  return (
    <GlassCard style={{ padding: 20, display: "grid", gap: 16 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: "1rem", display: "flex", alignItems: "center", gap: 8 }}>
            <Users size={17} color="#10b981" /> VMDR Developer Grouping
          </h3>
          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", maxWidth: 640, lineHeight: 1.5 }}>
            Patch and Vulnerability teams: map developers to the assignee who owns their tickets. Applies to
            tickets created from November 2026 onward; earlier months keep their fixed historical groups.
          </div>
        </div>
        <button type="button" className="aw-btn aw-btn-primary" onClick={() => onSave(draft)} disabled={saving || !dirty}>
          <Save size={15} />
          {saving ? "Saving..." : "Save Groups"}
        </button>
      </div>

      {SECTIONS.map((section) => {
        const sectionGroups = draft.filter((g) => g.section === section);
        return (
          <div key={section} style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span className={`aw-badge ${section === "Patch" ? "aw-badge-indigo" : "aw-badge-emerald"}`}>{section}</span>
              <span style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>
                {sectionGroups.length} group{sectionGroups.length === 1 ? "" : "s"}
              </span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 12 }}>
              {sectionGroups.map((group) => {
                const editing = editingId === group.id;
                return (
                  <div
                    key={group.id}
                    style={{
                      padding: 12,
                      borderRadius: 12,
                      background: "var(--bg-surface-deep)",
                      border: "1px solid var(--border-subtle)",
                      display: "grid",
                      gap: 8,
                      alignContent: "start",
                    }}
                  >
                    {editing ? (
                      <>
                        <input className="aw-input" placeholder="Group label" value={editForm.label} onChange={(e) => setEditForm((p) => ({ ...p, label: e.target.value }))} />
                        <input className="aw-input" placeholder="Assignee (e.g. giri.r)" value={editForm.assignee} onChange={(e) => setEditForm((p) => ({ ...p, assignee: e.target.value }))} />
                        <textarea
                          className="aw-input"
                          rows={3}
                          placeholder="dev1, dev2, dev3"
                          value={editForm.developers}
                          onChange={(e) => setEditForm((p) => ({ ...p, developers: e.target.value }))}
                        />
                        <select className="aw-select" value={editForm.section} onChange={(e) => setEditForm((p) => ({ ...p, section: e.target.value }))}>
                          {SECTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button type="button" className="aw-btn aw-btn-primary" onClick={saveEdit}><Check size={14} /> Apply</button>
                          <button type="button" className="aw-btn aw-btn-secondary" onClick={() => setEditingId(null)}><X size={14} /> Cancel</button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                          <div>
                            <div style={{ fontSize: "0.84rem", fontWeight: 700 }}>{group.label}</div>
                            <div className="aw-mono" style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                              assignee: {group.assignee}
                            </div>
                          </div>
                          <div style={{ display: "flex", gap: 4 }}>
                            <button type="button" className="aw-btn aw-btn-ghost" title="Edit group" onClick={() => startEdit(group)}><Pencil size={13} /></button>
                            <button type="button" className="aw-btn aw-btn-ghost" title="Delete group" style={{ color: "var(--accent-rose)" }} onClick={() => removeGroup(group.id)}><Trash2 size={13} /></button>
                          </div>
                        </div>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 5, maxHeight: 150, overflowY: "auto" }}>
                          {group.developers.map((name) => (
                            <span key={name} className="aw-badge aw-badge-cyan aw-mono" style={{ gap: 5 }}>
                              {name}
                              <button
                                type="button"
                                title="Remove developer"
                                onClick={() => removeDeveloper(group.id, name)}
                                style={{ background: "transparent", border: "none", color: "var(--accent-rose)", cursor: "pointer", padding: 0, display: "grid" }}
                              >
                                <Trash2 size={10} />
                              </button>
                            </span>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
              {sectionGroups.length === 0 && (
                <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>No {section} groups.</div>
              )}
            </div>
          </div>
        );
      })}

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
          alignItems: "center",
          paddingTop: 12,
          borderTop: "1px solid var(--border-subtle)",
        }}
      >
        <span style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)" }}>Add group:</span>
        <select className="aw-select" style={{ width: 140 }} value={form.section} onChange={(e) => setForm((p) => ({ ...p, section: e.target.value }))}>
          {SECTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <input className="aw-input" style={{ flex: "1 1 150px", maxWidth: 200 }} placeholder="Label (e.g. Giri - Server)" value={form.label} onChange={(e) => setForm((p) => ({ ...p, label: e.target.value }))} />
        <input className="aw-input" style={{ flex: "1 1 150px", maxWidth: 200 }} placeholder="Assignee" value={form.assignee} onChange={(e) => setForm((p) => ({ ...p, assignee: e.target.value }))} />
        <input
          className="aw-input"
          style={{ flex: "2 1 240px" }}
          placeholder="dev1, dev2, dev3"
          value={form.developers}
          onChange={(e) => setForm((p) => ({ ...p, developers: e.target.value }))}
          onKeyDown={(e) => e.key === "Enter" && addGroup()}
        />
        <button type="button" className="aw-btn aw-btn-secondary" onClick={addGroup}>
          <Plus size={14} /> Add
        </button>
      </div>
    </GlassCard>
  );
}
