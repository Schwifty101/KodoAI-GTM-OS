"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRequireSession } from "@/lib/useRequireSession";
import { useSettings } from "@/lib/useSettings";
import { SettingInput } from "@/components/SettingInput";
import { CoverageView } from "@/components/scrape/CoverageView";
import { RunNow } from "@/components/scrape/RunNow";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Section } from "@/components/ui/Section";
import { SETTING_FIELDS } from "@/lib/settings";
import { retryTile } from "@/lib/actions";
import { coverageTotals, loadCoverage, num, scrapeNext, scrapeSummary } from "@/lib/scrape";
import type { Coverage, Job, SpendRow } from "@/lib/types";

export default function Scrape() {
  const ready = useRequireSession();
  const { vals, reload, save, err: setErr0 } = useSettings(ready);
  const [cov, setCov] = useState<Coverage[]>([]);
  const [spend, setSpend] = useState<SpendRow | undefined>();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [err, setErr] = useState("");
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    try {
      const [c, sp, j] = await Promise.all([
        loadCoverage(),
        supabase.from("spend_summary").select("*").eq("provider", "apify"),
        supabase.from("jobs").select("*").eq("kind", "walk").order("created_at", { ascending: false }).limit(50),
      ]);
      for (const r of [sp, j]) if (r.error) throw new Error(r.error.message);
      setErr(""); setCov(c); setSpend((sp.data as SpendRow[])[0]); setJobs((j.data ?? []) as Job[]);
    } catch (e) { setErr((e as Error).message); }
    setLoaded(true);
  }, []);
  useEffect(() => { if (ready) load(); }, [ready, load]);
  if (!ready) return null;

  const act = async (fn: () => Promise<void>) => { try { await fn(); await load(); await reload(); } catch (e) { setErr((e as Error).message); } };
  const totals = coverageTotals(cov);
  const failed = cov.filter((c) => c.status === "failed");

  return (
    <>
      <PageHeader title="Scraping" summary={loaded ? scrapeSummary(totals) : "Loading the coverage."} next={loaded ? scrapeNext(totals) : undefined} />
      {(err || setErr0) && <p className="err">{err || setErr0}</p>}

      <Section title="Coverage" count={loaded && totals.total ? `${num(totals.done)} of ${num(totals.total)}` : undefined} defaultOpen>
        <CoverageView cov={cov} loaded={loaded} />
      </Section>

      <div id="run-now">
        <Section title="Run now" defaultOpen>
          <RunNow vals={vals} jobs={jobs} spend={spend} act={act} />
        </Section>
      </div>

      <div id="needs-attention">
        <Section title="Needs attention" count={loaded ? failed.length : undefined} defaultOpen={failed.length > 0}>
          {failed.length === 0 ? <EmptyState text={loaded ? "Nothing needs attention: no tile has failed." : "Loading…"} /> : (
            <>
              <p>These tiles failed. Retry puts a tile back in the queue; the next scrape run picks it up.</p>
              <table className="table table-cards">
                <thead><tr><th>Tile</th><th>What went wrong</th><th>Action</th></tr></thead>
                <tbody>{failed.map((c) => (
                  <tr key={c.id}>
                    <td data-label="Tile">{c.tile}, {c.metro}, {c.state}</td>
                    <td data-label="What went wrong"><span className="err">{c.error ?? "n/a"}</span></td>
                    <td data-label="Action"><button aria-label={`Retry ${c.tile}, ${c.metro}, ${c.state}`} onClick={() => act(() => retryTile(c.id))}>Retry</button></td>
                  </tr>
                ))}</tbody>
              </table>
            </>
          )}
        </Section>
      </div>

      <Section title="Scrape settings">
        <p>These settings steer every scrape: the manual one above, the daily schedule and autopilot. A change is saved when you leave the box.</p>
        <div className="grid">{SETTING_FIELDS.filter((f) => f.group === "Scrape walk").map((f) => <SettingInput key={f.key} f={f} vals={vals} save={save} />)}</div>
      </Section>
    </>
  );
}
