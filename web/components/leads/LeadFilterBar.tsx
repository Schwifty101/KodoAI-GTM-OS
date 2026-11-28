"use client";

import { useEffect, useState } from "react";
import { Field } from "@/components/ui/Field";
import { SearchSelect } from "@/components/ui/SearchSelect";
import { Section } from "@/components/ui/Section";
import { VECTORS } from "@/lib/types";
import { SORTS, STATUS_CHIPS, hasActiveFilters, vectorWord, type Choice, type LeadFilters, type LeadSort, type LeadTab } from "@/lib/leadFilters";
import css from "./leads.module.css";

/** A text box that waits 300 ms after the last key before it changes the filter, so each letter does not run a search. */
function TextFilter({ label, value, onCommit, placeholder }: { label: string; value: string; onCommit: (v: string) => void; placeholder?: string }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]); // the filter was cleared or changed from outside
  useEffect(() => {
    if (text === value) return;
    const t = setTimeout(() => onCommit(text), 300);
    return () => clearTimeout(t);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps -- onCommit uses a functional state update, so an older copy is safe
  return <Field label={label}><input value={text} placeholder={placeholder} onChange={(e) => setText(e.target.value)} /></Field>;
}

/** One filter bar for both tabs. Stage chips and the email toggle only show on All leads: the Ready to draft tab already fixes both. */
export function LeadFilterBar({ tab, f, onChange, onClear, batchChoices, runChoices }: {
  tab: LeadTab; f: LeadFilters; onChange: (patch: Partial<LeadFilters>) => void; onClear: () => void; batchChoices: Choice[]; runChoices: Choice[];
}) {
  const moreActive = [f.run, f.city.trim(), f.vector].filter(Boolean).length;
  const toggleGroup = (id: string) => onChange({ groups: f.groups.includes(id) ? f.groups.filter((g) => g !== id) : [...f.groups, id] });
  return (
    <div className={css.filters}>
      <div className={css.fields}>
        <TextFilter label="Search by business name" value={f.q} onCommit={(q) => onChange({ q })} />
        <SearchSelect label="Outreach batch" options={batchChoices} value={f.batch} onChange={(batch) => onChange({ batch })} placeholder="Any batch" />
        <TextFilter label="State" value={f.state} onCommit={(state) => onChange({ state })} placeholder="For example TX" />
        <Field label="Sort by">
          <select value={f.sort} onChange={(e) => onChange({ sort: e.target.value as LeadSort })}>
            {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </Field>
      </div>

      {tab === "all" && (
        <fieldset className={css.chips}>
          <legend>Stage (pick any, or none for all)</legend>
          <div className={css.chipRow}>
            {STATUS_CHIPS.map((c) => (
              <button key={c.id} type="button" className={css.chip} aria-pressed={f.groups.includes(c.id)} onClick={() => toggleGroup(c.id)}>{c.label}</button>
            ))}
          </div>
        </fieldset>
      )}

      <div className={css.filterFoot}>
        {tab === "all" && (
          <label><input type="checkbox" checked={f.hasEmail} onChange={(e) => onChange({ hasEmail: e.target.checked })} /> Only leads with an owner email</label>
        )}
        {hasActiveFilters(f) && <button type="button" onClick={onClear}>Clear all filters</button>}
      </div>

      <div className={css.more}>
        <Section title="More filters" count={moreActive > 0 ? `${moreActive} on` : undefined}>
          <div className={css.fields}>
            <SearchSelect label="Scrape run" options={runChoices} value={f.run} onChange={(run) => onChange({ run })} placeholder="Any run" />
            <TextFilter label="City" value={f.city} onCommit={(city) => onChange({ city })} />
            <Field label="Angle">
              <select value={f.vector} onChange={(e) => onChange({ vector: e.target.value })}>
                <option value="">Any angle</option>
                {VECTORS.map((v) => <option key={v} value={v}>{vectorWord(v)}</option>)}
              </select>
            </Field>
          </div>
        </Section>
      </div>
    </div>
  );
}
