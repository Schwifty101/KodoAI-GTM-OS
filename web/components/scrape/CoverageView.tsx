"use client";

import { useMemo, useState } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { shortDateTime } from "@/lib/batches";
import { coverageTotals, num, searchCoverage, tileStatus } from "@/lib/scrape";
import type { Coverage } from "@/lib/types";
import { Fold } from "./Fold";
import css from "./scrape.module.css";

const AUTO_OPEN_MAX_TILES = 60; // a search that matches more tiles than this leaves the states shut, so typing one letter does not open the whole list

function TileTable({ tiles }: { tiles: Coverage[] }) {
  return (
    <table className="table table-cards">
      <thead><tr><th>Tile</th><th>Status</th><th>Places found</th><th>New leads</th><th>Searches run</th><th>Last scraped</th><th>Note</th></tr></thead>
      <tbody>{tiles.map((c) => {
        const st = tileStatus(c.status);
        return (
          <tr key={c.id}>
            <td data-label="Tile">{c.tile}</td>
            <td data-label="Status"><StatusBadge kind={st.kind}>{st.word}</StatusBadge></td>
            <td data-label="Places found">{c.places_found ?? "n/a"}</td>
            <td data-label="New leads">{c.new_leads ?? "n/a"}</td>
            <td data-label="Searches run">{c.queries_run ?? "n/a"}</td>
            <td data-label="Last scraped">{shortDateTime(c.scraped_at)}</td>
            <td data-label="Note">{c.error ? <span className="err">{c.error}</span> : c.saturated ? "The search hit its limit, so more places may exist." : "n/a"}</td>
          </tr>
        );
      })}</tbody>
    </table>
  );
}

/** Coverage in plain words: counts first, then one fold per state, a fold per metro inside it, and the tiles of a metro when it is open. The search box filters all three levels. */
export function CoverageView({ cov, loaded }: { cov: Coverage[]; loaded: boolean }) {
  const [q, setQ] = useState("");
  const totals = useMemo(() => coverageTotals(cov), [cov]);
  const views = useMemo(() => searchCoverage(cov, q), [cov, q]);
  if (!loaded) return <p className="muted">Loading&hellip;</p>;
  if (!cov.length) return <EmptyState text="No map areas yet. Run seed-coverage in the terminal first." />;

  const searching = q.trim() !== "";
  const matched = views.reduce((s, v) => s + v.metros.reduce((m, x) => m + x.tiles.length, 0), 0);
  const autoOpen = searching && matched <= AUTO_OPEN_MAX_TILES;
  const pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0);
  return (
    <>
      <p>A tile is one map area, such as Brooklyn inside New York. A metro is a city made of one or more tiles. Each scrape run takes the next tiles that have not been scraped.</p>
      <ProgressBar label="Map areas scraped" value={totals.done} max={totals.total} />
      <ProgressBar label="Metros finished" value={totals.metrosFinished} max={totals.metrosTotal} />
      <div className={`grid ${css.stats}`}>
        <StatCard label="Not scraped yet" value={num(totals.pending)} hint={totals.running > 0 ? `${num(totals.running)} running now` : undefined} />
        <StatCard label="Failed" value={num(totals.failed)} />
        <StatCard label="Places found" value={num(totals.places)} hint="Businesses seen on the map" />
        <StatCard label="New leads" value={num(totals.newLeads)} hint="Not seen before" />
      </div>
      {totals.saturated > 0 && <p className="muted">{num(totals.saturated)} {totals.saturated === 1 ? "tile hit" : "tiles hit"} the search limit, so more places may exist there.</p>}

      <Field label="Find a metro, state or tile" hint="For example Katy, TX or Brooklyn">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} />
      </Field>
      {searching && views.length === 0 && <EmptyState text="Nothing matches. Check the spelling, or search for a state code such as TX." />}
      {views.map(({ row, metros }) => (
        <Fold key={`${row.state}:${autoOpen}`} title={row.state} defaultOpen={autoOpen} meta={
          <>
            <span className={`progress-track ${css.mini}`} aria-hidden="true"><span className="progress-fill" style={{ width: `${pct(row.done, row.total)}%` }} /></span>
            <span>{num(row.done)} of {num(row.total)} done</span>
            {row.failed > 0 && <StatusBadge kind="bad">{row.failed} failed</StatusBadge>}
          </>
        }>
          {metros.map(({ metro, tiles }) => (
            <Fold key={`${metro.metro_rank}|${metro.metro}:${autoOpen}`} title={metro.metro} defaultOpen={autoOpen} meta={
              <>
                <span>{metro.done} of {metro.total} done</span>
                {metro.failed > 0 && <StatusBadge kind="bad">{metro.failed} failed</StatusBadge>}
              </>
            }>
              <TileTable tiles={tiles} />
            </Fold>
          ))}
        </Fold>
      ))}
    </>
  );
}
