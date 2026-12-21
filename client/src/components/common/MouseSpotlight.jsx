import React, { useEffect } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { useTheme } from "../../context/ThemeContext";

export default function MouseSpotlight() {
  const shouldReduceMotion = useReducedMotion();
  const { isDark } = useTheme();
  const rawX = useMotionValue(-500);
  const rawY = useMotionValue(-500);
  const x = useSpring(rawX, { stiffness: 180, damping: 24 });
  const y = useSpring(rawY, { stiffness: 180, damping: 24 });

  useEffect(() => {
    if (shouldReduceMotion) return undefined;
    const handleMove = (e) => {
      rawX.set(e.clientX - 180);
      rawY.set(e.clientY - 180);
    };
    window.addEventListener("mousemove", handleMove, { passive: true });
    return () => window.removeEventListener("mousemove", handleMove);
  }, [rawX, rawY, shouldReduceMotion]);

  if (shouldReduceMotion) return null;

  return (
    <motion.div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        x,
        y,
        width: 360,
        height: 360,
        borderRadius: "999px",
        pointerEvents: "none",
        zIndex: 0,
        background: isDark
          ? "radial-gradient(circle, rgba(255, 138, 76, 0.08) 0%, rgba(139, 124, 255, 0.04) 45%, transparent 72%)"
          : "radial-gradient(circle, rgba(255, 106, 61, 0.08) 0%, rgba(139, 124, 255, 0.04) 45%, transparent 72%)",
      }}
    />
  );
}
