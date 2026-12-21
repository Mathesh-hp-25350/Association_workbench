import React, { useEffect, useState } from "react";
import { Clock, Plus, Save, Timer, Trash2 } from "lucide-react";
import GlassCard from "../common/GlassCard";

const MIN_MINUTES = 15;
const TEAMS = [
  { key: "vmdr", label: "VMDR" },
  { key: "native", label: "Native" },
  { key: "endpoint", label: "Endpoint Security" },
];

function toUnits(minutes) {
  if (minutes % 1440 === 0) return { value: minutes / 1440, unit: "days" };
  if (minutes % 60 === 0) return { value: minutes / 60, unit: "hours" };
  return { value: minutes, unit: "minutes" };
}
const PER_UNIT = { minutes: 1, hours: 60, days: 1440 };

/**
 * Admin schedule for automatic Creator sync: every N minutes/hours/days, or at fixed times of day.
 * Turning it on stores this admin's Zoho login (encrypted) so the server can sync while nobody is signed in.
 */
export default function AutoSyncCard({ autoSync, saving, onSave }) {
  const [enabled, setEnabled] = useState(false);
  const [mode, setMode] = useState("interval");
  const [value, setValue] = useState(1);
  const [unit, setUnit] = useState("hours");
  const [times, setTimes] = useState(["09:00"]);
  const [newTime, setNewTime] = useState("09:00");
  const [teams, setTeams] = useState(["vmdr", "native", "endpoint"]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!autoSync) return;
    setEnabled(Boolean(autoSync.enabled));
    setMode(autoSync.mode || "interval");
    const u = toUnits(autoSync.intervalMinutes || 60);
    setValue(u.value);
    setUnit(u.unit);
    setTimes(autoSync.times?.length ? autoSync.times : ["09:00"]);
    setTeams(autoSync.teams?.length ? autoSync.teams : ["vmdr", "native", "endpoint"]);
  }, [autoSync]);

  const minutes = Math.round(Number(value) * PER_UNIT[unit]);

  const validate = () => {
    if (!enabled) return "";
    if (!teams.length) return "Pick at least one team.";
    if (mode === "interval") {
      if (!Number.isFinite(minutes) || minutes < MIN_MINUTES) return `The interval must be at least ${MIN_MINUTES} minutes.`;
      if (minutes > 7 * 1440) return "The interval can be at most 7 days.";
    } else if (!times.length) {
      return "Add at least one daily time.";
    }
    return "";
  };

  const handleSave = () => {
    const problem = validate();
    setError(problem);
    if (problem) return;
    onSave({ enabled, mode, intervalMinutes: mode === "interval" ? minutes : undefined, times, teams });
  };

  const addTime = () => {
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(newTime) && !times.includes(newTime)) setTimes([...times, newTime].sort());
  };

  const toggleTeam = (key) => setTeams((p) => (p.includes(key) ? p.filter((t) => t !== key) : [...p, key]));

  const fmt = (iso) => (iso ? new Date(iso).toLocaleString() : "-");

  return (
    <GlassCard style={{ padding: 20, display: "grid", gap: 14 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: "1rem", display: "flex", alignItems: "center", gap: 8 }}>
            <Timer size={17} color="#10b981" /> Automatic Sync (Zoho Creator)
          </h3>
          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", maxWidth: 680, lineHeight: 1.5 }}>
            Pulls the reports on a schedule, the same as clicking <strong>Sync now</strong>. It runs with your Zoho login, saved
            encrypted when you press Save, so it keeps working while nobody is signed in. Turn it off to stop and delete the saved login.
          </div>
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600, fontSize: "0.86rem" }}>
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          {enabled ? "Auto sync ON" : "Auto sync OFF"}
        </label>
      </div>

      <div style={{ display: "grid", gap: 12, opacity: enabled ? 1 : 0.55 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center" }}>
          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.84rem" }}>
            <input type="radio" name="autosync-mode" checked={mode === "interval"} onChange={() => setMode("interval")} disabled={!enabled} />
            Every
          </label>
          <input
            type="number"
            min={1}
            className="aw-input"
            style={{ width: 90 }}
            value={value}
            disabled={!enabled || mode !== "interval"}
            onChange={(e) => setValue(e.target.value)}
          />
          <select className="aw-select" style={{ width: 120 }} value={unit} disabled={!enabled || mode !== "interval"} onChange={(e) => setUnit(e.target.value)}>
            <option value="minutes">minutes</option>
            <option value="hours">hours</option>
            <option value="days">days</option>
          </select>
          <span style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>(minimum {MIN_MINUTES} minutes)</span>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.84rem" }}>
            <input type="radio" name="autosync-mode" checked={mode === "times"} onChange={() => setMode("times")} disabled={!enabled} />
            Every day at
          </label>
          {times.map((t) => (
            <span key={t} className="aw-badge aw-badge-cyan aw-mono" style={{ gap: 6 }}>
              {t}
              <button
                type="button"
                disabled={!enabled || mode !== "times"}
                onClick={() => setTimes(times.filter((x) => x !== t))}
                style={{ background: "transparent", border: "none", color: "var(--accent-rose)", cursor: "pointer", padding: 0, display: "grid" }}
              >
                <Trash2 size={11} />
              </button>
            </span>
          ))}
          <input type="time" className="aw-input" style={{ width: 130 }} value={newTime} disabled={!enabled || mode !== "times"} onChange={(e) => setNewTime(e.target.value)} />
          <button type="button" className="aw-btn aw-btn-secondary" disabled={!enabled || mode !== "times"} onClick={addTime}>
            <Plus size={14} /> Add time
          </button>
          <span style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>(server's local time)</span>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center", fontSize: "0.84rem" }}>
          <span style={{ fontWeight: 600 }}>Sync:</span>
          {TEAMS.map((t) => (
            <label key={t.key} style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <input type="checkbox" checked={teams.includes(t.key)} disabled={!enabled} onChange={() => toggleTeam(t.key)} />
              {t.label}
            </label>
          ))}
        </div>
      </div>

      {error && <div style={{ color: "var(--accent-rose)", fontSize: "0.8rem" }}>{error}</div>}

      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div style={{ fontSize: "0.78rem", color: "var(--text-secondary)", display: "grid", gap: 3 }}>
          {autoSync?.enabled ? (
            <>
              <span><Clock size={12} style={{ verticalAlign: "-2px" }} /> Next run: <strong>{fmt(autoSync.nextRunAt)}</strong> (set by {autoSync.configuredBy || "-"})</span>
              {TEAMS.filter((t) => autoSync.lastRuns?.[t.key]).map((t) => {
                const r = autoSync.lastRuns[t.key];
                return (
                  <span key={t.key} style={{ color: r.status === "success" ? "var(--accent-emerald)" : "var(--accent-rose)" }}>
                    {t.label}: {r.status === "success" ? "OK" : "Failed"} at {fmt(r.at)} - {r.message}
                  </span>
                );
              })}
            </>
          ) : (
            <span>Auto sync is off.</span>
          )}
        </div>
        <button type="button" className="aw-btn aw-btn-primary" onClick={handleSave} disabled={saving}>
          <Save size={15} />
          {saving ? "Saving..." : "Save Auto Sync"}
        </button>
      </div>
    </GlassCard>
  );
}
