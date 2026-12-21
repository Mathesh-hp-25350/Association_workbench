import React from "react";

/** Brand mark: a ticket stub with punch notches and a tear line. */
export default function TicketMark({ size = 20, color = "#fff" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3 6.5A1.5 1.5 0 0 1 4.5 5h15A1.5 1.5 0 0 1 21 6.5V9a2.5 2.5 0 0 0 0 5v3.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5V14a2.5 2.5 0 0 0 0-5V6.5Z"
        stroke={color}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M15 6.5v2M15 11v2M15 15.5v2" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M7 10h4M7 13.5h2.5" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
