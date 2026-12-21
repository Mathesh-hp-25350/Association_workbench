import React, { useEffect, useRef } from "react";
import { useTheme } from "../../context/ThemeContext";

const HUES = [
  "56, 189, 248",   // cyan
  "99, 102, 241",   // indigo
  "16, 185, 129",   // emerald
  "168, 85, 247",   // violet
];

export default function ParticleField() {
  const canvasRef = useRef(null);
  const { isDark } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    let animId;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const particleCount = Math.min(72, Math.max(36, Math.floor((width * height) / 24000)));

    const particles = Array.from({ length: particleCount }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.42,
      vy: (Math.random() - 0.5) * 0.42,
      baseRadius: Math.random() * 1.8 + 1.1,
      phase: Math.random() * Math.PI * 2,
      speed: 0.015 + Math.random() * 0.02,
      hue: HUES[idx % HUES.length],
    }));

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    window.addEventListener("resize", onResize);

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.phase += p.speed;
        const pulseRadius = p.baseRadius + Math.sin(p.phase) * 0.45;

        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
        if (p.y < 0) p.y = height;
        if (p.y > height) p.y = 0;

        // Soft ambient halo
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1.8, pulseRadius * 2.1), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.hue}, ${isDark ? 0.12 : 0.1})`;
        ctx.fill();

        // Particle dot
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.8, pulseRadius), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.hue}, ${isDark ? 0.65 : 0.48})`;
        ctx.fill();

        // Gentle constellation lines between nearby drifting particles
        for (let j = i + 1; j < particles.length; j += 1) {
          const q = particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const d = Math.hypot(dx, dy);
          if (d < 130) {
            const alpha = (1 - d / 130) * (isDark ? 0.2 : 0.14);
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = `rgba(56, 189, 248, ${alpha})`;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", onResize);
    };
  }, [isDark]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1,
        pointerEvents: "none",
      }}
    />
  );
}
