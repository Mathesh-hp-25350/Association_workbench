import React, { useEffect, useState } from "react";
import { Check, ChevronDown, Pencil, Plus, Save, Trash2, Users, X } from "lucide-react";
import { normalizeName } from "@shared/associationEngine";
import GlassCard from "../common/GlassCard";
import { useUnsavedChanges } from "../../context/UnsavedContext";
import PersonTag from "./PersonTag";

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
  const [openId, setOpenId] = useState(null);
  const [editForm, setEditForm] = useState({ label: "", assignee: "", developers: "", section: "Patch" });
  const [form, setForm] = useState({ label: "", assignee: "", developers: "", section: "Patch" });

  useEffect(() => {
    setDraft((groups || []).map((g) => ({ ...g })));
    setEditingId(null);
  }, [groups]);

  const dirty = JSON.stringify(draft) !== JSON.stringify(groups || []);
  useUnsavedChanges("VMDR Developer Grouping", dirty);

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
        <div style={{ display: "grid", gap: 6, justifyItems: "end" }}>
          {dirty && <span className="aw-unsaved-note">Unsaved changes</span>}
          <button type="button" className={`aw-btn aw-btn-primary${dirty ? " aw-btn-attention" : ""}`} onClick={() => onSave(draft)} disabled={saving || !dirty}>
          <Save size={15} />
          {saving ? "Saving..." : "Save Groups"}
        </button>
        </div>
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
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 340px), 1fr))", alignItems: "start", gap: 12 }}>
              {sectionGroups.map((group) => {
                const editing = editingId === group.id;
                return (
                  <div key={group.id} className="aw-group-card" data-section={group.section}>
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
                        <div className="aw-acc-head">
                          <button type="button" className="aw-acc-toggle" aria-expanded={openId === group.id} onClick={() => setOpenId(openId === group.id ? null : group.id)}>
                            <PersonTag name={group.assignee} avatarOnly />
                            <span className="aw-group-title">
                              <span className="aw-group-label">{group.label}</span>
                              <span className="aw-mono aw-group-meta">{group.assignee}</span>
                            </span>
                            <span className="aw-acc-count">{group.developers.length}</span>
                            <ChevronDown size={16} className="aw-acc-chev" />
                          </button>
                          <div className="aw-group-actions">
                            <button type="button" className="aw-btn aw-btn-ghost" title="Edit group" onClick={() => startEdit(group)}><Pencil size={13} /></button>
                            <button type="button" className="aw-btn aw-btn-ghost" title="Delete group" style={{ color: "var(--accent-rose)" }} onClick={() => removeGroup(group.id)}><Trash2 size={13} /></button>
                          </div>
                        </div>
                        {openId === group.id && (
                          <div className="aw-group-devs">
                            {group.developers.map((name) => (
                              <PersonTag key={name} name={name} onRemove={() => removeDeveloper(group.id, name)} />
                            ))}
                          </div>
                        )}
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
