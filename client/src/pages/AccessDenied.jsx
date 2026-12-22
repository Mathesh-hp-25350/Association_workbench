import React from "react";
import { motion } from "framer-motion";
import { LogOut, ShieldX } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import TicketMark from "../components/common/TicketMark";

/** Shown when a signed-in user is not listed in any module and administers none: no tabs, no data. */
export default function AccessDenied() {
  const { user, logout } = useAuth();
  const who = user?.email || user?.name || "this account";

  return (
    <div style={{ position: "relative", zIndex: 2, minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <motion.div
        initial={{ opacity: 0, y: 40, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 140, damping: 16 }}
        style={{ width: "min(640px, 100%)" }}
      >
        <motion.div
          className="glass-card aw-denied-card"
          animate={{ x: [0, -10, 10, -8, 8, -4, 4, 0] }}
          transition={{ delay: 0.9, duration: 0.6 }}
          style={{ padding: "34px 34px 30px", overflow: "hidden", position: "relative", ["--notch-top"]: "50%" }}
        >
          <div className="aw-denied-scan" />
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 22 }}>
            <div style={{ width: 40, height: 40, borderRadius: 11, background: "var(--brand-grad)", display: "grid", placeItems: "center" }}>
              <TicketMark size={22} />
            </div>
            <div>
              <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: "1.1rem" }}>Association Workbench</div>
              <div className="aw-mono" style={{ fontSize: "0.66rem", letterSpacing: "0.16em", color: "var(--accent-rose)" }}>GATE CLOSED</div>
            </div>
          </div>

          <motion.div
            initial={{ scale: 0, rotate: -30 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ delay: 0.7, type: "spring", stiffness: 300, damping: 14 }}
            className="aw-denied-icon"
          >
            <ShieldX size={34} />
          </motion.div>

          <h1 style={{ margin: "14px 0 8px", fontSize: "2rem", lineHeight: 1.1 }}>
            Access <span style={{ color: "var(--accent-rose)" }}>denied</span>
          </h1>
          <p style={{ margin: "0 0 6px", color: "var(--text-secondary)", lineHeight: 1.65, fontSize: "0.94rem" }}>
            <b className="aw-mono" style={{ fontSize: "0.86rem" }}>{who}</b> has not been added to any module (VMDR, Native or Endpoint
            Security), so there is nothing to show here.
          </p>
          <p style={{ margin: "0 0 22px", color: "var(--text-muted)", lineHeight: 1.6, fontSize: "0.86rem" }}>
            Ask a module admin or a super admin to add you, then sign in again.
          </p>

          <button type="button" className="aw-btn aw-btn-secondary" onClick={logout}>
            <LogOut size={15} /> Sign out
          </button>
        </motion.div>
      </motion.div>
    </div>
  );
}
