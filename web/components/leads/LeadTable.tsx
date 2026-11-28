import { StatusBadge } from "@/components/ui/StatusBadge";
import { statusKind, statusWord } from "@/lib/labels";
import { batchLabel, shortDate } from "@/lib/leadFilters";
import type { Lead } from "@/lib/types";
import css from "./leads.module.css";

/**
 * The one lead table under both tabs. Five columns; the whole row opens the lead's drawer, and the business name is a button so the keyboard can reach it.
 * "Added" is leads.created_at: the table has no updated-at column.
 */
export function LeadTable({ leads, rounds, onOpen }: { leads: Lead[]; rounds: Record<string, number>; onOpen: (lead: Lead) => void }) {
  return (
    <table className="table table-cards">
      <thead><tr><th>Business</th><th>Owner</th><th>Stage</th><th>Batch</th><th>Added</th></tr></thead>
      <tbody>
        {leads.map((l) => (
          <tr key={l.id} className="row" onClick={() => onOpen(l)}>
            <td data-label="Business">
              <button type="button" className={css.nameBtn} onClick={(e) => { e.stopPropagation(); onOpen(l); }}>{l.name}</button>
              {l.domain && <span className={css.small}>{l.domain}</span>}
            </td>
            <td data-label="Owner">
              {l.owner_name ?? <span className="muted">n/a</span>}
              {l.owner_title && <span className={css.small}>{l.owner_title}</span>}
            </td>
            <td data-label="Stage">
              <StatusBadge kind={statusKind(l.status)}>{statusWord(l.status)}</StatusBadge>
              {rounds[l.id] > 1 && <span className={css.small}>Round {rounds[l.id]}</span>}
            </td>
            <td data-label="Batch" className={css.nowrap}>{batchLabel(l.batch_no)}</td>
            <td data-label="Added" className={css.nowrap}>{shortDate(l.created_at)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
