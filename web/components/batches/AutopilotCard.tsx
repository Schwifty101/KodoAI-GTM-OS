"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { autopilotSpent, pauseAutopilot, startAutopilot } from "@/lib/actions";
import { autopilotWords, limitInputs, money, shortDateTime } from "@/lib/batches";
import { MoneyBar } from "./MoneyBar";
import css from "./batches.module.css";

/**
 * Autopilot in plain words: state, spent against the limit, Start or Resume and Pause. Same writes as before (startAutopilot, pauseAutopilot).
 * `settingsLoaded` is false until the stored settings arrive: the limit shown before that is the built-in default, so Start stays off.
 * The limit boxes follow the stored limit until you touch them (limitInputs), so Start never resets it to the default.
 */
export function AutopilotCard({ vals, settingsLoaded, reload, onErr }: { vals: Record<string, unknown>; settingsLoaded: boolean; reload: () => Promise<void>; onErr: (m: string) => void }) {
  const [limitEdit, setLimitEdit] = useState<string | null>(null); // null = not touched: the input follows the stored autopilot_limit_usd
  const [noLimitEdit, setNoLimitEdit] = useState<boolean | null>(null);
  const [spent, setSpent] = useState<number | null>(null);
  const startedAt = String(vals.autopilot_started_at ?? "");
  const apOn = vals.autopilot_on === true;
  useEffect(() => {
    if (!startedAt) return setSpent(null);
    const tick = () => autopilotSpent(startedAt).then(setSpent, () => setSpent(null));
    tick();
    if (!apOn) return;
    const t = setInterval(tick, 30_000);
    return () => clearInterval(t);
  }, [startedAt, apOn]);

  const apLimit = Number(vals.autopilot_limit_usd ?? 0);
  const apRun = async (fn: () => Promise<void>) => {
    try { await fn(); await reload(); onErr(""); } catch (e) { onErr((e as Error).message); }
  };
  const stored = limitInputs(apLimit);
  const limit = limitEdit ?? stored.limit, noLimit = noLimitEdit ?? stored.noLimit;
  const words = autopilotWords(String(vals.autopilot_state ?? "off"), apOn);
  const startLabel = !startedAt ? "Start autopilot" : apOn ? "Restart with this limit" : "Resume autopilot";

  return (
    <Card title="Autopilot">
      <p><StatusBadge kind={words.kind}>{words.word}</StatusBadge></p>
      {words.detail && <p>{words.detail}</p>}
      {apLimit === 0
        ? <p>Spent {spent === null ? "n/a" : money(spent)}. There is no spend limit.</p>
        : <MoneyBar label="Spent against the limit" spent={spent} limit={apLimit} />}
      {startedAt && <p className="muted">Spend is counted since {shortDateTime(startedAt)}.</p>}
      <div className={css.limit}>
        <Field label="Spend limit in US dollars" hint="Counts Apify and Gemini dollars only.">
          <input type="number" min="0" step="0.5" value={limit} disabled={noLimit} onChange={(e) => setLimitEdit(e.target.value)} />
        </Field>
        <label><input type="checkbox" checked={noLimit} onChange={(e) => setNoLimitEdit(e.target.checked)} /> No limit</label>
      </div>
      <div className="bar">
        <button className="primary" disabled={!settingsLoaded || (!noLimit && (limit === "" || Number(limit) < 0))} onClick={() => apRun(() => startAutopilot(noLimit ? 0 : Number(limit)))}>{startLabel}</button>
        <button disabled={!apOn} onClick={() => apRun(pauseAutopilot)}>Pause autopilot</button>
      </div>
      {!settingsLoaded && <p className="muted">Settings are still loading.</p>}
      <p className="muted">Hunter, Serper and Prospeo log credits, not dollars: their daily caps bound them. Resume starts the spend count again from now. Autopilot never approves leads or sends.</p>
    </Card>
  );
}
