import { Field } from "@/components/ui/Field";
import s from "@/components/settings/settings.module.css";
import { fieldHint } from "@/lib/settingsView";
import type { SettingField } from "@/lib/settings";

/**
 * One setting as a labelled field: the plain label above, a hint (what it takes, read only), the raw key small beneath it, an inline error and "Saved".
 * Saving is unchanged: a switch saves when flipped, any other input when you leave it with a changed value. `error` and `saved` are optional (the Scraping page does not pass them).
 */
export function SettingInput({ f, vals, save, error, saved }: {
  f: SettingField; vals: Record<string, unknown>; save: (f: SettingField, raw: string | boolean) => void; error?: string; saved?: boolean;
}) {
  const hint = fieldHint(f);
  const note = saved && !error ? <span className={s.saved} role="status">Saved</span> : null;
  return (
    <Field label={f.label} hint={<>{hint && <>{hint} </>}<code className={s.key}>{f.key}</code></>} error={error}>
      {f.type === "bool" ? (
        <span className={s.switch}>
          <input type="checkbox" disabled={f.readonly} checked={vals[f.key] === true} onChange={(e) => save(f, e.target.checked)} />
          <span>{vals[f.key] === true ? "On" : "Off"}</span>
          {note}
        </span>
      ) : (
        <>
          {/* key remounts the uncontrolled input after a save so it shows the stored value */}
          <input key={String(vals[f.key])} type={f.type === "date" ? "date" : f.type === "text" ? "text" : "number"} step={f.type === "float" ? "any" : 1}
            min={f.min} max={f.max} readOnly={f.readonly} className={f.readonly ? s.readonly : undefined} aria-invalid={!!error}
            defaultValue={typeof vals[f.key] === "object" ? JSON.stringify(vals[f.key]) : String(vals[f.key])} onBlur={(e) => e.target.value !== String(vals[f.key]) && save(f, e.target.value)} />
          {note}
        </>
      )}
    </Field>
  );
}
