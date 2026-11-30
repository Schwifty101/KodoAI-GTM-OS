import { rejectReason } from "@/lib/labels";
import { shortDate } from "@/lib/leadFilters";
import type { Lead } from "@/lib/types";
import css from "./leads.module.css";

/** The Rejected tab's table: why each lead was dropped, in plain words (labels.ts rejectReason). The whole row opens the lead's drawer. */
export function RejectedTable({ leads, onOpen }: { leads: Lead[]; onOpen: (lead: Lead) => void }) {
  return (
    <table className="table table-cards">
      <thead><tr><th>Business</th><th>Why it was rejected</th><th>Where</th><th>Added</th></tr></thead>
      <tbody>
        {leads.map((l) => (
          <tr key={l.id} className="row" onClick={() => onOpen(l)}>
            <td data-label="Business">
              <button type="button" className={css.nameBtn} onClick={(e) => { e.stopPropagation(); onOpen(l); }}>{l.name}</button>
              {l.domain && <span className={css.small}>{l.domain}</span>}
            </td>
            <td data-label="Why it was rejected">{rejectReason(l.reject_reason)}</td>
            <td data-label="Where">{[l.city, l.state].filter(Boolean).join(", ") || <span className="muted">n/a</span>}</td>
            <td data-label="Added" className={css.nowrap}>{shortDate(l.created_at)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
