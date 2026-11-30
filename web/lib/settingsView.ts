// Display text for the Settings page: plain group titles, spend rows, field hints and error words. Pure; display only.
// What a setting means, its type and its range stay in lib/settings.ts (a mirror of gtm/settings_store.py); nothing here validates or saves.
import type { BadgeKind } from "./labels";
import { SETTING_FIELDS, type SettingField } from "./settings";

/** Plain title and one-line explanation per settings group (the group string itself is the database-side name and stays). Texts follow the old GROUPS hints. */
export const GROUP_TEXT: Record<string, { title: string; hint: string }> = {
  Budget: { title: "Monthly budget", hint: "Your monthly budget and the exchange rate used in the cost views." },
  "Google credit": { title: "Google credit", hint: "Free-trial credit. It ends on the date below unless the full account is activated first." },
  "API prices": { title: "Provider prices", hint: "Third-party prices are unconfirmed. They only change what the cost views show." },
  "Daily caps": { title: "Daily spending caps", hint: "Each cap is in the provider's own unit and is checked before every paid call. A cap of 0 blocks the provider." },
  "Page fetching": { title: "Page fetching", hint: "Whether blocked web pages may be read through a paid fallback." },
  Autopilot: { title: "Autopilot", hint: "Runs the pipeline passes by itself within the spend limit. Start and Pause are on the Batches page; the controller writes the state and start time." },
  Recontact: { title: "Re-approach old contacts", hint: "Lets a contact with no reply, bounce or opt-out be contacted again after the cooldown. Off by default." },
  Sheet: { title: "Google Sheet", hint: "The MedSpa sheet: its id, the daily queue and the colour write-back. Both switches stay off until you turn them on." },
};

/** A pill next to a group title when the group holds an on or off switch that runs by itself. */
export function groupNote(group: string, vals: Record<string, unknown>): string | undefined {
  const key = group === "Autopilot" ? "autopilot_on" : group === "Recontact" ? "recontact_on" : "";
  return key ? (vals[key] === true ? "On" : "Off") : undefined;
}

// Spend table

export type Meter = { provider: string; name: string; capKey: string; col: "usd" | "units"; unit: string };
/** Spend rows: provider, a plain name, its daily cap setting, and which spend column that cap counts. */
export const METER: Meter[] = [
  { provider: "apify", name: "Apify, map scraping", capKey: "cap_apify_usd_day", col: "usd", unit: "" },
  { provider: "serper", name: "Serper, web search", capKey: "cap_serper_queries_day", col: "units", unit: "queries" },
  { provider: "gemini", name: "Gemini, reading and research", capKey: "cap_gemini_usd_day", col: "usd", unit: "" },
  { provider: "hunter", name: "Hunter, email checks", capKey: "cap_hunter_credits_day", col: "units", unit: "credits" },
  { provider: "prospeo", name: "Prospeo, owner and email lookup", capKey: "cap_prospeo_credits_day", col: "units", unit: "credits" },
  { provider: "harvest", name: "Harvest, LinkedIn lookup", capKey: "cap_harvest_usd_day", col: "usd", unit: "" },
];

/** "$1.50" for dollars, "12 queries" for units; a half credit stays a half and float noise is cut. */
export const spendText = (n: number, col: "usd" | "units", unit: string): string => (col === "usd" ? `$${n.toFixed(2)}` : `${Math.round(n * 1e4) / 1e4} ${unit}`);

/** The badge beside today's spend: a cap of 0 blocks the provider, today at or over the cap stops it for the day. */
export function capNote(today: number, cap: number): { kind: BadgeKind; word: string } | undefined {
  if (cap === 0) return { kind: "bad", word: "Blocked" };
  return today >= cap ? { kind: "warn", word: "At cap" } : undefined;
}

// Field hints and problems

const FIELD_HINTS: Record<string, string> = {
  price_hunter_usd_per_credit: "0 means unpriced.", price_prospeo_usd_per_credit: "0 means unpriced.", price_serper_usd_per_credit: "0 means unpriced.",
  import_hunter_allowance_credits: "A one-off budget, not a monthly one. 0 means nothing can be spent.",
  recontact_hunter_allowance_credits: "A one-off budget, not a monthly one. 0 means nothing can be spent.",
  autopilot_on: "Start and Pause are on the Batches page.",
  sheet_queue_size: "The daily job adds leads until this many are waiting. Set it high to show every lead that qualifies.",
};

/** "whole number from 0 to 23" for a number field; empty for other types. */
function numberWords(f: SettingField): string {
  if (f.type !== "int" && f.type !== "float") return "";
  const range = f.min !== undefined && f.max !== undefined ? ` from ${f.min} to ${f.max}` : f.min !== undefined ? `, ${f.min} or more` : "";
  return `${f.type === "int" ? "whole number" : "number"}${range}`;
}

/** The small line under a field label: what it takes, whether the system writes it, and the meaning of a few. Empty when there is nothing to add. */
export function fieldHint(f: SettingField): string {
  const nw = numberWords(f);
  return [f.readonly ? "Read only: the system sets this value." : "", FIELD_HINTS[f.key] ?? "", nw && `A ${nw}.`].filter(Boolean).join(" ");
}

const NEEDS: Record<SettingField["type"], string> = { int: "", float: "", text: "some text", bool: "on or off", date: "a date written as year-month-day" };

/** Which field a validation error from saveSetting names (`<key> needs a <type>`); undefined for any other error. */
export const problemKey = (err: string): string | undefined => SETTING_FIELDS.find((f) => err.startsWith(`${f.key} needs`))?.key;

/** The error saveSetting threw for this field, in plain words; empty when the error is about another field or is not a validation error. */
export function fieldProblem(f: SettingField, err: string): string {
  if (problemKey(err) !== f.key) return "";
  return `Needs ${NEEDS[f.type] || `a ${numberWords(f)}`}.`;
}

/** The PageHeader sentence: what the page is, whether paid Gemini is allowed, and how many shown jobs are waiting or running. */
export const pageSummary = (gemini: boolean, open: number): string =>
  `Limits, switches and every job the worker can run. Paid Gemini is ${gemini ? "allowed" : "off"}. ${open === 0 ? "No jobs are waiting or running." : `${open} ${open === 1 ? "job is" : "jobs are"} waiting or running.`}`;
