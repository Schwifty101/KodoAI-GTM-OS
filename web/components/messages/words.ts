// Plain words for the message pages (Drafts, Send, Replies, Outreach). Display only: database values never change.
import { humanize, type BadgeKind } from "../../lib/labels";

/** Badge kind and word for a touch status (touches.status). Unknown values show the raw text with underscores as spaces. */
export function touchBadge(status: string): { kind: BadgeKind; word: string } {
  switch (status) {
    case "drafted": return { kind: "wait", word: "Ready to review" };
    case "edited": return { kind: "wait", word: "Checking your edit" };
    case "held": return { kind: "warn", word: "Held" };
    case "approved": return { kind: "ok", word: "Approved" };
    case "scheduled": return { kind: "ok", word: "Scheduled" };
    case "sending": return { kind: "wait", word: "Sending now" };
    case "sent": return { kind: "ok", word: "Sent" };
    case "cancelled": return { kind: "idle", word: "Skipped" };
    default: return { kind: "idle", word: humanize(status) };
  }
}

/** The email angle (leads.vector) in sentence case: "conversion_recovery" becomes "Conversion recovery". */
export function vectorWord(vector: string | null | undefined): string {
  if (!vector) return "No angle";
  const s = humanize(vector);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** leads.signal_led in plain words: a signal-led email opens on a dated event with a source, a relevance-led one on why the clinic fits (gtm/select.py). */
export const laneWord = (signalLed: boolean): string => (signalLed ? "Written around a recent event" : "Written around why it is relevant");
