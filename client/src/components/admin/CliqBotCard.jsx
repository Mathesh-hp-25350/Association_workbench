import React, { useEffect, useState } from "react";
import { Clock, Eye, MessageSquare, Plus, Save, Send, Trash2 } from "lucide-react";
import GlassCard from "../common/GlassCard";

const TEAM_LABEL = { vmdr: "VMDR", native: "Native", endpoint: "Endpoint Security" };
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const fmt = (iso) => (iso ? new Date(iso).toLocaleString() : "-");

function TeamCliq({ team, cfg, busy, onSave, onPreview, onSendNow }) {
  const [enabled, setEnabled] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [days, setDays] = useState([1, 2, 3, 4, 5]);
  const [times, setTimes] = useState(["10:00"]);
  const [newTime, setNewTime] = useState("10:00");
  const [months, setMonths] = useState(6);
  const [botName, setBotName] = useState("Association Bot");
  const [botImage, setBotImage] = useState("");
  const [botUniqueName, setBotUniqueName] = useState("");
  const [rich, setRich] = useState(true);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState("");

  useEffect(() => {
    if (!cfg) return;
    setEnabled(Boolean(cfg.enabled));
    setDays(cfg.days?.length ? cfg.days : [1, 2, 3, 4, 5]);
    setTimes(cfg.times?.length ? cfg.times : ["10:00"]);
    setMonths(cfg.months || 6);
    setBotName(cfg.botName || "Association Bot");
    setBotImage(cfg.botImage || "");
    setBotUniqueName(cfg.botUniqueName || "");
    setRich(cfg.rich !== false);
  }, [cfg]);

  const toggleDay = (d) => setDays((p) => (p.includes(d) ? p.filter((x) => x !== d) : [...p, d].sort()));
  const addTime = () => {
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(newTime) && !times.includes(newTime)) setTimes([...times, newTime].sort());
  };

  const handleSave = () => {
    let problem = "";
    if (enabled) {
      if (!cfg?.hasWebhook && !webhookUrl.trim()) problem = "Paste the Zoho Cliq webhook URL to enable posting.";
      else if (!days.length) problem = "Pick at least one day.";
      else if (!times.length) problem = "Add at least one time.";
    }
    setError(problem);
    if (problem) return;
    onSave(team, { enabled, webhookUrl: webhookUrl.trim() || undefined, days, times, months: Number(months), botName, botImage, botUniqueName, rich });
    setWebhookUrl("");
  };

  return (
    <div style={{ padding: 16, borderRadius: 14, background: "var(--bg-surface-soft)", border: "1px dashed var(--border-subtle)", display: "grid", gap: 12 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <div style={{ fontFamily: "var(--font-display)", fontWeight: 700 }}>{TEAM_LABEL[team] || team}</div>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600, fontSize: "0.84rem" }}>
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          {enabled ? "Posting ON" : "Posting OFF"}
        </label>
      </div>

      <div style={{ display: "grid", gap: 6 }}>
        <label style={{ fontSize: "0.76rem", color: "var(--text-secondary)" }}>
          Cliq webhook URL {cfg?.hasWebhook && <span className="aw-badge aw-badge-emerald" style={{ marginLeft: 6 }}>saved</span>}
        </label>
        <input
          className="aw-input"
          type="password"
          autoComplete="off"
          placeholder={cfg?.hasWebhook ? "Saved - paste a new URL only to replace it" : "https://cliq.zoho.in/api/v2/... (from your Cliq channel/bot webhook)"}
          value={webhookUrl}
          onChange={(e) => setWebhookUrl(e.target.value)}
        />
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
        <span style={{ fontSize: "0.8rem", fontWeight: 600, marginRight: 4 }}>Days:</span>
        {DAYS.map((label, d) => (
          <button
            key={label}
            type="button"
            className={`aw-btn ${days.includes(d) ? "aw-btn-primary" : "aw-btn-secondary"}`}
            style={{ padding: "4px 10px", fontSize: "0.74rem" }}
            onClick={() => toggleDay(d)}
          >
            {label}
          </button>
        ))}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
        <span style={{ fontSize: "0.8rem", fontWeight: 600 }}>At:</span>
        {times.map((t) => (
          <span key={t} className="aw-badge aw-badge-cyan aw-mono" style={{ gap: 6 }}>
            {t}
            <button type="button" onClick={() => setTimes(times.filter((x) => x !== t))} style={{ background: "transparent", border: "none", color: "var(--accent-rose)", cursor: "pointer", padding: 0, display: "grid" }}>
              <Trash2 size={11} />
            </button>
          </span>
        ))}
        <input type="time" className="aw-input" style={{ width: 120 }} value={newTime} onChange={(e) => setNewTime(e.target.value)} />
        <button type="button" className="aw-btn aw-btn-secondary" onClick={addTime}>
          <Plus size={14} /> Add
        </button>
        <span style={{ fontSize: "0.8rem", fontWeight: 600, marginLeft: 8 }}>Look back:</span>
        <select className="aw-select" style={{ width: 120 }} value={months} onChange={(e) => setMonths(e.target.value)}>
          {[1, 2, 3, 4, 5, 6, 9, 12].map((m) => (
            <option key={m} value={m}>{m} month{m > 1 ? "s" : ""}</option>
          ))}
        </select>
      </div>

      <div style={{ display: "grid", gap: 8, padding: 12, borderRadius: 12, border: "1px dashed var(--border-subtle)" }}>
        <div style={{ fontSize: "0.8rem", fontWeight: 600 }}>Sender and look</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 8 }}>
          <input className="aw-input" placeholder="Bot display name" value={botName} onChange={(e) => setBotName(e.target.value)} />
          <input className="aw-input" placeholder="Bot picture link (https, optional)" value={botImage} onChange={(e) => setBotImage(e.target.value)} />
          <input className="aw-input" placeholder="Bot unique name (optional)" value={botUniqueName} onChange={(e) => setBotUniqueName(e.target.value)} />
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.8rem" }}>
          <input type="checkbox" checked={rich} onChange={(e) => setRich(e.target.checked)} />
          Rich card (headline, share chart and ranking table) instead of plain text
        </label>
      </div>

      {error && <div style={{ color: "var(--accent-rose)", fontSize: "0.8rem" }}>{error}</div>}

      {preview && (
        <pre className="aw-mono" style={{ margin: 0, maxHeight: 260, overflow: "auto", padding: 12, borderRadius: 10, background: "var(--bg-surface-deep)", border: "1px solid var(--border-subtle)", fontSize: "0.76rem", whiteSpace: "pre-wrap" }}>
          {preview}
        </pre>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <div style={{ fontSize: "0.76rem", color: "var(--text-secondary)", display: "grid", gap: 3 }}>
          {cfg?.enabled ? (
            <>
              <span><Clock size={12} style={{ verticalAlign: "-2px" }} /> Next post: <strong>{fmt(cfg.nextRunAt)}</strong> (set by {cfg.configuredBy || "-"})</span>
              {cfg.lastRun && (
                <span style={{ color: cfg.lastRun.status === "success" ? "var(--accent-emerald)" : "var(--accent-rose)" }}>
                  Last: {cfg.lastRun.status === "success" ? "OK" : "Failed"} at {fmt(cfg.lastRun.at)} - {cfg.lastRun.message}
                </span>
              )}
            </>
          ) : (
            <span>Scheduled posting is off.</span>
          )}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="aw-btn aw-btn-secondary" disabled={busy} onClick={async () => setPreview(await onPreview(team, Number(months)))}>
            <Eye size={14} /> Preview
          </button>
          <button type="button" className="aw-btn aw-btn-secondary" disabled={busy || !cfg?.hasWebhook} title={cfg?.hasWebhook ? "" : "Save a webhook URL first"} onClick={() => onSendNow(team)}>
            <Send size={14} /> Post now
          </button>
          <button type="button" className="aw-btn aw-btn-primary" disabled={busy} onClick={handleSave}>
            <Save size={15} /> {busy ? "Working..." : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Zoho Cliq bot: posts each person's pending-ticket count (last N months added together) to a Cliq channel. */
export default function CliqBotCard({ cliq, teams, busyTeam, onSave, onPreview, onSendNow }) {
  return (
    <GlassCard style={{ padding: 20, display: "grid", gap: 14 }}>
      <div>
        <h3 style={{ margin: 0, fontSize: "1rem", display: "flex", alignItems: "center", gap: 8 }}>
          <MessageSquare size={17} color="#8b7cff" /> Zoho Cliq Bot - Pending Summary
        </h3>
        <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", maxWidth: 740, lineHeight: 1.5 }}>
          Posts a ranked list of pending tickets per person (the last N months added together) to a Zoho Cliq channel on the days and times you choose.
          Paste the incoming-webhook URL of the Cliq channel or bot; it is stored encrypted and never shown again.
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(380px, 1fr))", gap: 14 }}>
        {teams.map((team) => (
          <TeamCliq key={team} team={team} cfg={cliq?.[team]} busy={busyTeam === team} onSave={onSave} onPreview={onPreview} onSendNow={onSendNow} />
        ))}
      </div>
    </GlassCard>
  );
}
