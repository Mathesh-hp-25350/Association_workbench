import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, KeyRound } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import TicketLoader from "../components/common/TicketLoader";
import TicketMark from "../components/common/TicketMark";

/** Sign-in screen designed as an admission ticket: main stub + tear-off barcode stub. */
export default function AuthGate() {
  const { checking, zohoConfigured, error, initiateZohoLogin } = useAuth();
  const [go, setGo] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Ticket intro: stub is scanned, stamped VALID, torn off, ticket lifts away - then the Zoho redirect happens.
  const startLogin = () => {
    if (go) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      initiateZohoLogin();
      return;
    }
    setGo(true);
    timer.current = setTimeout(initiateZohoLogin, 1800);
  };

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
        initial={{ opacity: 0, y: 40, rotate: -2.5, scale: 0.96 }}
        animate={go ? { opacity: 0, y: -160, rotate: -2, scale: 0.9, transition: { delay: 1.25, duration: 0.5, ease: "easeIn" } } : { opacity: 1, y: 0, rotate: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 140, damping: 16 }}
        style={{ width: "min(760px, 100%)" }}
      >
       <div className="aw-float" style={{ display: "flex", flexWrap: "wrap", }}>
        {/* Main stub */}
        <div
          className="glass-card"
          style={{
            flex: "1 1 460px",
            padding: "38px 38px 34px",
            borderRadius: "22px 0 0 22px",
            borderRightStyle: "dashed",
            borderRightColor: "var(--perf)",
            ["--notch-top"]: "50%",
            overflow: "hidden",
          }}
        >
          {go && (
            <motion.div
              className="aw-stamp"
              initial={{ opacity: 0, scale: 2.4, rotate: -22 }}
              animate={{ opacity: 1, scale: 1, rotate: -12 }}
              transition={{ delay: 0.75, type: "spring", stiffness: 420, damping: 16 }}
            >
              VALID
              <small>ADMIT ONE</small>
            </motion.div>
          )}
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 26 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: "var(--brand-grad)",
                display: "grid",
                placeItems: "center",
                boxShadow: "0 10px 26px -8px var(--brand-glow)",
              }}
            >
              <TicketMark size={24} />
            </div>
            <div>
              <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: "1.25rem", letterSpacing: "-0.02em" }}>
                Association Workbench
              </div>
              <div className="aw-mono" style={{ fontSize: "0.68rem", letterSpacing: "0.16em", color: "var(--accent-cyan)" }}>
                TICKET INTELLIGENCE DESK
              </div>
            </div>
          </div>

          {checking ? (
            <TicketLoader title="Checking your pass" compact />
          ) : (
            <>
              <h1 style={{ margin: "0 0 10px", fontSize: "2.1rem", lineHeight: 1.1 }}>
                Every ticket,
                <br />
                <span style={{ background: "var(--brand-grad)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>
                  routed to the right desk.
                </span>
              </h1>
              <p style={{ margin: "0 0 24px", color: "var(--text-secondary)", fontSize: "0.92rem", lineHeight: 1.65, maxWidth: 440 }}>
                Sign in with your Zoho One account to see pending associations, your own tickets and the VMDR, Native and
                Endpoint Security queues.
              </p>

              {error && (
                <div
                  style={{
                    marginBottom: 16,
                    padding: "10px 12px",
                    borderRadius: 10,
                    background: "rgba(251, 111, 132, 0.12)",
                    border: "1px dashed rgba(251, 111, 132, 0.45)",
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
                    background: "rgba(251, 191, 36, 0.1)",
                    border: "1px dashed rgba(251, 191, 36, 0.45)",
                    color: "var(--accent-amber)",
                    fontSize: "0.8rem",
                  }}
                >
                  <strong>Configuration Notice:</strong> <code>ZOHO_CLIENT_SECRET</code> is not configured on the backend server. Set it in{" "}
                  <code>.env</code> before completing OAuth callback.
                </div>
              )}

              <button
                type="button"
                onClick={startLogin}
                disabled={go}
                className="aw-btn aw-btn-primary"
                style={{ padding: "13px 22px", fontSize: "0.95rem" }}
              >
                <KeyRound size={17} />
                {go ? "Validating your pass..." : "Sign in with Zoho One"}
                {!go && <ArrowRight size={16} />}
              </button>
            </>
          )}
        </div>

        {/* Tear-off stub */}
        <motion.div
          className="glass-card"
          animate={go ? { x: 90, y: 34, rotate: 9, opacity: 0.0, transition: { delay: 0.95, duration: 0.5, ease: "easeIn" } } : { x: 0, y: 0, rotate: 0, opacity: 1 }}
          style={{
            position: "relative",
            flex: "0 0 170px",
            minHeight: 260,
            borderRadius: "0 22px 22px 0",
            borderLeftWidth: 0,
            ["--notch-top"]: "50%",
            display: "grid",
            alignContent: "space-between",
            justifyItems: "center",
            padding: "26px 16px",
            overflow: "hidden",
          }}
        >
          {go && <div className="aw-scan-line" />}
          <div className="aw-mono" style={{ fontSize: "0.66rem", letterSpacing: "0.2em", color: "var(--text-muted)", writingMode: "horizontal-tb" }}>
            ADMIT ONE
          </div>
          <motion.div
            animate={{ opacity: [0.55, 1, 0.55] }}
            transition={{ repeat: Infinity, duration: 2.6 }}
            style={{
              width: 100,
              height: 92,
              background:
                "repeating-linear-gradient(90deg, var(--text-primary) 0 2px, transparent 2px 4px, var(--text-primary) 4px 5px, transparent 5px 9px)",
              borderRadius: 3,
            }}
          />
          <div className="aw-mono" style={{ fontSize: "0.66rem", color: "var(--text-muted)", textAlign: "center", lineHeight: 1.6 }}>
            OAuth 2.0
            <br />
            HttpOnly session
          </div>
        </motion.div>
       </div>
      </motion.div>
    </div>
  );
}
