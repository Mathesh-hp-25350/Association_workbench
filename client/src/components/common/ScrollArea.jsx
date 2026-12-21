import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronsDown } from "lucide-react";

/**
 * Scrollable region that tells the user when there is more below:
 * a soft fade plus a "More below" pill that disappears once the bottom is reached.
 */
export default function ScrollArea({ children, style = {}, label = "Scroll for more" }) {
  const ref = useRef(null);
  const [more, setMore] = useState(false);

  const check = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 24);
  }, []);

  useEffect(() => {
    check();
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(check);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [check, children]);

  return (
    <div style={{ position: "relative", flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
      <div ref={ref} onScroll={check} style={{ flex: 1, minHeight: 0, overflowY: "auto", ...style }}>
        {children}
      </div>
      <AnimatePresence>
        {more && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: 64,
              pointerEvents: "none",
              display: "grid",
              alignItems: "end",
              justifyItems: "center",
              paddingBottom: 10,
              background: "linear-gradient(to top, var(--bg-glass-strong), transparent)",
            }}
          >
            <motion.span
              animate={{ y: [0, 4, 0] }}
              transition={{ repeat: Infinity, duration: 1.4, ease: "easeInOut" }}
              className="aw-badge aw-badge-cyan"
              style={{ background: "var(--bg-glass-strong)" }}
            >
              <ChevronsDown size={13} /> {label}
            </motion.span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
