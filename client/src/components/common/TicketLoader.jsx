import React, { useEffect, useState } from "react";

const STEPS = [
  "Pulling tickets from the queue",
  "Reading developer names",
  "Matching debuggers",
  "Routing to support rotation",
  "Stamping association IDs",
];

/** Ticket-themed loading animation: a ticket gets scanned, matched and stamped. */
export default function TicketLoader({ title = "Loading tickets", compact = false }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setStep((s) => (s + 1) % STEPS.length), 1500);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="tl-wrap" role="status" aria-live="polite" style={compact ? { padding: "12px 8px 0" } : undefined}>
      <div className="tl-stage">
        <div className="tl-ticket">
          <div className="tl-lines">
            <div className="tl-line" />
            <div className="tl-line" />
            <div className="tl-line" />
            <div className="tl-line" />
          </div>
          <div className="tl-perf" />
          <div className="tl-barcode" />
          <div className="tl-beam" />
          <div className="tl-stamp">ASSOCIATED</div>
        </div>
      </div>
      <div className="tl-label">
        {title}
        <span className="tl-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </div>
      <div className="tl-queue" aria-hidden="true" />
      <div className="tl-sub">{STEPS[step]}</div>
    </div>
  );
}
