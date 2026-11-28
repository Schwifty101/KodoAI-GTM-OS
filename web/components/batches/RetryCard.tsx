"use client";

import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { jobName } from "@/lib/jobNames";
import type { JobRow } from "@/lib/runnow";
import { argvWords, jobStatusInfo, retryWhy, runPlace, shortDateTime, type RetryRow, type creditState } from "@/lib/batches";

const PROVIDER: Record<string, string> = { hunter: "Hunter", prospeo: "Prospeo" };

/**
 * Retry later: re-runs the owner finders for the leads of a run whose owner is named but whose email was not verified. This is the one paid button on the page:
 * the confirm (in `onRetry`) stays, and each button is greyed with its reason by retryWhy.
 */
export function RetryCard({ retry, titles, credits, jobs, loaded, onRetry }: {
  retry: RetryRow[]; titles: Map<string, string>; credits: ReturnType<typeof creditState>; jobs: JobRow[]; loaded: boolean; onRetry: (batchId: string, n: number) => void;
}) {
  const allBlocked = credits.every((c) => c.blocked);
  const enrich = jobs.filter((j) => j.kind === "enrich").slice(0, 5);
  return (
    <Card title="Retry owners without a verified email">
      <ul>
        {credits.map((c) => (
          <li key={c.provider}>
            {PROVIDER[c.provider] ?? c.provider}: {c.today} of {c.cap} credits used today, {c.month} this month.{" "}
            {c.blocked && <StatusBadge kind="bad">Blocked</StatusBadge>}
          </li>
        ))}
      </ul>
      <p>
        Retry looks again for owners we know by name but could not verify an email for. It spends Hunter and Prospeo credits: a finder costs 1 credit only when it finds an email,
        a Prospeo no-match is free, and no other price is confirmed (docs/spikes/owner_routes.md). It stops by itself when a provider runs out or reaches its daily cap.
        A saved email is never erased. It also picks up leads of that run that are checked but not yet looked up. Nothing runs until you click.
      </p>
      {loaded && retry.filter((r) => r.named > 0).length === 0 && <p className="muted">Nothing to retry: no run has a named owner without a verified email.</p>}
      {retry.map((r) => {
        const why = retryWhy(jobs, r.batch_id, r.named, allBlocked);
        return (
          <p key={r.batch_id}>
            <strong>{titles.get(r.batch_id) ?? runPlace(r.name, r.created_at)}</strong>{" "}
            <button disabled={!!why} onClick={() => onRetry(r.batch_id, r.named)}>Retry later ({r.named} leads)</button>
            {why && <span className="muted"> {why}</span>}
          </p>
        );
      })}
      <h3>Last 5 runs of &ldquo;{jobName("enrich")}&rdquo;</h3>
      {enrich.length === 0 ? <p className="muted">None yet.</p> : (
        <table className="table table-cards">
          <thead><tr><th>When</th><th>What it ran on</th><th>Result</th></tr></thead>
          <tbody>{enrich.map((j) => {
            const ji = jobStatusInfo(j.status);
            return (
              <tr key={j.id}>
                <td data-label="When">{shortDateTime(j.created_at)}</td>
                <td data-label="What it ran on">{argvWords(j.payload?.argv ?? [], titles)}</td>
                <td data-label="Result"><StatusBadge kind={ji.kind}>{ji.word}</StatusBadge>{j.error && <span className="err"> {j.error}</span>}</td>
              </tr>
            );
          })}</tbody>
        </table>
      )}
      <p className="muted">A retry that stops on credits shows its result counts in the Jobs panel of Settings.</p>
    </Card>
  );
}
