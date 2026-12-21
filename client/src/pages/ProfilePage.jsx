import React, { useState } from "react";
import { motion } from "framer-motion";
import { KeyRound, LogOut, Shield, ShieldCheck, User } from "lucide-react";
import { pageVariants } from "../animations/variants";
import AdminElevateModal from "../components/common/AdminElevateModal";
import GlassCard from "../components/common/GlassCard";
import StatusBadge from "../components/common/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

export default function ProfilePage() {
  const { user, isAdmin, expiresAt, logout, revokeAdmin } = useAuth();
  const { pushToast } = useToast();
  const [elevateOpen, setElevateOpen] = useState(false);

  const displayName = user?.name || "Zoho One User";
  const displayEmail = user?.email || "authenticated@zohocorp.com";

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      style={{ maxWidth: 780, display: "grid", gap: 20 }}
    >
      <div>
        <h2 style={{ margin: 0, fontSize: "1.35rem", fontWeight: 700 }}>User Profile & Security Session</h2>
        <p style={{ margin: "4px 0 0", fontSize: "0.86rem", color: "var(--text-secondary)" }}>
          Authenticated Zoho One identity, role authorization status, and active session details.
        </p>
      </div>

      <GlassCard hover style={{ padding: 24, display: "grid", gap: 20 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div
              style={{
                width: 60,
                height: 60,
                borderRadius: 16,
                background: isAdmin
                  ? "linear-gradient(135deg, #f43f5e, #6366f1)"
                  : "linear-gradient(135deg, #0ea5e9, #10b981)",
                display: "grid",
                placeItems: "center",
                fontSize: "1.45rem",
                fontWeight: 700,
                color: "#fff",
              }}
            >
              {displayName.slice(0, 1).toUpperCase()}
            </div>
            <div>
              <div style={{ fontSize: "1.15rem", fontWeight: 700 }}>{displayName}</div>
              <div style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginTop: 2 }}>
                {displayEmail}
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <StatusBadge status={isAdmin ? "admin" : "user"} label={isAdmin ? "Administrator" : "Standard User"} />
                <StatusBadge status="healthy" label="Zoho OAuth Verified" />
              </div>
            </div>
          </div>

          <button type="button" className="aw-btn aw-btn-danger" onClick={logout}>
            <LogOut size={15} />
            Sign Out (Zoho SSO)
          </button>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: 12,
            paddingTop: 14,
            borderTop: "1px solid var(--border-subtle)",
          }}
        >
          <div style={{ padding: 12, borderRadius: 10, background: "var(--bg-surface-soft)", border: "1px solid var(--border-subtle)" }}>
            <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: 6 }}>
              <User size={12} /> Zoho ID (ZUID)
            </div>
            <div className="aw-mono" style={{ fontWeight: 600, marginTop: 4, fontSize: "0.84rem" }}>
              {user?.id || "zoho_oauth"}
            </div>
          </div>

          <div style={{ padding: 12, borderRadius: 10, background: "var(--bg-surface-soft)", border: "1px solid var(--border-subtle)" }}>
            <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: 6 }}>
              <KeyRound size={12} /> Session Cookie
            </div>
            <div className="aw-mono" style={{ fontWeight: 600, marginTop: 4, fontSize: "0.84rem" }}>
              HttpOnly • SameSite=Lax
            </div>
          </div>

          <div style={{ padding: 12, borderRadius: 10, background: "var(--bg-surface-soft)", border: "1px solid var(--border-subtle)" }}>
            <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: 6 }}>
              <Shield size={12} /> Session Expiration
            </div>
            <div className="aw-mono" style={{ fontWeight: 600, marginTop: 4, fontSize: "0.8rem" }}>
              {expiresAt ? new Date(expiresAt).toLocaleString() : "Active"}
            </div>
          </div>
        </div>

        {/* Role Management */}
        <div
          style={{
            padding: 16,
            borderRadius: 12,
            background: "var(--bg-surface-soft)",
            border: "1px solid var(--border-subtle)",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: "0.92rem", display: "flex", alignItems: "center", gap: 8 }}>
              <ShieldCheck size={16} color={isAdmin ? "var(--accent-emerald)" : "var(--accent-cyan)"} />
              Administrator Authorization
            </div>
            <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", marginTop: 3 }}>
              {isAdmin
                ? "Your session currently holds administrator privileges for CSV uploads and configuration changes."
                : "Elevate your session with administrator credentials to unlock CSV uploads and the Admin Panel."}
            </div>
          </div>

          {isAdmin ? (
            <button
              type="button"
              className="aw-btn aw-btn-secondary"
              onClick={async () => {
                await revokeAdmin();
                pushToast({ type: "info", title: "Admin Role Revoked", message: "Returned to standard user mode." });
              }}
            >
              Revoke Admin Elevation
            </button>
          ) : (
            <button type="button" className="aw-btn aw-btn-primary" onClick={() => setElevateOpen(true)}>
              Elevate to Admin
            </button>
          )}
        </div>
      </GlassCard>

      <AdminElevateModal open={elevateOpen} onClose={() => setElevateOpen(false)} />
    </motion.div>
  );
}
