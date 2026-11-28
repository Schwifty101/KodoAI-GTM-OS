// Display settings (text size, spacing, font, theme): saved in localStorage, applied as data-* attributes on <html>. No server state.

export const DISPLAY_KEY = "gtm-display";

export const OPTIONS = {
  size: ["16", "18", "20"],
  spacing: ["normal", "roomy"],
  font: ["atkinson", "system"],
  theme: ["cream", "light", "dark"],
} as const;

export type DisplayKey = keyof typeof OPTIONS;
export type Display = { [K in DisplayKey]: (typeof OPTIONS)[K][number] };

export const DEFAULTS: Display = { size: "16", spacing: "normal", font: "atkinson", theme: "cream" };

/** Stored JSON to a full Display: any missing, unknown or malformed part falls back to its default. */
export function parseDisplay(raw: string | null | undefined): Display {
  let stored: Record<string, unknown> = {};
  try { stored = JSON.parse(raw ?? "{}") ?? {}; } catch { /* bad JSON: all defaults */ }
  const out: Record<string, string> = { ...DEFAULTS };
  for (const k of Object.keys(OPTIONS) as DisplayKey[]) {
    const v = stored[k];
    if (typeof v === "string" && (OPTIONS[k] as readonly string[]).includes(v)) out[k] = v;
  }
  return out as Display;
}

/** Runs in <head> before first paint so a saved choice never flashes the defaults. Same allow-list as parseDisplay; storage errors are ignored. */
export const INIT_SCRIPT = `try{var o=${JSON.stringify(OPTIONS)},s=JSON.parse(localStorage.getItem(${JSON.stringify(DISPLAY_KEY)})||"{}"),r=document.documentElement;for(var k in o){var v=s[k];if(typeof v==="string"&&o[k].indexOf(v)>-1)r.setAttribute("data-"+k,v)}}catch(e){}`;
