import React, { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";

export default function AnimatedCounter({ value = 0, decimals = 0, suffix = "", prefix = "", duration = 750 }) {
  const shouldReduceMotion = useReducedMotion();
  const target = Number(value) || 0;
  const [display, setDisplay] = useState(shouldReduceMotion ? target : 0);
  const prevRef = useRef(shouldReduceMotion ? target : 0);

  useEffect(() => {
    if (shouldReduceMotion) {
      setDisplay(target);
      prevRef.current = target;
      return;
    }

    const startVal = prevRef.current;
    const startTime = performance.now();
    let rafId;

    const tick = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startVal + (target - startVal) * eased;
      setDisplay(current);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = target;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, duration, shouldReduceMotion]);

  const formatted =
    decimals > 0
      ? display.toFixed(decimals)
      : Math.round(display).toLocaleString();

  return (
    <span className="aw-mono" style={{ fontVariantNumeric: "tabular-nums", fontFamily: "var(--font-display)", letterSpacing: "-0.02em" }}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
