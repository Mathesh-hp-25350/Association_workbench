import React from "react";
import { motion } from "framer-motion";
import { cardVariants } from "../../animations/variants";

export default function GlassCard({
  children,
  className = "",
  hover = false,
  style = {},
  onClick,
  animate = true,
}) {
  const classes = `glass-card ${hover ? "glass-card-hover" : ""} ${className}`.trim();

  if (!animate) {
    return (
      <div className={classes} style={style} onClick={onClick}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      variants={cardVariants}
      whileHover={hover ? { y: -2 } : undefined}
      whileTap={onClick ? { scale: 0.992 } : undefined}
      transition={{ type: "spring", stiffness: 360, damping: 24 }}
      className={classes}
      style={style}
      onClick={onClick}
    >
      {children}
    </motion.div>
  );
}
