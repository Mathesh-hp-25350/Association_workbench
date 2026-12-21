import React from "react";
import { motion } from "framer-motion";
import { ArrowRight, KeyRound, Lock, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function AuthGate() {
  const { checking, zohoConfigured, error, initiateZohoLogin } = useAuth();

  return (
    <div
      style={{
        position: "relative",
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: 24,
        zIndex: 2,
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="glass-panel"
        style={{
          width: "min(460px, 100%)",
          padding: 36,
          textAlign: "center",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 2,
            background: "linear-gradient(90deg, transparent, #38bdf8, #6366f1, #10b981, transparent)",
          }}
        />

        <motion.div
          animate={checking ? { rotate: 360 } : { rotate: 0 }}
          transition={checking ? { repeat: Infinity, duration: 2.6, ease: "linear" } : { duration: 0.3 }}
          style={{
            width: 62,
            height: 62,
            borderRadius: 18,
            margin: "0 auto 20px",
            background: "linear-gradient(135deg, rgba(14, 165, 233, 0.18), rgba(99, 102, 241, 0.22))",
            border: "1px solid rgba(56, 189, 248, 0.35)",
            display: "grid",
            placeItems: "center",
            color: "#38bdf8",
            boxShadow: "0 0 32px rgba(56, 189, 248, 0.22)",
          }}
        >
          {checking ? <Lock size={26} /> : <ShieldCheck size={28} />}
        </motion.div>

        <div
          style={{
            fontSize: "0.72rem",
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            color: "#38bdf8",
            fontWeight: 700,
            marginBottom: 8,
          }}
        >
          Association Workbench
        </div>

        {checking ? (
          <>
            <h1 style={{ margin: "0 0 10px", fontSize: "1.45rem", fontWeight: 700 }}>
              Verifying Zoho Session
            </h1>
            <p style={{ margin: "0 0 22px", color: "var(--text-secondary)", fontSize: "0.9rem", lineHeight: 1.6 }}>
              Validating encrypted server session credentials before loading ticket intelligence...
            </p>
            <div
              style={{
                height: 4,
                borderRadius: 999,
                background: "rgba(148, 163, 184, 0.15)",
                overflow: "hidden",
              }}
            >
              <motion.div
                initial={{ x: "-100%" }}
                animate={{ x: "200%" }}
                transition={{ repeat: Infinity, duration: 1.4, ease: "easeInOut" }}
                style={{
                  width: "45%",
                  height: "100%",
                  background: "linear-gradient(90deg, #0ea5e9, #6366f1)",
                  borderRadius: 999,
                }}
              />
            </div>
          </>
        ) : (
          <>
            <h1 style={{ margin: "0 0 10px", fontSize: "1.5rem", fontWeight: 700 }}>
              Secure Zoho One Access
            </h1>
            <p style={{ margin: "0 0 22px", color: "var(--text-secondary)", fontSize: "0.9rem", lineHeight: 1.6 }}>
              Protected enterprise workspace. Sign in with your Zoho One account to inspect ticket associations, analytics, and datasets.
            </p>

            {error && (
              <div
                style={{
                  marginBottom: 16,
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: "rgba(244, 63, 94, 0.12)",
                  border: "1px solid rgba(244, 63, 94, 0.3)",
                  color: "var(--accent-rose)",
                  fontSize: "0.82rem",
                }}
              >
                {error}
              </div>
            )}

            {!zohoConfigured && (
              <div
                style={{
                  marginBottom: 16,
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: "rgba(245, 158, 11, 0.12)",
                  border: "1px solid rgba(245, 158, 11, 0.3)",
                  color: "var(--accent-amber)",
                  fontSize: "0.8rem",
                  textAlign: "left",
                }}
              >
                <strong>Configuration Notice:</strong> <code>ZOHO_CLIENT_SECRET</code> is not configured on the backend server. Set it in <code>.env</code> before completing OAuth callback.
              </div>
            )}

            <button
              type="button"
              onClick={initiateZohoLogin}
              className="aw-btn aw-btn-primary"
              style={{ width: "100%", padding: "12px 18px", fontSize: "0.94rem" }}
            >
              <KeyRound size={17} />
              Sign In With Zoho One
              <ArrowRight size={16} />
            </button>

            <div
              style={{
                marginTop: 18,
                fontSize: "0.76rem",
                color: "var(--text-muted)",
                display: "flex",
                justifyContent: "center",
                gap: 14,
              }}
            >
              <span>OAuth 2.0 Server Gate</span>
              <span>•</span>
              <span>HttpOnly Session</span>
            </div>
          </>
        )}
      </motion.div>
    </div>
  );
}
