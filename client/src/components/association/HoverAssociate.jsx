import React from "react";
import { ExternalLink, Link2 } from "lucide-react";
import { buildAssociateUrl } from "../../utils/associationLink";

/**
 * Per-row "Associate" action for pending tickets. Pure CSS reveal (see .aw-row-assoc): it fades in when the
 * row is hovered or keyboard-focused, and is always visible on touch screens and narrow windows.
 * Clicking opens the pre-filled Zoho Creator Associate form.
 */
export default function AssociateChip({ ticket }) {
  if (!ticket?.__isPending) return null;
  return (
    <a
      className="aw-row-assoc"
      href={buildAssociateUrl(ticket)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      title="Open the pre-filled Associate form in Zoho Creator"
    >
      <Link2 size={12} />
      Associate
      <ExternalLink size={11} />
    </a>
  );
}
