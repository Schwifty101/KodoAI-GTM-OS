import type { Lead } from "@/lib/types";
import { hostOf, shortDate } from "@/lib/leadFilters";

/** The proof behind a lead: what was seen, where, and the exact quote. Shown next to every model summary. */
export function Evidence({ lead }: { lead: Lead }) {
  const s = lead.signal;
  if (!s) return <p className="muted">No signal search has run for this lead yet.</p>;
  const item = (label: string, e: SignalItem) =>
    e ? (
      <div className="evidence">
        <h4>{label}</h4>
        <p>{e.text}</p>
        {e.date && <p className="muted">Dated {shortDate(e.date)}</p>}
        <blockquote>“{e.quote}”</blockquote>
        <p><a href={e.url} target="_blank" rel="noreferrer" title={e.url}>Open the source page ({hostOf(e.url)})</a></p>
      </div>
    ) : (
      <div className="evidence"><h4>{label}</h4><p className="muted">None found.</p></div>
    );
  return (
    <div>
      {item("Recent signal", s.current_signal)}
      {item("Relevant handoff", s.relevant_handoff)}
      {s.likely_objective && <p><strong>Likely objective</strong> (our inference): {s.likely_objective}</p>}
      {s.reason_to_respond && <p><strong>Reason to respond:</strong> {s.reason_to_respond}</p>}
      {s.platform && s.platform !== "none" && <p><strong>Booking platform seen:</strong> {s.platform}</p>}
    </div>
  );
}
type SignalItem = NonNullable<Lead["signal"]>["current_signal"];
