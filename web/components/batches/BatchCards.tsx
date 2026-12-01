import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { BATCH_SIZE, batchState, batchTitle, money, skippedLine, type BatchCard } from "@/lib/batches";
import css from "./batches.module.css";

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** One card per outreach batch of 100, newest first: state, the "x of 100 numbered, y drafted, z sent" line, bars, and the counts and spend behind a "Counts and spend" fold. */
export function BatchCards({ cards }: { cards: BatchCard[] }) {
  return (
    <div className="grid">
      {cards.map((b) => {
        const s = batchState(b);
        return (
          <Card key={b.batch_no}>
            <h3>{batchTitle(b.batch_no)}</h3>
            <p><StatusBadge kind={s.kind}>{s.state}</StatusBadge></p>
            <p className={css.line}>{s.line}</p>
            <ProgressBar label="Numbered" value={Math.min(b.leads, BATCH_SIZE)} max={BATCH_SIZE} />
            {b.leads >= BATCH_SIZE && (
              <>
                <ProgressBar label="Drafted" value={Math.min(s.drafted, BATCH_SIZE)} max={BATCH_SIZE} />
                <ProgressBar label="Sent" value={Math.min(s.sent, BATCH_SIZE)} max={BATCH_SIZE} />
              </>
            )}
            {b.base > 0 && <p className="muted">{b.base} of the numbered leads are already in this batch outside the OS (Notion). The OS only counts them.</p>}
            {b.skipped > 0 && <p className="muted">{skippedLine(b)}</p>}
            <details className={css.more}>
              <summary>Counts and spend</summary>
              <ul>
                <li>Chosen, waiting for a draft: {b.selected} ({b.approved} approved)</li>
                <li>Draft ready, not sent: {b.drafted}</li>
                <li>Sent: {b.sent}</li>
                <li>Replied: {b.replied}</li>
              </ul>
              <p className="muted">
                Spend recorded against this batch: scraping (Apify) {money(b.apify_usd)}, AI reading and research (Gemini) {money(b.gemini_usd)},
                Hunter {count(b.hunter_credits, "credit")}, Prospeo {count(b.prospeo_credits, "credit")}, Serper {count(b.serper_queries, "query", "queries")}.
              </p>
            </details>
          </Card>
        );
      })}
    </div>
  );
}
