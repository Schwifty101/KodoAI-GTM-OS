import { Section } from "@/components/ui/Section";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Evidence } from "@/components/Evidence";
import { LeadActivity } from "@/components/LeadActivity";
import { humanize, statusKind, statusWord } from "@/lib/labels";
import { batchLabel, vectorWord, whyView } from "@/lib/leadFilters";
import type { Lead } from "@/lib/types";
import css from "./leads.module.css";

const or = (v: string | number | null | undefined) => (v == null || v === "" ? "n/a" : String(v));

/** What the drawer shows for one lead: contact facts, why it was or was not chosen (with the proof), and its activity. */
export function LeadDetail({ lead: l, round, runName }: { lead: Lead; round: number; runName: string }) {
  const why = whyView(l);
  return (
    <>
      <p><StatusBadge kind={statusKind(l.status)}>{statusWord(l.status)}</StatusBadge></p>

      <Section title="Contact" defaultOpen>
        <dl className={css.facts}>
          <dt>Business</dt>
          <dd>{l.name}{l.website && <> <a href={l.website} target="_blank" rel="noreferrer">{l.domain ?? "Open website"}</a></>}</dd>
          <dt>Where</dt>
          <dd>{or([l.city, l.state].filter(Boolean).join(", "))}</dd>
          <dt>Owner</dt>
          <dd>{l.owner_name ? `${l.owner_name}${l.owner_title ? `, ${l.owner_title}` : ""}` : "n/a"}</dd>
          <dt>Owner email</dt>
          <dd>{or(l.owner_email)}{l.owner_email && l.email_source && <span className="muted"> (found by {humanize(l.email_source)})</span>}</dd>
          <dt>Google rating</dt>
          <dd>{l.rating != null ? `${l.rating} stars from ${or(l.review_count)} reviews` : "n/a"}</dd>
          <dt>Angle</dt>
          <dd>{l.vector ? `${vectorWord(l.vector)}, ${l.signal_led ? "led by a recent signal" : "led by relevance, no recent signal"}` : "n/a"}</dd>
          <dt>Outreach batch</dt>
          <dd>{batchLabel(l.batch_no)}</dd>
          <dt>Found in</dt>
          <dd>{or(runName)}</dd>
        </dl>
      </Section>

      <Section title="Why chosen or why not">
        {why.chosen && <p><strong>Why it was chosen:</strong> {why.chosen}</p>}
        {why.notChosen && <p><strong>Why it was not chosen:</strong> {why.notChosen}</p>}
        {why.pending && <p>{why.pending}</p>}
        {!why.chosen && !why.notChosen && !why.pending && <p className="muted">No reason was recorded.</p>}
        <Evidence lead={l} />
      </Section>

      <Section title="Activity">
        <p><strong>Round:</strong> {round > 1 ? `${round}. This business was approached before.` : "1"}</p>
        <LeadActivity leadId={l.id} />
      </Section>
    </>
  );
}
