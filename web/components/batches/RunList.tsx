"use client";

import { EmptyState } from "@/components/ui/EmptyState";
import { Section } from "@/components/ui/Section";
import type { JobRow } from "@/lib/runnow";
import type { BatchMetrics } from "@/lib/types";
import { money, type RetryRow } from "@/lib/batches";
import { IntakeSteps } from "./IntakeSteps";
import css from "./batches.module.css";

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The scrape and import runs, newest first, one collapsed block each: counts on the line, the pipeline steps inside. Empty runs stay behind the toggle. */
export function RunList({ shown, titles, named, jobs, caps, emptyRuns, showEmpty, onToggleEmpty, onErr, onQueued }: {
  shown: BatchMetrics[]; titles: Map<string, string>; named: Map<string, RetryRow>; jobs: JobRow[]; caps: string;
  emptyRuns: number; showEmpty: boolean; onToggleEmpty: () => void; onErr: (m: string) => void; onQueued: () => void;
}) {
  return (
    <>
      <p>Each run is one scrape of one map area, or one import of the Google Sheet. Open a run to move its leads along, one step at a time. A step stays off until the step before it has finished for that run.</p>
      {shown.length === 0 ? <EmptyState text="No runs with leads yet. A run appears here after a scrape or a sheet import." /> : shown.map((r) => {
        const title = titles.get(r.batch_id) ?? r.name, c = named.get(r.batch_id);
        return (
          <Section key={r.batch_id} title={title} count={`${r.scraped} found`}>
            <p>{r.scraped} found, {r.cleaned} checked, {r.enriched} owners found.</p>
            <p className="muted">
              Scraping cost {money(Number(r.apify_usd))}. Hunter used {count(Number(r.hunter_credits), "credit")}.
              {" "}{c?.named ?? 0} {(c?.named ?? 0) === 1 ? "owner is" : "owners are"} named but {(c?.named ?? 0) === 1 ? "has" : "have"} no verified email{c && c.unnamed > 0 ? `; ${c.unnamed} had no owner found (parked)` : ""}.
            </p>
            <IntakeSteps run={r} label={title} jobs={jobs} caps={caps} onErr={onErr} onQueued={onQueued} />
          </Section>
        );
      })}
      {emptyRuns > 0 && (
        <p className={css.toggle}>
          <button onClick={onToggleEmpty}>{showEmpty ? "Hide" : "Show"} {count(emptyRuns, "empty run")}</button>
          <span className="muted"> An empty run has no leads and no jobs.</span>
        </p>
      )}
    </>
  );
}
