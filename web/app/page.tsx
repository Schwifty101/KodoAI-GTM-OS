"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BarChartBox } from "@/components/ui/Charts";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Section } from "@/components/ui/Section";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useRequireSession } from "@/lib/useRequireSession";
import { useSettings } from "@/lib/useSettings";
import { BATCH_SIZE } from "@/lib/batches";
import { batchLabel } from "@/lib/dashboard";
import { budgetMeter, creditStatus, nextAction } from "@/lib/home";
import { autopilotLine, batchBars, funnelRows, homeWarnings, nextLabel, sendsPerDay } from "@/lib/homeCharts";
import { loadHome, type HomeData } from "@/lib/homeData";
import { hint0017 } from "@/lib/metrics";
import { providerLabel } from "@/lib/metricsCharts";
import styles from "./page.module.css";

const usd = (n: number) => `$${n.toFixed(2)}`;
const num = (v: unknown) => Number(v) || 0;
const round2 = (n: number) => Math.round(n * 100) / 100;
const english = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en-GB", o);
const dayLabel = (d: Date) => `${english(d, { weekday: "short" })} ${d.getDate()} ${english(d, { month: "short" })} ${d.getFullYear()}`;
const plural = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;

export default function Home() {
  const ready = useRequireSession();
  const { vals, err: settingsErr } = useSettings(ready);
  const defaults = useRef(vals); // useSettings starts on the built-in defaults and swaps in a new object once the stored settings arrive
  const [data, setData] = useState<(HomeData & { now: Date }) | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!ready) return;
    const now = new Date();
    loadHome(now).then((d) => { setErr(""); setData({ ...d, now }); }, (e) => setErr(hint0017((e as Error).message)));
  }, [ready]);
  if (!ready) return null;

  const loaded = data !== null && vals !== defaults.current; // budget and credit need the owner's settings, not the built-in ones
  const prices = { hunter: num(vals.price_hunter_usd_per_credit), prospeo: num(vals.price_prospeo_usd_per_credit), serper: num(vals.price_serper_usd_per_credit) };
  const credit = data && creditStatus({ credit_end_date: String(vals.credit_end_date), credit_balance_usd: num(vals.credit_balance_usd), credit_balance_as_of: String(vals.credit_balance_as_of) }, data.geminiSince, data.now);
  const meter = data && credit && budgetMeter(data.monthSpend, credit.ended, { monthly_budget_pkr: num(vals.monthly_budget_pkr), pkr_per_usd: num(vals.pkr_per_usd) }, prices);
  const warns = homeWarnings(credit, meter);
  const next = data && nextAction(data.counts);
  const y = data?.yesterday;
  const batch = data?.counts.batch;
  const funnel = data && funnelRows(data.statusCounts);
  const bars = data && batchBars(data.openBatch);
  const days = data && sendsPerDay(data.sentAt, data.now);
  const sentTotal = days ? days.reduce((s, r) => s + r.value, 0) : 0;
  const peak = days?.reduce((a, r) => (r.value > a.value ? r : a), days[0]);
  const auto = autopilotLine(vals.autopilot_on === true, data?.autopilot ?? "off");

  return (
    <>
      <PageHeader
        title="Home"
        summary={data ? `Your outreach at a glance. ${batch ? `${batchLabel(batch.no)} has ${batch.fill} of ${BATCH_SIZE} leads numbered.` : "No batch is filling right now."}` : err ? "Your numbers could not be loaded." : "Loading your numbers."}
        next={next ? { href: next.href, label: nextLabel(next) } : undefined}
      />
      {(err || settingsErr) && <p className="err">{err || settingsErr}</p>}
      {data && funnel && days && (
        <>
          <div className={styles.stats}>
            <StatCard label="Open batch" value={batch ? `${batch.fill} of ${BATCH_SIZE}` : "n/a"} hint={batch ? `${batchLabel(batch.no)}, leads numbered` : "No batch is filling"} />
            <StatCard label="Drafts waiting" value={data.counts.draftsWaiting}
              hint={data.counts.followupsDrafted > 0 ? `${plural(data.counts.followupsDrafted, "follow-up", "follow-ups")} also waiting` : "First emails to review"} />
            <StatCard label="Replies to read" value={data.counts.replies} hint="Replies that need a look" />
            <StatCard label="Spent this month" value={loaded ? usd(meter!.spentUsd) : "Loading"}
              hint={loaded ? (meter!.budgetUsd > 0 ? `of ${usd(meter!.budgetUsd)} budget` : "No monthly budget set") : undefined} />
          </div>

          <Card>
            <div className="bar">
              <strong>Autopilot</strong>
              <StatusBadge kind={auto.kind}>{auto.word}</StatusBadge>
              <span className="muted">{auto.reason}</span>
            </div>
          </Card>

          {funnel.total === 0 ? (
            <EmptyState text="No leads yet. Scraping finds the first ones." action={<Link className="btn" href="/scrape">Open Scraping</Link>} />
          ) : (
            <>
              <BarChartBox
                title="Where your leads are now"
                summary={`Leads right now: ${funnel.rows.filter((r) => r.value > 0).map((r) => `${r.name} ${r.value}`).join(", ")}.`}
                rows={funnel.rows} valueLabel="Leads"
              />
              {funnel.notUsable > 0 && (
                <p className="muted">
                  {plural(funnel.notUsable, "more lead is", "more leads are")} not usable (not a fit, no owner found, do not contact, opted out or bounced).
                  The reasons are on <Link href="/metrics">Metrics</Link>.
                </p>
              )}
            </>
          )}

          {bars ? (
            <Card title={`${batchLabel(data.openBatch!.batch_no)} progress`}>
              {bars.map((b) => <ProgressBar key={b.label} label={b.label} value={b.value} max={BATCH_SIZE} />)}
            </Card>
          ) : (
            <EmptyState text="No batch is filling right now. A new batch starts when leads are chosen." action={<Link className="btn" href="/batches">Open Batches</Link>} />
          )}

          <Card title="Budget and credit">
            {!loaded ? <p className="muted">Loading…</p> : (
              <>
                {meter!.budgetUsd > 0
                  ? <ProgressBar label="Spent this month, in US dollars" value={round2(meter!.spentUsd)} max={round2(meter!.budgetUsd)} />
                  : <p>Spent this month: {usd(meter!.spentUsd)}. No monthly budget is set.</p>}
                <p className="muted">PKR {Math.round(meter!.spentUsd * num(vals.pkr_per_usd)).toLocaleString("en-US")} of {num(vals.monthly_budget_pkr).toLocaleString("en-US")}</p>
                {Object.entries(meter!.creditsUnpriced).map(([p, n]) => (
                  <p className="muted" key={p}>{n} {providerLabel(p)} credits have no price set, so they are not counted above.</p>
                ))}
                <p>{usd(credit!.remaining)} of {usd(num(vals.credit_balance_usd))} Google credit left, {plural(credit!.daysLeft, "day", "days")} to the end date.</p>
                <div className="bar">
                  {warns.length ? warns.map((w) => <StatusBadge key={w.text} kind={w.kind}>{w.text}</StatusBadge>) : <StatusBadge kind="ok">No warnings</StatusBadge>}
                </div>
              </>
            )}
          </Card>

          {sentTotal === 0 ? (
            <EmptyState text="No emails were sent in the last 14 days. Sending starts after drafts are approved and you press Start sending." action={<Link className="btn" href="/send">Open Send</Link>} />
          ) : (
            <BarChartBox
              title="Emails sent each day, last 14 days"
              summary={`${plural(sentTotal, "email", "emails")} sent in the last 14 days; the most on ${peak!.name} (${peak!.value}).`}
              rows={days} valueLabel="Emails sent"
            />
          )}

          <Section title="Yesterday in numbers">
            <p className="muted">{dayLabel(new Date(data.now.getFullYear(), data.now.getMonth(), data.now.getDate() - 1))}, your local time</p>
            <p><strong>{y!.scraped}</strong> leads found, of which <strong>{y!.owners}</strong> have a verified owner email.</p>
            <p><strong>{y!.numbered}</strong> numbered into a batch.</p>
            <p><strong>{y!.touch1}</strong> first emails sent and <strong>{y!.followups}</strong> follow-ups sent.</p>
          </Section>

          <p>More: <Link href="/metrics">Metrics</Link>, <Link href="/replies">Replies</Link></p>
        </>
      )}
    </>
  );
}
