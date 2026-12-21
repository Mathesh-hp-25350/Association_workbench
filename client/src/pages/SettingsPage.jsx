import React, { useState } from "react";
import { motion } from "framer-motion";
import { Check, Moon, Sliders, Sun } from "lucide-react";
import { pageVariants } from "../animations/variants";
import GlassCard from "../components/common/GlassCard";
import { useTheme } from "../context/ThemeContext";
import { useToast } from "../context/ToastContext";

const PREF_KEY = "aw_ui_preferences_v1";

function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(PREF_KEY) || "{}");
  } catch {
    return {};
  }
}

export default function SettingsPage() {
  const { pushToast } = useToast();
  const { theme, setTheme } = useTheme();
  const initial = loadPrefs();
  const [defaultTeam, setDefaultTeam] = useState(initial.defaultTeam || "native");
  const [rowsPerPage, setRowsPerPage] = useState(initial.rowsPerPage || 25);
  const [compactTables, setCompactTables] = useState(Boolean(initial.compactTables));

  const savePrefs = (e) => {
    e.preventDefault();
    localStorage.setItem(
      PREF_KEY,
      JSON.stringify({ defaultTeam, rowsPerPage, compactTables })
    );
    pushToast({
      type: "success",
      title: "Preferences Saved",
      message: "Workspace UI settings stored locally in your browser.",
    });
  };

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      style={{ maxWidth: 760, display: "grid", gap: 20 }}
    >
      <div>
        <h2 style={{ margin: 0, fontSize: "1.35rem", fontWeight: 700 }}>Workspace Settings</h2>
        <p style={{ margin: "4px 0 0", fontSize: "0.86rem", color: "var(--text-secondary)" }}>
          Configure theme appearance and display preferences for your Association Workbench session.
        </p>
      </div>

      {/* Theme Appearance Card */}
      <GlassCard hover style={{ padding: 24, display: "grid", gap: 14 }}>
        <div style={{ fontWeight: 700, fontSize: "0.98rem" }}>Appearance & Theme</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12 }}>
          <button
            type="button"
            onClick={() => setTheme("dark")}
            className={`aw-btn ${theme === "dark" ? "aw-btn-primary" : "aw-btn-secondary"}`}
            style={{ justifyContent: "flex-start", padding: "14px 16px" }}
          >
            <Moon size={17} />
            Dark Obsidian Glass
          </button>
          <button
            type="button"
            onClick={() => setTheme("light")}
            className={`aw-btn ${theme === "light" ? "aw-btn-primary" : "aw-btn-secondary"}`}
            style={{ justifyContent: "flex-start", padding: "14px 16px" }}
          >
            <Sun size={17} />
            Light Frost Studio
          </button>
        </div>
      </GlassCard>

      <GlassCard hover style={{ padding: 24 }}>
        <form onSubmit={savePrefs} style={{ display: "grid", gap: 18 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, paddingBottom: 12, borderBottom: "1px solid var(--border-subtle)" }}>
            <Sliders size={18} color="var(--accent-cyan)" />
            <span style={{ fontWeight: 700, fontSize: "0.98rem" }}>Interface Defaults</span>
          </div>

          <div>
            <label style={{ display: "block", fontSize: "0.82rem", color: "var(--text-secondary)", marginBottom: 6 }}>
              Default Workbench Team
            </label>
            <select
              className="aw-select"
              style={{ maxWidth: 280 }}
              value={defaultTeam}
              onChange={(e) => setDefaultTeam(e.target.value)}
            >
              <option value="native">Native Team</option>
              <option value="vmdr">VMDR Team</option>
            </select>
          </div>

          <div>
            <label style={{ display: "block", fontSize: "0.82rem", color: "var(--text-secondary)", marginBottom: 6 }}>
              Default Table Page Size
            </label>
            <select
              className="aw-select"
              style={{ maxWidth: 280 }}
              value={rowsPerPage}
              onChange={(e) => setRowsPerPage(Number(e.target.value))}
            >
              {[25, 50, 100].map((n) => (
                <option key={n} value={n}>{n} rows</option>
              ))}
            </select>
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: "0.85rem", cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={compactTables}
              onChange={(e) => setCompactTables(e.target.checked)}
            />
            Prefer compact row density in ticket tables
          </label>

          <div style={{ paddingTop: 8 }}>
            <button type="submit" className="aw-btn aw-btn-primary">
              <Check size={15} />
              Save Preferences
            </button>
          </div>
        </form>
      </GlassCard>
    </motion.div>
  );
}
