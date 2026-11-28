import { StatusBadge } from "@/components/ui/StatusBadge";
import { Evidence } from "@/components/Evidence";
import { humanize } from "@/lib/labels";
import { shortDate, signalSource } from "@/lib/leadFilters";
import type { Lead } from "@/lib/types";
import css from "./leads.module.css";

/** One lead to approve or skip: who, why it was chosen with its source link, and large buttons. An approved lead gets an Unapprove button instead. */
export function ReviewCard({ lead: l, busy, onApprove, onSkip, onUnapprove }: {
  lead: Lead; busy: boolean; onApprove: () => void; onSkip: () => void; onUnapprove: () => void;
}) {
  const src = signalSource(l.signal);
  return (
    <article className={`card ${css.review}`}>
      <h3>{l.name}</h3>
      <p className="muted">{[l.city, l.state].filter(Boolean).join(", ") || "n/a"}</p>
      <dl className={css.facts}>
        <dt>Owner</dt>
        <dd>{l.owner_name ? `${l.owner_name}${l.owner_title ? `, ${l.owner_title}` : ""}` : "n/a"}</dd>
        <dt>Email</dt>
        <dd>{l.owner_email ?? "n/a"}{l.owner_email && l.email_source && <span className="muted"> (found by {humanize(l.email_source)})</span>}</dd>
      </dl>
      <p className={css.why}><strong>Why chosen:</strong> {l.select_reason?.trim() || "No reason was saved."}</p>
      <p className="muted">{l.signal_led ? "Based on a recent signal." : "No dated signal found; chosen for relevance."}</p>
      {src && (
        <p className={css.source}>
          Source: <a href={src.url} target="_blank" rel="noreferrer" title={src.url}>{src.host}</a>{src.date && <span className="muted"> (dated {shortDate(src.date)})</span>}
        </p>
      )}
      <details className={css.evidenceBox}>
        <summary>See all the evidence</summary>
        <Evidence lead={l} />
      </details>
      <div className={css.actions}>
        {l.approved ? (
          <>
            <StatusBadge kind="ok">Approved</StatusBadge>
            <button type="button" className={css.big} disabled={busy} onClick={onUnapprove}>Unapprove</button>
          </>
        ) : (
          <>
            <button type="button" className={`primary ${css.big}`} disabled={busy} onClick={onApprove}>Approve</button>
            <button type="button" className={`danger ${css.big}`} disabled={busy} onClick={onSkip}>Skip</button>
          </>
        )}
      </div>
    </article>
  );
}
