import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ExternalLink, Link2 } from "lucide-react";
import { buildAssociateUrl } from "../../utils/associationLink";

const DELAY_MS = 650; // hover this long on a pending ticket before the popup appears
const GRACE_MS = 220; // time allowed to move the mouse from the row onto the popup

/**
 * Hovering a pending ticket row for a moment shows a small "Associate" popup;
 * clicking it opens the pre-filled Zoho Creator form. Usage:
 *   const hover = useHoverAssociate();
 *   <tr {...hover.bind(ticket)}> ... </tr>   and render {hover.popup} once.
 */
export function useHoverAssociate() {
  const [pop, setPop] = useState(null);
  const showTimer = useRef(null);
  const hideTimer = useRef(null);
  const mouse = useRef({ x: 0, y: 0 });

  const clearTimers = () => {
    clearTimeout(showTimer.current);
    clearTimeout(hideTimer.current);
  };

  useEffect(() => clearTimers, []);

  const scheduleHide = useCallback(() => {
    clearTimeout(showTimer.current);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setPop(null), GRACE_MS);
  }, []);

  const bind = useCallback(
    (ticket) => {
      if (!ticket?.__isPending) return {};
      return {
        onMouseEnter: (e) => {
          clearTimers();
          const rect = e.currentTarget.getBoundingClientRect();
          mouse.current = { x: e.clientX, y: e.clientY };
          showTimer.current = setTimeout(() => {
            const width = 210;
            const x = Math.min(Math.max(8, mouse.current.x + 14), window.innerWidth - width - 12);
            const y = Math.min(Math.max(8, rect.top + rect.height / 2 - 20), window.innerHeight - 56);
            setPop({ ticket, x, y });
          }, DELAY_MS);
        },
        onMouseMove: (e) => {
          mouse.current = { x: e.clientX, y: e.clientY };
        },
        onMouseLeave: scheduleHide,
      };
    },
    [scheduleHide]
  );

  const popup = createPortal(
    <AnimatePresence>
      {pop && (
        <motion.a
          key={pop.ticket.ticket_id}
          href={buildAssociateUrl(pop.ticket)}
          target="_blank"
          rel="noopener noreferrer"
          initial={{ opacity: 0, y: 6, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 4, scale: 0.96 }}
          transition={{ duration: 0.14 }}
          onMouseEnter={() => clearTimeout(hideTimer.current)}
          onMouseLeave={scheduleHide}
          onClick={() => setPop(null)}
          title="Open the pre-filled Associate form in Zoho Creator"
          className="aw-btn aw-btn-primary"
          style={{
            position: "fixed",
            left: pop.x,
            top: pop.y,
            zIndex: 100000,
            textDecoration: "none",
            padding: "9px 14px",
            boxShadow: "0 18px 36px -10px var(--brand-glow), var(--shadow-card)",
          }}
        >
          <Link2 size={14} />
          Associate #{pop.ticket.ticket_id}
          <ExternalLink size={13} />
        </motion.a>
      )}
    </AnimatePresence>,
    document.body
  );

  return { bind, popup };
}
