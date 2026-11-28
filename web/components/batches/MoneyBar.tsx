import { money } from "@/lib/batches";

/**
 * A labelled bar for dollars: "$0.40 of $2.00". The kit's ProgressBar prints bare numbers ("0.4 of 2"), so this uses the kit's bar classes with a money text.
 * `spent` is null while unknown (shows "n/a"). Used by the Batches autopilot card and the Scraping page.
 */
export function MoneyBar({ label, spent, limit }: { label: string; spent: number | null; limit: number }) {
  const pct = spent !== null && limit > 0 ? Math.min(100, Math.max(0, (spent / limit) * 100)) : 0;
  return (
    <div className="progress">
      <div className="progress-head"><span>{label}</span><strong>{spent === null ? "n/a" : money(spent)} of {money(limit)}</strong></div>
      <div className="progress-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={spent ?? 0}>
        <div className="progress-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
