"use client";

import { useState } from "react";
import Link from "next/link";
import { MoneyBar } from "@/components/batches/MoneyBar";
import { Field } from "@/components/ui/Field";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { enqueueJobOnce } from "@/lib/actions";
import { jobStatusInfo, money, shortDateTime } from "@/lib/batches";
import { jobName } from "@/lib/jobNames";
import { runTilesArgv, tileCostNote, walkArgvWords, walkJobOpen } from "@/lib/scrape";
import type { Job, SpendRow } from "@/lib/types";

/**
 * Run now: queue a scrape of the next N tiles. The guards are the old ones: N must be a whole number from 1 to 20, no second walk while one is open,
 * and no click while the Apify daily cap is 0 or reached. The button only queues a job; the worker on the VM runs it.
 */
export function RunNow({ vals, jobs, spend, act }: { vals: Record<string, unknown>; jobs: Job[]; spend: SpendRow | undefined; act: (fn: () => Promise<void>) => void }) {
  const [n, setN] = useState("");
  const today = Number(spend?.usd_today ?? 0), month = Number(spend?.usd_month ?? 0), cap = Number(vals.cap_apify_usd_day);
  const blocked = cap === 0, atCap = !blocked && today >= cap;
  const tiles = n === "" ? Number(vals.walk_tiles_per_run) : Number(n);
  const tilesOk = Number.isInteger(tiles) && tiles >= 1 && tiles <= 20;
  const isOpen = walkJobOpen(jobs);
  const sched = vals.walk_schedule_enabled === true, apOn = vals.autopilot_on === true;
  const shown = tilesOk ? tiles : 1;
  return (
    <>
      <p>
        <StatusBadge kind={sched ? "ok" : "idle"}>{sched ? "Daily schedule on" : "Daily schedule off"}</StatusBadge>{" "}
        <StatusBadge kind={apOn ? "ok" : "idle"}>{apOn ? "Autopilot on" : "Autopilot off"}</StatusBadge>
      </p>
      <p>
        {sched
          ? `The daily schedule scrapes new areas once a day at ${String(vals.walk_hour_utc)}:00 UTC.`
          : "The daily schedule is off. Turn it on under Scrape settings below only when you add Apify credit or the OS is ready for campaigns."}
        {apOn && <> Autopilot can also queue a scrape of new tiles by itself while the open batch has room (see <Link href="/batches">Batches</Link>).</>}
        {" "}Nothing else scrapes by itself: a button queues a job and the worker on the VM runs it.
      </p>

      <Field label="How many tiles to scrape now" hint="A whole number from 1 to 20." error={tilesOk ? undefined : "Tiles must be a whole number from 1 to 20."}>
        <input type="number" min={1} max={20} step={1} value={n === "" ? String(vals.walk_tiles_per_run) : n} onChange={(e) => setN(e.target.value)} />
      </Field>
      <div className="bar">
        <button className="primary" disabled={!tilesOk || isOpen || blocked || atCap}
          onClick={() => act(() => enqueueJobOnce("walk", runTilesArgv(tiles)))}>Run {tilesOk ? tiles : "N"} {tiles === 1 ? "tile" : "tiles"} now</button>
      </div>
      <p>{shown === 1 ? "One tile costs" : `${shown} tiles cost`} about {tileCostNote(shown)} of Apify credit. The daily Apify cap stops the job when it is reached.</p>
      {isOpen && <p className="muted">A scrape job is already queued or running.</p>}
      {(blocked || atCap) && <p className="err">Apify is {blocked ? "blocked (its daily cap is 0)" : "at its daily cap"}: the worker would pause the job. Raise the cap in Settings first.</p>}

      {blocked ? <p><StatusBadge kind="bad">Blocked</StatusBadge> The daily Apify cap is 0.</p> : <MoneyBar label="Apify spent today" spent={today} limit={cap} />}
      <p className="muted">Apify spent this month: {money(month)}.</p>

      <h3>Last 5 scrape jobs</h3>
      {jobs.length === 0 ? <p className="muted">No scrape jobs yet.</p> : (
        <table className="table table-cards">
          <thead><tr><th>When</th><th>What</th><th>Result</th></tr></thead>
          <tbody>{jobs.slice(0, 5).map((j) => {
            const ji = jobStatusInfo(j.status);
            return (
              <tr key={j.id}>
                <td data-label="When">{shortDateTime(j.created_at)}</td>
                <td data-label="What">{jobName(j.kind)}: {walkArgvWords(j.payload.argv ?? [])}</td>
                <td data-label="Result"><StatusBadge kind={ji.kind}>{ji.word}</StatusBadge>{j.error && <span className="err"> {j.error}</span>}</td>
              </tr>
            );
          })}</tbody>
        </table>
      )}
    </>
  );
}
