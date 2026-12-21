import React, { useEffect, useMemo, useState } from "react";
import { CalendarDays, Plus, Trash2 } from "lucide-react";
import { dayLabel, formatMonthLabel, monthDesc, normalizeName } from "@shared/associationEngine";

const PALETTE = [
  "#ff6a3d", "#8b7cff", "#10b981", "#f59e0b", "#ec4899",
  "#8b5cf6", "#14b8a6", "#f97316", "#22c55e", "#ef4444",
];

function colorFor(name) {
  const src = normalizeName(name) || "unassigned";
  let h = 0;
  for (let i = 0; i < src.length; i += 1) {
    h = ((h << 5) - h) + src.charCodeAt(i);
    h |= 0;
  }
  return PALETTE[Math.abs(h) % PALETTE.length];
}

export default function SupportCalendarPanel({
  team,
  months,
  supportRules,
  isAdmin,
  onSaveRules,
  assigneeOptions = [],
}) {
  const sortedMonths = useMemo(() => [...months].sort(monthDesc), [months]);
  const [selectedMonth, setSelectedMonth] = useState(sortedMonths[0] || "");
  const [startDay, setStartDay] = useState(1);
  const [endDay, setEndDay] = useState(5);
  const [assignee, setAssignee] = useState("");

  useEffect(() => {
    if (!selectedMonth && sortedMonths.length) {
      setSelectedMonth(sortedMonths[0]);
    } else if (selectedMonth && sortedMonths.length && !sortedMonths.includes(selectedMonth)) {
      setSelectedMonth(sortedMonths[0]);
    }
  }, [sortedMonths, selectedMonth]);

  if (!sortedMonths.length) {
    return (
      <div className="glass-card" style={{ padding: 18, fontSize: "0.85rem", color: "var(--text-secondary)" }}>
        No support months available in the current dataset.
      </div>
    );
  }

  const rules = (supportRules?.[team]?.[selectedMonth]) || [];
  const year = Number(selectedMonth.slice(0, 4)) || 2026;
  const monthIdx = (Number(selectedMonth.slice(5, 7)) || 1) - 1;
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const firstWeekday = new Date(year, monthIdx, 1).getDay();

  const dayToAssignee = {};
  rules.forEach((r) => {
    for (let d = r.start; d <= r.end; d += 1) {
      dayToAssignee[d] = r.assignee;
    }
  });

  const handleAddRule = (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    const cleanAssignee = normalizeName(assignee);
    const s = Math.max(1, Math.min(daysInMonth, Number(startDay)));
    const end = Math.max(s, Math.min(daysInMonth, Number(endDay)));
    if (!cleanAssignee) return;

    const nextMonthRules = [...rules, { start: s, end, assignee: cleanAssignee }].sort((a, b) => a.start - b.start);
    const updatedTeamRules = {
      ...(supportRules?.[team] || {}),
      [selectedMonth]: nextMonthRules,
    };
    onSaveRules(team, updatedTeamRules);
    setAssignee("");
  };

  const handleRemoveRule = (index) => {
    if (!isAdmin) return;
    const nextMonthRules = rules.filter((_, i) => i !== index);
    const updatedTeamRules = {
      ...(supportRules?.[team] || {}),
      [selectedMonth]: nextMonthRules,
    };
    onSaveRules(team, updatedTeamRules);
  };

  return (
    <div className="glass-card" style={{ padding: 18, display: "grid", gap: 14 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <CalendarDays size={17} color="#ff8a4c" />
          <span style={{ fontWeight: 700, fontSize: "0.94rem" }}>
            Support Split Calendar — {formatMonthLabel(selectedMonth)}
          </span>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {sortedMonths.slice(0, 12).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setSelectedMonth(m)}
              className={`aw-btn ${selectedMonth === m ? "aw-btn-primary" : "aw-btn-secondary"}`}
              style={{ padding: "5px 10px", fontSize: "0.75rem" }}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Rule Tags */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {rules.length === 0 ? (
          <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
            No day-range rules configured for {selectedMonth}. Support tickets default to unassigned.
          </span>
        ) : (
          rules.map((r, idx) => (
            <span
              key={`${r.start}-${r.end}-${r.assignee}-${idx}`}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                padding: "4px 10px",
                borderRadius: 999,
                fontSize: "0.75rem",
                fontWeight: 600,
                background: `${colorFor(r.assignee)}28`,
                border: `1px solid ${colorFor(r.assignee)}77`,
                color: "var(--text-primary)",
              }}
            >
              <span className="aw-mono">{dayLabel(r.start)}-{dayLabel(r.end)}</span>
              <span>{r.assignee}</span>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => handleRemoveRule(idx)}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "var(--accent-rose)",
                    cursor: "pointer",
                    padding: 0,
                    display: "grid",
                    placeItems: "center",
                  }}
                  title="Remove schedule rule"
                >
                  <Trash2 size={12} />
                </button>
              )}
            </span>
          ))
        )}
      </div>

      {/* Calendar Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 5 }}>
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d} style={{ textAlign: "center", fontSize: "0.71rem", color: "var(--text-muted)", fontWeight: 600, paddingBottom: 4 }}>
            {d}
          </div>
        ))}
        {Array.from({ length: firstWeekday }).map((_, i) => (
          <div key={`blank-${i}`} />
        ))}
        {Array.from({ length: daysInMonth }).map((_, idx) => {
          const day = idx + 1;
          const owner = dayToAssignee[day];
          const bg = owner ? `${colorFor(owner)}33` : "var(--bg-surface-soft)";
          const border = owner ? `${colorFor(owner)}77` : "var(--border-subtle)";
          return (
            <div
              key={day}
              title={owner ? `Day ${day}: ${owner}` : `Day ${day}: Unassigned`}
              style={{
                padding: "7px 6px",
                borderRadius: 8,
                background: bg,
                border: `1px solid ${border}`,
                textAlign: "center",
                fontSize: "0.76rem",
              }}
            >
              <div className="aw-mono" style={{ fontWeight: 700 }}>{day}</div>
              <div style={{ fontSize: "0.64rem", color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {owner ? owner.split(".")[0] : "-"}
              </div>
            </div>
          );
        })}
      </div>

      {isAdmin && (
        <form
          onSubmit={handleAddRule}
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 10,
            paddingTop: 10,
            borderTop: "1px solid var(--border-subtle)",
          }}
        >
          <span style={{ fontSize: "0.78rem", color: "var(--text-secondary)", fontWeight: 600 }}>Add Day Range:</span>
          <input
            type="number"
            min={1}
            max={daysInMonth}
            value={startDay}
            onChange={(e) => setStartDay(e.target.value)}
            className="aw-input"
            style={{ width: 78 }}
          />
          <span style={{ color: "var(--text-muted)" }}>to</span>
          <input
            type="number"
            min={1}
            max={daysInMonth}
            value={endDay}
            onChange={(e) => setEndDay(e.target.value)}
            className="aw-input"
            style={{ width: 78 }}
          />
          <datalist id={`support-assignees-${team}`}>
            {assigneeOptions.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          <input
            type="text"
            list={`support-assignees-${team}`}
            placeholder="Select or type assignee (e.g. giri.r)"
            value={assignee}
            onChange={(e) => setAssignee(e.target.value)}
            className="aw-input"
            style={{ flex: "1 1 180px", maxWidth: 260 }}
          />
          <button type="submit" className="aw-btn aw-btn-primary">
            <Plus size={14} />
            Assign Range
          </button>
        </form>
      )}
    </div>
  );
}
