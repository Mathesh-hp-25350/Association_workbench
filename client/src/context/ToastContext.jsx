import React, { createContext, useCallback, useContext, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CheckCircle2, Info, ShieldAlert, X } from "lucide-react";

const ToastContext = createContext(null);

const TONE_MAP = {
  success: {
    icon: CheckCircle2,
    border: "rgba(16, 185, 129, 0.42)",
    tint: "rgba(16, 185, 129, 0.14)",
    color: "var(--accent-emerald)",
  },
  error: {
    icon: ShieldAlert,
    border: "rgba(244, 63, 94, 0.44)",
    tint: "rgba(244, 63, 94, 0.14)",
    color: "var(--accent-rose)",
  },
  warning: {
    icon: AlertCircle,
    border: "rgba(245, 158, 11, 0.42)",
    tint: "rgba(245, 158, 11, 0.14)",
    color: "var(--accent-amber)",
  },
  info: {
    icon: Info,
    border: "rgba(56, 189, 248, 0.42)",
    tint: "rgba(56, 189, 248, 0.14)",
    color: "var(--accent-cyan)",
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    ({ title, message, type = "info", duration = 4500 }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev.slice(-4), { id, title, message, type }]);
      if (duration > 0) {
        setTimeout(() => dismiss(id), duration);
      }
      return id;
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ pushToast, dismiss }}>
      {children}
      <div
        aria-live="polite"
        style={{
          position: "fixed",
          bottom: 20,
          right: 20,
          zIndex: 9999,
          display: "flex",
          flexDirection: "column",
          gap: 10,
          width: "min(390px, calc(100vw - 32px))",
          pointerEvents: "none",
        }}
      >
        <AnimatePresence>
          {toasts.map((toast) => {
            const tone = TONE_MAP[toast.type] || TONE_MAP.info;
            const Icon = tone.icon;
            return (
              <motion.div
                key={toast.id}
                layout
                initial={{ opacity: 0, y: 20, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 40, scale: 0.94 }}
                transition={{ type: "spring", stiffness: 360, damping: 28 }}
                className="glass-panel"
                style={{
                  pointerEvents: "auto",
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 12,
                  padding: "13px 14px",
                  borderRadius: 14,
                  background: `linear-gradient(135deg, ${tone.tint}, var(--bg-glass-strong))`,
                  border: `1px solid ${tone.border}`,
                  color: "var(--text-primary)",
                }}
              >
                <Icon size={18} style={{ color: tone.color, flexShrink: 0, marginTop: 2 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  {toast.title && (
                    <div style={{ fontWeight: 600, fontSize: "0.86rem", color: "var(--text-primary)" }}>
                      {toast.title}
                    </div>
                  )}
                  {toast.message && (
                    <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", marginTop: 2, lineHeight: 1.45 }}>
                      {toast.message}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(toast.id)}
                  aria-label="Dismiss notification"
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "var(--text-muted)",
                    cursor: "pointer",
                    padding: 2,
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  <X size={15} />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
