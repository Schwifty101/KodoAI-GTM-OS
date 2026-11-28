"use client";
import { useEffect, useState } from "react";
import { loadLeadActivity } from "@/lib/leadActivity";
import { hint0017 } from "@/lib/metrics";
import { outcomeWord, shortDateTime, touchName } from "@/lib/leadFilters";

type Activity = Awaited<ReturnType<typeof loadLeadActivity>>;

/** What this lead cost and what happened to its emails. Scrape-time Apify is logged per run, so it is not here. */
export function LeadActivity({ leadId }: { leadId: string }) {
  const [a, setA] = useState<Activity | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setA(null); setErr(null);
    loadLeadActivity(leadId).then((r) => { if (!cancelled) setA(r); }, (e) => { if (!cancelled) setErr(hint0017((e as Error).message)); });
    return () => { cancelled = true; };
  }, [leadId]);

  if (err) return <p className="err">{err}</p>;
  if (!a) return <p className="muted">Loading activity.</p>;
  const providers = Object.entries(a.spend);
  return (
    <div>
      <h4>What this lead cost</h4>
      <p className="muted">Only spend recorded against this lead. The scrape itself is counted per run.</p>
      {providers.length === 0 ? <p>No spend recorded against this lead.</p> : (
        <table className="table table-cards">
          <thead><tr><th>Service</th><th>Units used</th><th>Dollars</th></tr></thead>
          <tbody>
            {providers.map(([p, v]) => (
              <tr key={p}>
                <td data-label="Service">{p.charAt(0).toUpperCase() + p.slice(1)}</td>
                <td data-label="Units used">{v.units}</td>
                <td data-label="Dollars">{v.usd > 0 ? `$${v.usd.toFixed(v.usd < 0.1 ? 4 : 2)}` : "n/a"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <h4>Emails</h4>
      {a.touches.length === 0 ? <p>No emails written for this lead yet.</p> : (
        <ul>
          {a.touches.map((t) => (
            <li key={t.touch_no}>
              <strong>{touchName(t.touch_no)}:</strong> {t.sent_at ? `sent ${shortDateTime(t.sent_at)}` : "not sent"}
              {t.outcome ? `. Result: ${outcomeWord(t.outcome)}, ${t.outcome_at ? shortDateTime(t.outcome_at) : "date not recorded"}` : ""}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
