"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BarChartBox, LineChartBox, StackedBarBox } from "@/components/ui/Charts";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { PageHeader } from "@/components/ui/PageHeader";
import { Section } from "@/components/ui/Section";
import { StatCard } from "@/components/ui/StatCard";
import { supabase } from "@/lib/supabase";
import { fetchAll } from "@/lib/fetchAll";
import { useRequireSession } from "@/lib/useRequireSession";
import { useSettings } from "@/lib/useSettings";
import { batchBase, fillLabel, loadBatchNos, type BatchNoRow } from "@/lib/batches";
import { COLS, DASH_LEAD_SELECT, batchLabel, costRows, dashboardRows, pct, type DashLead, type Funnel } from "@/lib/dashboard";
import type { BatchMetrics } from "@/lib/types";
import {
  addSpend, allocateSpend, batchRows, bouncesBySource, byMailHost, byAngle, byOpener, hint0017, historyRows, isTestLead, isTestRun, perUnit, previousRange, pricedUsd, scrapingDays, spendFrom, undatedCounts, whereLeadsDie,
  type CostDay, type Grain, type HistoryRow, type LeadRow, type Prices, type Spend, type TileRow, type TouchRow,
} from "@/lib/metrics";
import { batchFunnelChart, chartMoney, costBars, dieRows, historyChart, metricsHeader, providerBars, providerLabel, unpricedText } from "@/lib/metricsCharts";
import { loadMetricsData, loadTiles } from "@/lib/metricsData";
import { openerLabel } from "@/lib/openers";
import { loadHistoryData } from "@/lib/historyData";
import { earlierBatches, longDate, type LedgerRow } from "@/lib/historyRows";
import { defaultFrom, kOf, money, spendText } from "@/lib/metricsFormat";

type Counts = Record<string, number>;

// The scrape-run table (one row per run, from the batch_metrics view). Kept as detail.
const STAGES: { key: string; label: string; hint: string }[] = [
  { key: "scraped", label: "Scraped", hint: "places from Google Maps" },
  { key: "cleaned", label: "Kept", hint: "passed the cleaning rules" },
  { key: "enriched", label: "Verified email", hint: "named decision-maker, verified address" },
  { key: "signalled", label: "Judged", hint: "evidence pass ran" },
  { key: "signal_led", label: "Dated signal", hint: "a current, sourced signal" },
  { key: "drafted", label: "Drafted", hint: "Touch 1 in Gmail Drafts" },
  { key: "sent", label: "Sent", hint: "Touch 1 sent" },
  { key: "bounced", label: "Bounced", hint: "" },
  { key: "replied", label: "Replied", hint: "any real reply, incl. opt-outs" },
  { key: "positive", label: "Positive", hint: "marked by you, or booked" },
  { key: "booked", label: "Booked", hint: "marked by you" },
];
const num = (n: number | null) => (n == null ? "n/a" : Number(n).toFixed(2));
const today = () => new Date().toISOString().slice(0, 10);
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const H_COLS = ["scraped", "owners", "touch1", "followups", "bounces", "replies", "booked"] as const;
const H_LABELS = ["Scraped", "Verified owners", "Touch 1 sent", "Follow-ups sent", "Bounces", "Replies", "Booked"];
const total = (rows: HistoryRow[]): HistoryRow => rows.reduce((a, r) => {
  for (const k of H_COLS) a[k] += r[k];
  a.spend = addSpend(a.spend, r.spend);
  return a;
}, { start: "", scraped: 0, owners: 0, touch1: 0, followups: 0, bounces: 0, replies: 0, booked: 0, spend: {} } as HistoryRow);
type Data = { leads: LeadRow[]; touches: TouchRow[]; costs: CostDay[] };
const plural = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
const GRAINS: { value: Grain; label: string }[] = [
  { value: "day", label: "Day" }, { value: "week", label: "Week (starts Monday)" }, { value: "month", label: "Month" }, { value: "quarter", label: "Quarter" },
];

function Cells({ row }: { row: Counts }) {
  return (
    <>
      {STAGES.map((s, i) => {
        const v = row[s.key];
        const prev = i === 0 ? 0 : row[STAGES[i - 1].key];
        return (
          <td key={s.key} data-label={s.label}>
            {v}
            {prev ? <span className="muted"> {Math.round((100 * v) / prev)}%</span> : null}
          </td>
        );
      })}
    </>
  );
}

function FunnelCells({ f }: { f: Funnel }) {
  return (
    <>
      {COLS.map((c) => {
        const p = c.of ? pct(f[c.key], f[c.of]) : null;
        return <td key={c.key} data-label={c.label}>{f[c.key]}{p && <span className="muted"> {p}</span>}</td>;
      })}
    </>
  );
}

export default function Metrics() {
  const ready = useRequireSession();
  const { vals } = useSettings(ready);
  const [leads, setLeads] = useState<DashLead[]>([]);
  const [nos, setNos] = useState<BatchNoRow[]>([]);
  const [rows, setRows] = useState<BatchMetrics[]>([]);
  const [data, setData] = useState<Data>({ leads: [], touches: [], costs: [] });
  const [err, setErr] = useState("");
  const [mErr, setMErr] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [mLoaded, setMLoaded] = useState(false);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [hErr, setHErr] = useState("");
  const [hLoaded, setHLoaded] = useState(false);
  const [grain, setGrain] = useState<Grain>("week");
  const [to, setTo] = useState(today);
  const [from, setFrom] = useState(() => defaultFrom("week", today()));
  const [angleBatch, setAngleBatch] = useState("");

  useEffect(() => {
    if (!ready) return;
    Promise.all([
      fetchAll<DashLead>((f, t) => supabase.from("leads").select(DASH_LEAD_SELECT).order("id").range(f, t)),
      loadBatchNos(),
      supabase.from("batch_metrics").select("*").order("created_at", { ascending: false }),
    ]).then(([l, n, m]) => {
      if (m.error) throw new Error(m.error.message);
      setLeads(l); setNos(n); setRows((m.data ?? []) as unknown as BatchMetrics[]);
    }).catch((e) => setErr(hint0017((e as Error).message))).finally(() => setLoaded(true));
  }, [ready]);

  // Separate from the funnel load so the funnel still shows while migration 0017 is not applied.
  useEffect(() => {
    if (!ready) return;
    loadMetricsData().then(setData).catch((e) => setMErr(hint0017((e as Error).message))).finally(() => setMLoaded(true));
  }, [ready]);

  // Its own load too: the OS tables above still show if the contact history table is missing or slow.
  useEffect(() => {
    if (!ready) return;
    loadHistoryData().then(setLedger).catch((e) => setHErr((e as Error).message)).finally(() => setHLoaded(true));
  }, [ready]);

  const [tiles, setTiles] = useState<TileRow[]>([]);
  useEffect(() => {
    if (!ready) return;
    loadTiles().then(setTiles).catch(() => setTiles([]));
  }, [ready]);
  const scrapeDays = useMemo(() => scrapingDays({ leads: data.leads, costs: data.costs, tiles, from: defaultFrom("day", today()), to: today() }).reverse(), [data, tiles]);

  const earlier = useMemo(() => earlierBatches(ledger), [ledger]);
  const d = useMemo(() => dashboardRows(leads.filter((l) => !isTestLead(l.place_id ?? ""))), [leads]);
  const cost = useMemo(() => costRows(d.batches, nos), [d, nos]);
  const alloc = useMemo(() => allocateSpend(data.costs, data.leads), [data]);
  const rangeOk = isDate(from) && isDate(to) && from <= to;
  const hist = useMemo(() => {
    if (!rangeOk) return null;
    const prev = previousRange(from, to);
    return { prev, rows: historyRows({ ...data, grain, from, to }), prevRows: historyRows({ ...data, grain, from: prev.from, to: prev.to }) };
  }, [data, grain, from, to, rangeOk]);
  if (!ready) return null;

  const base = batchBase(vals.batch_base);
  const prices: Prices = {
    hunter: Number(vals.price_hunter_usd_per_credit) || 0,
    prospeo: Number(vals.price_prospeo_usd_per_credit) || 0,
    serper: Number(vals.price_serper_usd_per_credit) || 0,
  };
  const sp = (s: Spend | null) => spendText(s, prices);
  const bRows = batchRows(data.leads, data.touches, alloc, base);
  const batchNos = [...new Set(data.leads.flatMap((l) => (l.batch_no == null ? [] : [l.batch_no])))].sort((a, b) => b - a);
  const batchFilter = angleBatch === "" ? undefined : Number(angleBatch);
  const angles = byAngle(data.leads, data.touches, batchFilter);
  const openers = byOpener(data.leads, data.touches, batchFilter);
  const bySource = bouncesBySource(data.leads, data.touches);
  const hosts = byMailHost(data.leads, data.touches);
  const dies = whereLeadsDie(data.leads);
  const undated = undatedCounts(data.touches, data.leads);
  const inRange = rangeOk ? spendFrom(data.costs.filter((c) => c.day.slice(0, 10) >= from && c.day.slice(0, 10) <= to)) : {};
  const providers = Object.entries(inRange).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const buckets: [string, Spend][] = [
    ["Allocated to numbered batches", [...alloc.byBatchNo.values()].reduce(addSpend, {} as Spend)],
    ["Allocated to verified owners not yet in a batch", alloc.notNumbered],
    ["Not allocated: run has no verified owner yet", alloc.noOwners],
    ["No batch or lead", alloc.unattributed],
  ];
  const bucketSum = buckets.reduce((a, [, s]) => addSpend(a, s), {} as Spend);
  const pickGrain = (g: Grain) => { setGrain(g); if (isDate(to)) setFrom(defaultFrom(g, to)); };
  const hCells = (r: HistoryRow) => (
    <>
      {H_COLS.map((k, i) => <td key={k} data-label={H_LABELS[i]}>{r[k]}</td>)}
      <td data-label="Spend">{sp(r.spend)}</td>
      <td data-label="Cost per verified owner (approximate)">{sp(perUnit(r.spend, r.owners))}</td>
    </>
  );

  const runs = rows.filter((r) => r.scraped > 0 && !isTestRun(r.name)); // TEST and REHEARSAL runs never count
  const counts = (r: BatchMetrics) => r as unknown as Counts;
  const all: Counts = Object.fromEntries(STAGES.map((s) => [s.key, runs.reduce((a, r) => a + Number(counts(r)[s.key] ?? 0), 0)]));
  const otherText = Object.entries(d.other).sort((a, b) => b[1] - a[1]).map(([s, n]) => `${n} ${s}`).join(", ");

  // Charts
  const allSpend = spendFrom(data.costs);
  const spendValue = mErr ? "n/a" : chartMoney(pricedUsd(allSpend, prices));
  const spendNote = mErr ? undefined : unpricedText(allSpend, prices).join(", ");
  const everLoaded = loaded && mLoaded;
  const header = metricsHeader(everLoaded && !err ? { sent: d.all.sent, replied: d.all.replied, spend: spendValue } : null);
  const bf = batchFunnelChart(d.batches);
  const cb = costBars(bRows, prices);
  const pb = providerBars(inRange, prices);
  const hc = hist && historyChart(hist.rows, grain);
  const hTotal = hist && total(hist.rows);
  const dr = dieRows(dies);
  const batchCredits = bRows.map((b) => ({ name: batchLabel(b.batch_no), credits: unpricedText(b.spend, prices) })).filter((b) => b.credits.length > 0);

  return (
    <>
      <PageHeader
        title="Metrics"
        summary={err ? "Some numbers could not be loaded." : header.summary}
        next={err ? undefined : header.next}
      />
      {mErr && <p className="err">{mErr}</p>}
      {err && <p className="err">{err}</p>}
      {!everLoaded && !err && <p className="muted">Loading…</p>}

      {everLoaded && !err && (
        <div className="grid">
          <StatCard label="First emails sent" value={d.all.sent} hint={d.all.sent > 0 ? `of ${d.all.drafted} drafts written` : "Nothing sent yet"} />
          <StatCard label="Replies" value={d.all.replied} hint={d.all.sent > 0 ? `of ${d.all.sent} sent` : "Nothing sent yet"} />
          <StatCard label="Spend recorded" value={spendValue} hint={spendNote ? `Not priced: ${spendNote}` : "All time, in priced dollars"} />
        </div>
      )}

      <h2>Batches</h2>
      {d.batches.length === 0 ? (
        loaded && !err && <EmptyState text="No batch numbers yet. A lead gets a batch number when it is chosen." action={<Link className="btn" href="/batches">Open Batches</Link>} />
      ) : (
        <>
          <StackedBarBox title="Where each batch stands" summary={bf.summary} rows={bf.rows} series={bf.series} />
          <p className="muted">
            Only leads the OS numbered are counted: a batch also holds leads from Notion, and those are not here.
            {bf.hidden > 0 && ` The newest 4 batches are drawn; ${plural(bf.hidden, "older batch is", "older batches are")} in Details.`}
          </p>
        </>
      )}
      {Object.entries(base).map(([n, b]) => {
        const r = d.batches.find((x) => x.batch_no === Number(n));
        return (
          <p className="muted" key={n}>
            {batchLabel(Number(n))} also holds {b} leads outside the OS (Notion). They are not in these numbers{r && `; counting them the batch is ${fillLabel({ leads: r.f.leads }, b)}`}.
          </p>
        );
      })}

      <Section title="Earlier batches (before the OS)" count={hLoaded && !hErr ? earlier.batches.length : undefined}>
        <p>Batch 01, 02 and 03 were mailed from Notion before this app existed. Each person is counted once, from the contact history on file.</p>
        {hErr && <p className="err">Earlier batches could not be loaded: {hErr}</p>}
        {!hLoaded && <p className="muted">Loading…</p>}
        {hLoaded && !hErr && earlier.batches.length === 0 && <EmptyState text="No earlier batches are on file yet. They appear here once the Notion history is loaded into the contact history." />}
        {earlier.batches.length > 0 && (
          <>
            <table className="table table-cards">
              <thead>
                <tr>
                  <th>Batch</th><th>Contacted</th><th>No reply or out of office</th><th>Replied</th><th>Bounced</th><th>Do not contact</th>
                  {earlier.batches.some((b) => b.other > 0) && <th>Other</th>}
                  <th>Last send</th>
                </tr>
              </thead>
              <tbody>
                {earlier.batches.map((b) => (
                  <tr key={b.batchNo}>
                    <td data-label="Batch">{b.label}</td>
                    <td data-label="Contacted">{b.contacted}</td>
                    <td data-label="No reply or out of office">{b.noReply}</td>
                    <td data-label="Replied">{b.replied}<span className="muted"> {pct(b.replied, b.contacted) ?? "n/a"}</span></td>
                    <td data-label="Bounced">{b.bounced}<span className="muted"> {pct(b.bounced, b.contacted) ?? "n/a"}</span></td>
                    <td data-label="Do not contact">{b.doNotContact}</td>
                    {earlier.batches.some((x) => x.other > 0) && <td data-label="Other">{b.other}</td>}
                    <td data-label="Last send">{longDate(b.lastSentOn)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="muted">
              Counts are what the Notion tracker recorded. The small percentage is the share of contacted. Do not contact also holds some people who bounced or said no, so Bounced and Replied can be lower than the tracker shows.
            </p>
            <p className="muted">Last send is the latest date on file. Where follow-up dates were not logged it is the first email plus 7 days, so the real date can be earlier.</p>
            {earlier.batches.filter((b) => d.batches.some((x) => x.batch_no === b.batchNo)).map((b) => (
              <p className="muted" key={b.batchNo}>{batchLabel(b.batchNo)} also has leads the OS numbered (see above). They are counted there, not in this row, and the two are never added together.</p>
            ))}
          </>
        )}
        {earlier.unlabelled > 0 && <p className="muted">{plural(earlier.unlabelled, "Notion contact has", "Notion contacts have")} no batch name and {earlier.unlabelled === 1 ? "is" : "are"} not in the rows above.</p>}
        {earlier.sheet > 0 && (
          <p><strong>Sheet contacts with no batch (dates are placeholders):</strong> {earlier.sheet}. The sheet marked them as already mailed but holds no batch or send date. They are not in the rows above.</p>
        )}
      </Section>

      <h2>Money</h2>
      {mLoaded && !mErr && bRows.length === 0 && <p className="muted">No batch numbers yet, so no cost per batch.</p>}
      {bRows.length >= 2 && (
        <>
          <BarChartBox
            title="Cost per batch" summary={`Spend allocated to each batch: ${cb.map((r) => `${r.name} ${chartMoney(r.value)}`).join(", ")}.`}
            rows={cb} format={chartMoney} valueLabel="Spend (US dollars)"
          />
          {batchCredits.map((b) => <p className="muted" key={b.name}>{b.name} also used {b.credits.join(", ")} (no price set).</p>)}
        </>
      )}
      {bRows.length === 1 && (
        <p>{batchLabel(bRows[0].batch_no)} has cost {chartMoney(cb[0].value)} so far{batchCredits[0] ? `, plus ${batchCredits[0].credits.join(", ")} (no price set)` : ""}.</p>
      )}
      {bRows.length > 0 && <p className="muted">Each scrape run's spend is split equally over its verified owners, so these numbers move while owners are still being found.</p>}

      {!rangeOk ? <p className="muted">Pick a valid date range under History to see spend by provider.</p>
        : pb.rows.length >= 2 ? (
          <BarChartBox
            title={`Spend by provider, ${from} to ${to}`} summary={`Spend by provider in this range: ${pb.rows.map((r) => `${r.name} ${chartMoney(r.value)}`).join(", ")}.`}
            rows={pb.rows} format={chartMoney} valueLabel="Spend (US dollars)"
          />
        ) : pb.rows.length === 1 ? <p>In {from} to {to} only {pb.rows[0].name} spent anything: {chartMoney(pb.rows[0].value)}.</p>
          : mLoaded && !mErr && <p className="muted">No spend recorded from {from} to {to}.</p>}
      {rangeOk && pb.unpriced.length > 0 && <p className="muted">Not in the bars because no price is set (see Settings): {pb.unpriced.join(", ")}. The dates come from History below.</p>}

      <h2>History</h2>
      <div className="bar">
        <Field label="Group by">
          <select value={grain} onChange={(e) => pickGrain(e.target.value as Grain)}>
            {GRAINS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
          </select>
        </Field>
        <Field label="From"><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
      </div>
      {!rangeOk && <p className="err">Pick a from date on or before the to date.</p>}
      {hc && hTotal && (
        <LineChartBox
          title={`What happened each ${grain}`}
          summary={`From ${from} to ${to}: ${plural(hTotal.scraped, "lead", "leads")} found, ${hTotal.owners} with an owner and email, ${plural(hTotal.touch1, "first email", "first emails")} sent, ${plural(hTotal.replies, "reply", "replies")}.`}
          rows={hc.rows} series={hc.series}
        />
      )}
      <p className="muted">Dates on this page are UTC. Leads count on the day they were found, emails on the day sent, bounces and replies on the day they came in.</p>
      {(undated.bounces + undated.replies > 0 || undated.booked > 0) && (
        <p className="muted">{undated.bounces + undated.replies} outcomes and {undated.booked} bookings have no date: recorded before migration 0017.</p>
      )}

      <h2>Where leads die</h2>
      {dr.rows.length >= 2 ? (
        <>
          <BarChartBox
            title="Leads dropped, by reason" summary={`Leads dropped, most common first: ${dr.rows.slice(0, 3).map((r) => `${r.name} ${r.value}`).join(", ")}${dr.rows.length > 3 ? " and more" : ""}.`}
            rows={dr.rows} valueLabel="Leads"
          />
          <ul>
            {dr.notes.map((r) => <li key={r.name}><strong>{r.name}</strong>: {r.sentence}</li>)}
          </ul>
        </>
      ) : dr.rows.length === 1 ? <p><strong>{dr.rows[0].value}</strong> leads dropped, all for one reason. {dr.notes[0].sentence}</p>
        : mLoaded && !mErr && <p className="muted">No leads have been dropped yet.</p>}

      <h2>Angles</h2>
      <Field label="Batch">
        <select value={angleBatch} onChange={(e) => setAngleBatch(e.target.value)}>
          <option value="">All numbered leads</option>
          {batchNos.map((n) => <option key={n} value={n}>{batchLabel(n)}</option>)}
        </select>
      </Field>
      {angles.length > 0 && (
        <table className="table table-cards">
          <thead>
            <tr><th>Vector</th><th>Lane</th><th>Leads</th><th>Sent</th><th>Bounced</th><th>Replied</th><th>Positive</th><th>Booked</th></tr>
          </thead>
          <tbody>
            {angles.map((a) => (
              <tr key={`${a.vector}|${a.lane}`}>
                <td data-label="Vector">{a.vector}</td><td data-label="Lane">{a.lane}</td><td data-label="Leads">{a.leads}</td><td data-label="Sent">{kOf(a.sent, a.leads)}</td>
                <td data-label="Bounced">{kOf(a.bounced, a.sent)}</td><td data-label="Replied">{kOf(a.replied, a.delivered)}</td>
                <td data-label="Positive">{kOf(a.positive, a.delivered)}</td><td data-label="Booked">{kOf(a.booked, a.delivered)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {mLoaded && !mErr && angles.length === 0 && <p className="muted">No numbered leads yet.</p>}

      <h2>By opener</h2>
      <p className="muted">The batch filter above also applies here.</p>
      {openers.length > 0 && (
        <>
          <table className="table table-cards">
            <thead>
              <tr><th>Opener</th><th>Round</th><th>Leads</th><th>Sent</th><th>Bounced</th><th>Replied</th><th>Positive</th><th>Booked</th></tr>
            </thead>
            <tbody>
              {openers.map((o) => (
                <tr key={`${o.round}|${o.opener}`}>
                  <td data-label="Opener">{openerLabel(o.opener)}</td><td data-label="Round">Round {o.round}</td><td data-label="Leads">{o.leads}</td><td data-label="Sent">{kOf(o.sent, o.leads)}</td>
                  <td data-label="Bounced">{kOf(o.bounced, o.sent)}</td><td data-label="Replied">{kOf(o.replied, o.delivered)}</td>
                  <td data-label="Positive">{kOf(o.positive, o.delivered)}</td><td data-label="Booked">{kOf(o.booked, o.delivered)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted">Small numbers: judge by what replies say, not only by counts.</p>
        </>
      )}
      {mLoaded && !mErr && openers.length === 0 && <p className="muted">No first emails have been sent yet, so there is nothing to compare.</p>}

      <h2>By receiving mail host</h2>
      <p className="muted">Google or Microsoft mail host of the address, over every first email sent. Microsoft mailboxes may filter our mail to Junk, so compare replies here before judging an opener. The batch filter does not apply.</p>
      {hosts.length > 0 && (
        <table className="table table-cards">
          <thead>
            <tr><th>Host</th><th>Sent</th><th>Bounced</th><th>Replied</th></tr>
          </thead>
          <tbody>
            {hosts.map((r) => (
              <tr key={r.host}>
                <td data-label="Host">{r.host}</td><td data-label="Sent">{r.sent}</td><td data-label="Bounced">{kOf(r.bounced, r.sent)}</td><td data-label="Replied">{kOf(r.replied, r.sent)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2>Bounces by source</h2>
      <p className="muted">How the address was found, over every first email sent. The batch filter does not apply here.</p>
      {bySource.length > 0 && (
        <table className="table table-cards">
          <thead>
            <tr><th>Source</th><th>Sent</th><th>Bounced</th></tr>
          </thead>
          <tbody>
            {bySource.map((r) => (
              <tr key={r.source}>
                <td data-label="Source">{r.source}</td><td data-label="Sent">{r.sent}</td><td data-label="Bounced">{kOf(r.bounced, r.sent)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {mLoaded && !mErr && bySource.length === 0 && <p className="muted">No first emails have been sent yet.</p>}

      <h2>All the numbers</h2>
      <Section title="Details">
        <p className="muted">
          The tables behind the charts. Batches count leads whose Touch 1 was sent; history counts events by their own dates. All dates are UTC.
        </p>

        <h3>Batches of 100</h3>
        <table className="table table-cards">
          <thead>
            <tr>
              <th>Batch</th><th>Fill</th><th>Sent</th>
              <th title="bounced of sent">Bounced</th>
              <th title="of delivered (sent minus bounced)">Replied</th>
              <th title="of delivered">Positive</th>
              <th title="of delivered">Booked</th>
              <th title="each scrape run's spend split equally over its verified owners">Allocated spend</th>
              <th>Cost per verified owner</th>
              <th>Cost per reply</th>
            </tr>
          </thead>
          <tbody>
            {bRows.map((b) => (
              <tr key={b.batch_no}>
                <td data-label="Batch">{batchLabel(b.batch_no)}</td>
                <td data-label="Fill">{fillLabel({ leads: b.fill })}{b.base > 0 && <span className="muted"> (includes {b.base} outside the OS: no cost, no outcomes)</span>}</td>
                <td data-label="Sent">sent {b.sent}, delivered {b.delivered}</td>
                <td data-label="Bounced">{kOf(b.bounced, b.sent)}</td>
                <td data-label="Replied">{kOf(b.replied, b.delivered)}</td>
                <td data-label="Positive">{kOf(b.positive, b.delivered)}</td>
                <td data-label="Booked">{kOf(b.booked, b.delivered)}</td>
                <td data-label="Allocated spend">{sp(b.spend)}</td>
                <td data-label="Cost per verified owner">{sp(perUnit(b.spend, b.owners))}</td>
                <td data-label="Cost per reply">{sp(perUnit(b.spend, b.replied))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {mLoaded && !mErr && bRows.length === 0 && <p className="muted">No batch numbers yet: leads get one when select picks them.</p>}
        <p className="muted">
          Allocated spend is a living number: it moves while enrichment and drafting continue. Unpriced credits are shown as credits, not dollars (set prices on the Settings page).
        </p>

        <h3>Pipeline by batch</h3>
        <p className="muted">
          One row per outreach batch of 100 (Batch 03 and later; earlier batches are not in the OS). The small percentage is the share of the column named in the header hint:
          sent is of drafted, bounced and replied are of sent, positive is of replied.
        </p>
        <table className="table table-cards">
          <thead>
            <tr>
              <th>Batch</th>
              {COLS.map((c) => (
                <th key={c.key} title={[c.hint, c.of && `share of ${COLS.find((x) => x.key === c.of)!.label.toLowerCase()}`].filter(Boolean).join("; ") || undefined}>{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {d.batches.map((b) => (
              <tr key={b.batch_no}>
                <td data-label="Batch">{batchLabel(b.batch_no)}</td>
                <FunnelCells f={b.f} />
              </tr>
            ))}
            <tr title="Leads with no batch number that are cleaned or further on, plus any sent or replied lead that was never numbered">
              <td data-label="Batch">In the pipeline, not yet in a batch</td>
              <FunnelCells f={d.pipeline} />
            </tr>
            <tr>
              <td data-label="Batch"><strong>All</strong></td>
              <FunnelCells f={d.all} />
            </tr>
          </tbody>
        </table>
        {otherText && <p className="muted">Not in the table, not in play: {otherText} (scraped, rejected by the cleaning rules, no verified owner, or suppressed).</p>}
        {loaded && !err && d.batches.length === 0 && <p className="muted">No batch numbers yet: leads get one when select picks them.</p>}

        <h3>Spend by provider, {rangeOk ? `${from} to ${to}` : "no valid range"} (the History range)</h3>
        <table className="table table-cards">
          <thead>
            <tr><th>Provider</th><th>Recorded dollars</th><th>Credits or units</th><th>Priced dollars</th></tr>
          </thead>
          <tbody>
            {providers.map(([prov, v]) => (
              <tr key={prov}>
                <td data-label="Provider">{providerLabel(prov)}</td><td data-label="Recorded dollars">{money(v.usd)}</td>
                <td data-label="Credits or units">{Math.round(v.units * 100) / 100}</td><td data-label="Priced dollars">{money(pricedUsd({ [prov]: v }, prices))}</td>
              </tr>
            ))}
            {providers.length > 0 && (
              <tr>
                <td data-label="Provider"><strong>All providers</strong></td><td data-label="Recorded dollars">{money(providers.reduce((a, [, v]) => a + v.usd, 0))}</td>
                <td data-label="Credits or units"></td><td data-label="Priced dollars">{money(pricedUsd(inRange, prices))}</td>
              </tr>
            )}
          </tbody>
        </table>
        {mLoaded && !mErr && rangeOk && providers.length === 0 && <p className="muted">No spend recorded in this range.</p>}

        <h3>Where all spend went</h3>
        <table className="table table-cards">
          <thead><tr><th>Bucket</th><th>Spend</th></tr></thead>
          <tbody>
            {buckets.map(([label, s]) => <tr key={label}><td data-label="Bucket">{label}</td><td data-label="Spend">{sp(s)}</td></tr>)}
            <tr><td data-label="Bucket"><strong>Sum of the four buckets</strong></td><td data-label="Spend">{sp(bucketSum)}</td></tr>
            <tr><td data-label="Bucket"><strong>Total spend</strong></td><td data-label="Spend">{sp(spendFrom(data.costs))}</td></tr>
          </tbody>
        </table>
        <p className="muted">The sum of the four buckets equals total spend. Groq is tokens and never becomes money.</p>

        {hist && (
          <>
            <h3>History, {from} to {to}</h3>
            <table className="table table-cards">
              <thead>
                <tr>
                  <th>Period start</th>
                  {H_LABELS.map((l) => <th key={l}>{l}</th>)}
                  <th>Spend</th>
                  <th title="period spend divided by that period's verified owners; enrichment can finish later">Cost per verified owner (approximate)</th>
                </tr>
              </thead>
              <tbody>
                {hist.rows.map((r) => <tr key={r.start}><td data-label="Period start">{r.start}</td>{hCells(r)}</tr>)}
                <tr><td data-label="Period start"><strong>This range</strong></td>{hCells(total(hist.rows))}</tr>
                <tr className="muted"><td data-label="Period start">Previous range, {hist.prev.from} to {hist.prev.to}</td>{hCells(total(hist.prevRows))}</tr>
              </tbody>
            </table>
            <p className="muted">
              Counts and money only; rates live in the batch tables above. Scraped and verified owners by lead creation date, sends by sent time, bounces and replies by outcome time, booked by booking time.
            </p>
          </>
        )}

        <h3>Scraping by day</h3>
        <table className="table table-cards">
          <thead>
            <tr>
              <th>Day</th><th title="map areas the daily walk finished">Areas done</th><th>Places found</th><th title="places not seen before">New</th>
              <th title="areas that hit the search limit, so more places may be hidden">Full areas</th><th>Rejected</th><th>No owner email</th><th>Email ready</th><th>Apify</th>
            </tr>
          </thead>
          <tbody>
            {scrapeDays.map((r) => (
              <tr key={r.day}>
                <td data-label="Day">{r.day}</td><td data-label="Areas done">{r.tiles}</td><td data-label="Places found">{r.found}</td><td data-label="New">{r.fresh}</td>
                <td data-label="Full areas">{r.saturated}</td><td data-label="Rejected">{r.rejected}</td><td data-label="No owner email">{r.noOwner}</td>
                <td data-label="Email ready">{r.ready}</td><td data-label="Apify">{chartMoney(r.apify)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted">By UTC day. Areas, places and new are from the walk. Rejected, no owner email and email ready are the leads created that day, as they stand now, so later enrichment moves them.</p>

        <h3>Scrape runs</h3>
        <p className="muted">One row per scrape run with at least one place scraped. The small percentage is the share of the previous column. Hunter is shown in credits until a plan is priced.</p>
        <table className="table table-cards">
          <thead>
            <tr>
              <th>Run</th>
              {STAGES.map((s) => (
                <th key={s.key} title={s.hint}>{s.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {runs.map((r) => (
              <tr key={r.batch_id}>
                <td data-label="Run">{r.name}</td>
                <Cells row={counts(r)} />
              </tr>
            ))}
            {runs.length > 1 && (
              <tr>
                <td data-label="Run"><strong>All scrape runs</strong></td>
                <Cells row={all} />
              </tr>
            )}
          </tbody>
        </table>

        <h3>Scrape-run cost</h3>
        <table className="table table-cards">
          <thead>
            <tr>
              <th>Run</th><th>Apify</th><th>Apify per lead</th><th>Apify per verified email</th>
              <th>Hunter credits</th><th>Hunter credits per verified email</th><th>Search queries</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((r) => (
              <tr key={r.batch_id}>
                <td data-label="Run">{r.name}</td>
                <td data-label="Apify">{money(r.apify_usd)}</td>
                <td data-label="Apify per lead">{money(r.apify_usd_per_lead)}</td>
                <td data-label="Apify per verified email">{money(r.apify_usd_per_verified_email)}</td>
                <td data-label="Hunter credits">{r.hunter_credits}</td>
                <td data-label="Hunter credits per verified email">{num(r.hunter_credits_per_verified_email)}</td>
                <td data-label="Search queries">{r.serper_queries}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {loaded && runs.length === 0 && !err && <p className="muted">No scrape runs yet: <code>uv run python -m gtm.cli scrape --city … --state …</code></p>}

        <h3>Spend recorded against leads only</h3>
        <table className="table table-cards">
          <thead>
            <tr>
              <th>Batch</th><th>Apify</th><th>Gemini</th><th>Hunter credits</th><th>Prospeo credits</th><th>Serper queries</th>
              <th title="Apify plus Gemini dollars, divided by enriched leads">Per enriched lead</th>
              <th title="Apify plus Gemini dollars, divided by replies">Per reply</th>
            </tr>
          </thead>
          <tbody>
            {[...cost.rows, ...(cost.rows.length > 1 ? [cost.all] : [])].map((r) => (
              <tr key={r.batch_no ?? "all"}>
                <td data-label="Batch">{r.batch_no == null ? <strong>All batches</strong> : batchLabel(r.batch_no)}</td>
                <td data-label="Apify">{money(r.apify_usd)}</td><td data-label="Gemini">{money(r.gemini_usd)}</td><td data-label="Hunter credits">{r.hunter_credits}</td>
                <td data-label="Prospeo credits">{r.prospeo_credits}</td><td data-label="Serper queries">{r.serper_queries}</td>
                <td data-label="Per enriched lead">{money(r.perEnriched)}</td><td data-label="Per reply">{money(r.perReply)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted">
          Spend recorded against the leads of each batch (finding owners and emails, signals, select, sheet email checks and reading replies; older rows also include drafting). Dollars are Apify and Gemini; Hunter, Prospeo and Serper are logged in credits or queries and are not priced, so they are not in the per-lead and per-reply figures.
          Scrape-time Apify is logged per scrape run, and spend on leads that never reached a batch has no batch: neither is here (scrape runs are above).
        </p>
      </Section>
    </>
  );
}
