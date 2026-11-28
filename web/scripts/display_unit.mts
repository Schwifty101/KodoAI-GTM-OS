// Pure checks for web/lib/display.ts: the parser and the no-flash inline script (run against a fake document). No browser.
// Run: cd web && npx tsx scripts/display_unit.mts
import assert from "node:assert/strict";
import { DEFAULTS, DISPLAY_KEY, INIT_SCRIPT, parseDisplay } from "../lib/display";

// parseDisplay
assert.deepEqual(parseDisplay(null), DEFAULTS, "no stored value is the defaults");
assert.deepEqual(parseDisplay(""), DEFAULTS, "empty string is the defaults");
assert.deepEqual(parseDisplay("{not json"), DEFAULTS, "bad JSON is the defaults");
assert.deepEqual(parseDisplay("null"), DEFAULTS, "JSON null is the defaults");
assert.deepEqual(parseDisplay(JSON.stringify({ size: "20", theme: "dark" })), { ...DEFAULTS, size: "20", theme: "dark" }, "a partial value keeps the rest default");
assert.deepEqual(parseDisplay(JSON.stringify({ size: "99", spacing: 3, font: "comic", theme: ["dark"] })), DEFAULTS, "unknown values fall back");
assert.deepEqual(parseDisplay(JSON.stringify({ size: "18", spacing: "roomy", font: "system", theme: "light" })), { size: "18", spacing: "roomy", font: "system", theme: "light" }, "a full value round-trips");

// INIT_SCRIPT against a fake document and storage
function run(store: () => string | null): Record<string, string> {
  const attrs: Record<string, string> = {};
  const document = { documentElement: { setAttribute: (k: string, v: string) => { attrs[k] = v; } } };
  const localStorage = { getItem: (k: string) => { assert.equal(k, DISPLAY_KEY, "script reads the shared key"); return store(); } };
  new Function("document", "localStorage", INIT_SCRIPT)(document, localStorage);
  return attrs;
}
assert.deepEqual(run(() => JSON.stringify({ size: "20", spacing: "roomy", font: "system", theme: "dark" })), { "data-size": "20", "data-spacing": "roomy", "data-font": "system", "data-theme": "dark" }, "script applies a saved choice");
assert.deepEqual(run(() => null), {}, "script leaves the defaults when nothing is saved");
assert.deepEqual(run(() => JSON.stringify({ theme: "neon", size: "20" })), { "data-size": "20" }, "script skips an unknown value");
assert.deepEqual(run(() => "{broken"), {}, "script survives bad JSON");
assert.deepEqual(run(() => { throw new Error("storage blocked"); }), {}, "script survives blocked storage");

console.log("display_unit: all asserts passed");
