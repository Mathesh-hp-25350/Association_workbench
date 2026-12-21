import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AlertTriangle } from "lucide-react";

const UnsavedContext = createContext({ setDirty: () => {} });

/** Register a form/card as having unsaved edits. Cleared automatically when `dirty` turns false or the card unmounts. */
export function useUnsavedChanges(label, dirty) {
  const { setDirty } = useContext(UnsavedContext);
  useEffect(() => {
    setDirty(label, Boolean(dirty));
    return () => setDirty(label, false);
  }, [label, dirty, setDirty]);
}

/**
 * Warns before unsaved edits are lost: browser reload/close (native prompt), in-app navigation (modal), and a
 * floating reminder while edits are pending.
 */
export function UnsavedProvider({ children }) {
  const [labels, setLabels] = useState([]);
  const [pending, setPending] = useState(null); // href waiting for a decision
  const navigate = useNavigate();
  const location = useLocation();
  const labelsRef = useRef([]);
  labelsRef.current = labels;

  const setDirty = useCallback((label, isDirty) => {
    setLabels((prev) => {
      const has = prev.includes(label);
      if (isDirty && !has) return [...prev, label];
      if (!isDirty && has) return prev.filter((l) => l !== label);
      return prev;
    });
  }, []);

  // Reload / close tab
  useEffect(() => {
    if (!labels.length) return undefined;
    const handler = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [labels.length]);

  // In-app links (sidebar etc.): intercept before React Router handles them
  useEffect(() => {
    const onClick = (e) => {
      if (!labelsRef.current.length || e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest?.("a[href]");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      const next = `${url.pathname}${url.search}${url.hash}`;
      if (next === `${location.pathname}${location.search}${location.hash}`) return;
      e.preventDefault();
      e.stopPropagation();
      setPending(next);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [location]);

  const leave = () => {
    const target = pending;
    setPending(null);
    setLabels([]);
    navigate(target);
  };

  const value = useMemo(() => ({ setDirty }), [setDirty]);

  return (
    <UnsavedContext.Provider value={value}>
      {children}

      {labels.length > 0 && !pending && (
        <div className="aw-unsaved-pill" role="status">
          <AlertTriangle size={15} />
          <span>
            Unsaved changes: <b>{labels.join(", ")}</b> - press its Save button
          </span>
        </div>
      )}

      {pending && (
        <div className="aw-unsaved-backdrop" role="dialog" aria-modal="true">
          <div className="aw-unsaved-modal glass-card">
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
              <AlertTriangle size={20} color="var(--accent-amber)" />
              <h3 style={{ margin: 0 }}>Leave without saving?</h3>
            </div>
            <p style={{ margin: "0 0 16px", color: "var(--text-secondary)", lineHeight: 1.6, fontSize: "0.9rem" }}>
              You have changes that are not saved yet in: <b>{labels.join(", ")}</b>. If you leave this page they will be lost.
            </p>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
              <button type="button" className="aw-btn aw-btn-secondary" onClick={leave}>Leave and discard</button>
              <button type="button" className="aw-btn aw-btn-primary" autoFocus onClick={() => setPending(null)}>Stay and save</button>
            </div>
          </div>
        </div>
      )}
    </UnsavedContext.Provider>
  );
}
