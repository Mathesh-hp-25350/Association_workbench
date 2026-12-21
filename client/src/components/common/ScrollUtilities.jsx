import React, { useEffect, useState } from "react";
import { AnimatePresence, motion, useScroll, useSpring } from "framer-motion";
import { ArrowUp, ChevronsDown } from "lucide-react";
import { useLocation } from "react-router-dom";

/** Reading-progress bar along the top, a back-to-top button, and scroll-to-top on page change. */
export default function ScrollUtilities() {
  const { scrollYProgress, scrollY } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 26, mass: 0.4 });
  const [showTop, setShowTop] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => scrollY.on("change", (y) => {
    setShowTop(y > 520);
    if (y > 60) setShowHint(false);
  }), [scrollY]);

  // On a fresh page that continues below the fold, nudge the user to scroll.
  useEffect(() => {
    setShowHint(false);
    const t = setTimeout(() => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight > 240;
      setShowHint(scrollable && window.scrollY < 60);
    }, 1400);
    return () => clearTimeout(t);
  }, [pathname]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [pathname]);

  return (
    <>
      <motion.div
        aria-hidden="true"
        style={{
          scaleX: progress,
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          height: 3,
          transformOrigin: "0 50%",
          background: "var(--brand-grad)",
          boxShadow: "0 0 12px var(--brand-glow)",
          zIndex: 200,
        }}
      />
      <AnimatePresence>
        {showHint && (
          <motion.button
            type="button"
            key="scroll-hint"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 14 }}
            onClick={() => window.scrollBy({ top: window.innerHeight * 0.8, behavior: "smooth" })}
            className="aw-badge aw-badge-cyan"
            style={{
              position: "fixed",
              left: "50%",
              bottom: 22,
              transform: "translateX(-50%)",
              cursor: "pointer",
              padding: "8px 14px",
              background: "var(--bg-glass-strong)",
              boxShadow: "var(--shadow-card), var(--shadow-glow)",
              zIndex: 140,
            }}
          >
            <motion.span
              animate={{ y: [0, 4, 0] }}
              transition={{ repeat: Infinity, duration: 1.3, ease: "easeInOut" }}
              style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              <ChevronsDown size={14} /> More below - scroll
            </motion.span>
          </motion.button>
        )}
        {showTop && (
          <motion.button
            type="button"
            title="Back to top"
            aria-label="Back to top"
            initial={{ opacity: 0, y: 24, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.8 }}
            whileHover={{ y: -3 }}
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            style={{
              position: "fixed",
              right: 26,
              bottom: 26,
              width: 46,
              height: 46,
              borderRadius: 14,
              border: "1px solid var(--border-glow)",
              background: "var(--brand-grad)",
              color: "#fff",
              display: "grid",
              placeItems: "center",
              cursor: "pointer",
              boxShadow: "0 14px 28px -10px var(--brand-glow)",
              zIndex: 150,
            }}
          >
            <ArrowUp size={20} />
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
}
