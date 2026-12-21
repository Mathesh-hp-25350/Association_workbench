import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { KeyRound, Lock, ShieldCheck, X } from "lucide-react";
import { modalBackdrop, modalPanel } from "../../animations/variants";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";

export default function AdminElevateModal({ open, onClose }) {
  const { elevateAdmin } = useAuth();
  const { pushToast } = useToast();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await elevateAdmin(username, password);
      pushToast({
        type: "success",
        title: "Admin Session Active",
        message: "Server-verified administrator privileges granted for this session.",
      });
      setUsername("");
      setPassword("");
      onClose();
    } catch (err) {
      setError(err.message || "Invalid administrator credentials");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          variants={modalBackdrop}
          initial="initial"
          animate="animate"
          exit="exit"
          onClick={onClose}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1200,
            background: "rgba(2, 6, 23, 0.72)",
            backdropFilter: "blur(8px)",
            display: "grid",
            placeItems: "center",
            padding: 20,
          }}
        >
          <motion.div
            variants={modalPanel}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            className="glass-panel"
            style={{ width: "min(440px, 100%)", padding: 26, color: "var(--text-primary)" }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    background: "rgba(244, 63, 94, 0.14)",
                    border: "1px solid rgba(244, 63, 94, 0.3)",
                    display: "grid",
                    placeItems: "center",
                    color: "var(--accent-rose)",
                  }}
                >
                  <ShieldCheck size={18} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: "1.02rem" }}>Administrator Elevation</h3>
                  <div style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>
                    Verified via server-side scrypt hash
                  </div>
                </div>
              </div>
              <button type="button" className="aw-btn aw-btn-ghost" onClick={onClose} style={{ padding: 6 }}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit} style={{ display: "grid", gap: 14 }}>
              <div>
                <label style={{ display: "block", fontSize: "0.8rem", color: "var(--text-secondary)", marginBottom: 6 }}>
                  Admin Username
                </label>
                <div style={{ position: "relative" }}>
                  <KeyRound
                    size={15}
                    style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }}
                  />
                  <input
                    className="aw-input"
                    style={{ paddingLeft: 34 }}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter admin username"
                    autoComplete="username"
                    required
                  />
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.8rem", color: "var(--text-secondary)", marginBottom: 6 }}>
                  Admin Password
                </label>
                <div style={{ position: "relative" }}>
                  <Lock
                    size={15}
                    style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }}
                  />
                  <input
                    className="aw-input"
                    type="password"
                    style={{ paddingLeft: 34 }}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter admin password"
                    autoComplete="current-password"
                    required
                  />
                </div>
              </div>

              {error && (
                <div
                  style={{
                    fontSize: "0.8rem",
                    color: "var(--accent-rose)",
                    background: "rgba(244, 63, 94, 0.12)",
                    border: "1px solid rgba(244, 63, 94, 0.25)",
                    borderRadius: 8,
                    padding: "8px 11px",
                  }}
                >
                  {error}
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 4 }}>
                <button type="button" className="aw-btn aw-btn-secondary" onClick={onClose}>
                  Cancel
                </button>
                <button type="submit" className="aw-btn aw-btn-primary" disabled={submitting}>
                  {submitting ? "Verifying..." : "Unlock Admin Access"}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
