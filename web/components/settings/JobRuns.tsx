import { StatusBadge } from "@/components/ui/StatusBadge";
import { jobLine } from "@/lib/jobsView";
import type { JobRow } from "@/lib/runnow";

/** The last runs of one job kind: status, when and what it was asked, a short result, and Cancel (while waiting) or Retry (failed or paused), as the old Jobs table offered. */
export function JobRuns({ rows, loaded, busy, onCancel, onRetry }: {
  rows: JobRow[]; loaded: boolean; busy: boolean; onCancel: (id: string) => void; onRetry: (id: string) => void;
}) {
  if (!loaded) return <p className="muted">Loading runs...</p>;
  if (!rows.length) return <p className="muted">No runs yet.</p>;
  return (
    <table className="table table-cards">
      <thead><tr><th>Status</th><th>When</th><th>Result</th><th>Actions</th></tr></thead>
      <tbody>
        {rows.map(jobLine).map((l) => (
          <tr key={l.id}>
            <td data-label="Status"><StatusBadge kind={l.badge}>{l.statusWord}</StatusBadge></td>
            <td data-label="When">{l.when}<br /><span className="muted">{l.detail}</span></td>
            <td data-label="Result">{l.resultBad ? <span className="err">{l.result}</span> : l.result}</td>
            <td data-label="Actions">
              {l.canCancel && <button disabled={busy} onClick={() => onCancel(l.id)}>Cancel</button>}
              {l.canRetry && <button disabled={busy} onClick={() => onRetry(l.id)}>Retry</button>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
