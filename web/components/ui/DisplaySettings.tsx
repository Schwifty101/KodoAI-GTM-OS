"use client";

import { useEffect, useState } from "react";
import { DEFAULTS, DISPLAY_KEY, OPTIONS, parseDisplay, type Display, type DisplayKey } from "@/lib/display";

const GROUPS: Record<DisplayKey, { title: string; words: Record<string, string> }> = {
  size: { title: "Text size", words: { "16": "Normal (16)", "18": "Large (18)", "20": "Largest (20)" } },
  spacing: { title: "Spacing", words: { normal: "Normal", roomy: "Roomy" } },
  font: { title: "Font", words: { atkinson: "Atkinson Hyperlegible", system: "System sans" } },
  theme: { title: "Colours", words: { cream: "Cream", light: "Light", dark: "Dark" } },
};

/** Text size, spacing, font and colour theme. Applied as data-* attributes on <html>, saved in localStorage; the choice still applies when storage is blocked. */
export function DisplaySettings() {
  const [d, setD] = useState<Display>(DEFAULTS);
  // The inline script in the layout already applied the saved choice before paint; read it back so the radios match.
  useEffect(() => setD(parseDisplay(JSON.stringify(document.documentElement.dataset))), []);

  const pick = (k: DisplayKey, v: string) => {
    const next = { ...d, [k]: v } as Display;
    setD(next);
    document.documentElement.setAttribute(`data-${k}`, v);
    try { localStorage.setItem(DISPLAY_KEY, JSON.stringify(next)); } catch { /* storage unavailable: applies until the page reloads */ }
  };

  return (
    <div className="display-settings">
      {(Object.keys(OPTIONS) as DisplayKey[]).map((k) => (
        <fieldset key={k}>
          <legend>{GROUPS[k].title}</legend>
          <div className="choices">
            {(OPTIONS[k] as readonly string[]).map((v) => (
              <label key={v}>
                <input type="radio" name={`display-${k}`} value={v} checked={d[k] === v} onChange={() => pick(k, v)} />
                {GROUPS[k].words[v]}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
