import React, { useEffect, useState } from "react";
import { Clock, Plus, Save, Timer, Trash2 } from "lucide-react";
import GlassCard from "../common/GlassCard";

const MIN_MINUTES = 15;
const TEAM_LABEL = { vmdr: "VMDR", native: "Native", endpoint: "Endpoint Security" };
const PER_UNIT = { minutes: 1, hours: 60, days: 1440 };

function toUnits(minutes) {
  if (minutes % 1440 === 0) return { value: minutes / 1440, unit: "days" };
  if (minutes % 60 === 0) return { value: minutes / 60, unit: "hours" };
  return { value: minutes, unit: "minutes" };
}

const fmt = (iso) => (iso ? new Date(iso).toLocaleString() : "-");

/** One module's schedule: every N minutes/hours/days, or at fixed daily times. */
function TeamAutoSync({ team, cfg, saving, onSave }) {
  const [enabled, setEnabled] = useState(false);
  const [mode, setMode] = useState("interval");
  const [value, setValue] = useState(1);
  const [unit, setUnit] = useState("hours");
  const [times, setTimes] = useState(["09:00"]);
  const [newTime, setNewTime] = useState("09:00");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!cfg) return;
    setEnabled(Boolean(cfg.enabled));
    setMode(cfg.mode || "interval");
    const u = toUnits(cfg.intervalMinutes || 60);
    setValue(u.value);
    setUnit(u.unit);
    setTimes(cfg.times?.length ? cfg.times : ["09:00"]);
  }, [cfg]);

  const minutes = Math.round(Number(value) * PER_UNIT[unit]);

  const handleSave = () => {
    let problem = "";
    if (enabled) {
      if (mode === "interval") {
        if (!Number.isFinite(minutes) || minutes < MIN_MINUTES) problem = `The interval must be at least ${MIN_MINUTES} minutes.`;
        else if (minutes > 7 * 1440) problem = "The interval can be at most 7 days.";
      } else if (!times.length) problem = "Add at least one daily time.";
    }
    setError(problem);
    if (problem) return;
    onSave(team, { enabled, mode, intervalMinutes: mode === "interval" ? minutes : undefined, times });
  };

  const addTime = () => {
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(newTime) && !times.includes(newTime)) setTimes([...times, newTime].sort());
  };

  return (
    <div
      style={{
        padding: 16,
        borderRadius: 14,
        background: "var(--bg-surface-soft)",
        border: "1px dashed var(--border-subtle)",
        display: "grid",
        gap: 12,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <div style={{ fontFamily: "var(--font-display)", fontWeight: 700 }}>{TEAM_LABEL[team] || team}</div>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600, fontSize: "0.84rem" }}>
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          {enabled ? "Auto sync ON" : "Auto sync OFF"}
        </label>
      </div>

      <div style={{ display: "grid", gap: 10, opacity: enabled ? 1 : 0.55 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.84rem" }}>
            <input type="radio" name={`mode-${team}`} checked={mode === "interval"} onChange={() => setMode("interval")} disabled={!enabled} />
            Every
          </label>
          <input
            type="number"
            min={1}
            className="aw-input"
            style={{ width: 84 }}
            value={value}
            disabled={!enabled || mode !== "interval"}
            onChange={(e) => setValue(e.target.value)}
          />
          <select className="aw-select" style={{ width: 112 }} value={unit} disabled={!enabled || mode !== "interval"} onChange={(e) => setUnit(e.target.value)}>
            <option value="minutes">minutes</option>
            <option value="hours">hours</option>
            <option value="days">days</option>
          </select>
          <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>(min {MIN_MINUTES} minutes)</span>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.84rem" }}>
            <input type="radio" name={`mode-${team}`} checked={mode === "times"} onChange={() => setMode("times")} disabled={!enabled} />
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
          <input type="time" className="aw-input" style={{ width: 120 }} value={newTime} disabled={!enabled || mode !== "times"} onChange={(e) => setNewTime(e.target.value)} />
          <button type="button" className="aw-btn aw-btn-secondary" disabled={!enabled || mode !== "times"} onClick={addTime}>
            <Plus size={14} /> Add
          </button>
        </div>
      </div>

      {error && <div style={{ color: "var(--accent-rose)", fontSize: "0.8rem" }}>{error}</div>}

      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <div style={{ fontSize: "0.76rem", color: "var(--text-secondary)", display: "grid", gap: 3 }}>
          {cfg?.enabled ? (
            <>
              <span>
                <Clock size={12} style={{ verticalAlign: "-2px" }} /> Next run: <strong>{fmt(cfg.nextRunAt)}</strong> (set by {cfg.configuredBy || "-"})
              </span>
              {cfg.lastRun && (
                <span style={{ color: cfg.lastRun.status === "success" ? "var(--accent-emerald)" : "var(--accent-rose)" }}>
                  Last: {cfg.lastRun.status === "success" ? "OK" : "Failed"} at {fmt(cfg.lastRun.at)} - {cfg.lastRun.message}
                </span>
              )}
            </>
          ) : (
            <span>Auto sync is off.</span>
          )}
        </div>
        <button type="button" className="aw-btn aw-btn-primary" onClick={handleSave} disabled={saving}>
          <Save size={15} />
          {saving ? "Saving..." : "Save"}
        </button>
      </div>
    </div>
  );
}

/**
 * Automatic Creator sync. Each module has its own schedule, so admins only see and change the modules they administer.
 * Saving with a schedule ON stores the saving admin's Zoho login (encrypted) so syncing continues while nobody is signed in.
 */
export default function AutoSyncCard({ autoSync, teams, savingTeam, onSave }) {
  return (
    <GlassCard style={{ padding: 20, display: "grid", gap: 14 }}>
      <div>
        <h3 style={{ margin: 0, fontSize: "1rem", display: "flex", alignItems: "center", gap: 8 }}>
          <Timer size={17} color="#2dd4a8" /> Automatic Sync (Zoho Creator)
        </h3>
        <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", maxWidth: 720, lineHeight: 1.5 }}>
          Pulls each module's report on a schedule, exactly like <strong>Sync now</strong>. The schedule runs with the Zoho login of the admin
          who saved it (stored encrypted). Turn it off to stop it and delete that saved login. Times use the server's local time.
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: 14 }}>
        {teams.map((team) => (
          <TeamAutoSync key={team} team={team} cfg={autoSync?.teams?.[team]} saving={savingTeam === team} onSave={onSave} />
        ))}
      </div>
    </GlassCard>
  );
}
