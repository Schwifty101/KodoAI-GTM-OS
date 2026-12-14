// Sheet page checks against the real database under the operator session. Reads sheet_rows, settings and jobs; the only writes are `sheet-paint_test` jobs
// (a `_test` kind is skipped by the live worker, migration 0011), removed at the end. No real sheet pass is queued, no --confirm on a real kind.
// Run: node --env-file=.env.local --env-file=../.env --import tsx scripts/verify_sheet.mts
import { createClient } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { enqueueApply, enqueuePreview } from "../lib/actions";
import { fetchAll } from "../lib/fetchAll";
import { SHEET_KINDS, sheetArgv, sheetCounts, sheetJobs, type SheetRowLite } from "../lib/sheet";
import { settingDefaults } from "../lib/settings";
import type { JobRow } from "../lib/runnow";

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);
const fails: string[] = [];
const check = (name: string, cond: boolean) => { console.log(cond ? "ok  " : "FAIL", name); if (!cond) fails.push(name); };
const rejects = async (f: () => Promise<unknown>) => { try { await f(); return false; } catch { return true; } };

const g = await admin.auth.admin.generateLink({ type: "magiclink", email: "soban@kodoai.xyz" });
await supabase.auth.verifyOtp({ token_hash: g.data.properties!.hashed_token, type: "magiclink" });

// Page data path: the same queries as app/sheet/page.tsx
const rows = await fetchAll<SheetRowLite>((a, b) => supabase.from("sheet_rows").select("queue_state,orphaned,colour_written,last_seen_at").order("id").range(a, b));
const c = sheetCounts(rows);
const cnt = async (f: (q: any) => any) => (await f(admin.from("sheet_rows").select("id", { count: "exact", head: true }))).count as number; // eslint-disable-line @typescript-eslint/no-explicit-any
check("sheet_rows readable under RLS and tracked equals the database count", c.tracked === (await cnt((q) => q)));
for (const st of ["waiting", "verified", "failed"] as const) check(`queue ${st} equals the database count (${c[st]})`, c[st] === (await cnt((q) => q.eq("queue_state", st))));
check("orphaned equals the database count", c.orphaned === (await cnt((q) => q.eq("orphaned", true))));
check("painted equals the database count", c.painted === (await cnt((q) => q.not("colour_written", "is", null))));

const jr = await supabase.from("jobs").select("id,kind,status,payload,result,error,created_at,finished_at").in("kind", SHEET_KINDS).order("created_at", { ascending: false }).limit(50);
check("sheet jobs readable", !jr.error);
check("every job returned is a sheet kind", sheetJobs((jr.data ?? []) as JobRow[]).length === (jr.data ?? []).length);

const st = await supabase.from("settings").select("key,value");
const vals = { ...settingDefaults(), ...Object.fromEntries((st.data ?? []).map((r) => [r.key, r.value])) };
check("sheet argv is empty or [--sheet-id, id]", JSON.stringify(sheetArgv(vals)) === JSON.stringify(vals.sheet_id ? ["--sheet-id", String(vals.sheet_id).trim()] : []));

// Guard path the page's buttons use, on a test kind with a rehearsal argv
const kind = "sheet-paint_test", argv = ["--sheet-id", "REHEARSAL_sheet_page"];
const mine = async () => ((await admin.from("jobs").select("id,status,payload").eq("kind", kind).contains("payload", { argv })).data ?? []);
await admin.from("jobs").delete().eq("kind", kind).contains("payload", { argv });
try {
  check("Apply without a done preview is refused", await rejects(() => enqueueApply(kind, argv)));
  await enqueuePreview(kind, argv);
  const p = await mine();
  check("Preview queues one job without --confirm", p.length === 1 && !(p[0].payload.argv as string[]).includes("--confirm"));
  check("Apply while the preview is only queued is refused", await rejects(() => enqueueApply(kind, argv)));
  await admin.from("jobs").update({ status: "done", result: { output: "rehearsal" } }).eq("id", p[0].id);
  await enqueueApply(kind, argv);
  const a = await mine();
  check("Apply after a done preview queues the argv plus --confirm", a.length === 2 && a.some((j) => (j.payload.argv as string[]).includes("--confirm")));
  await admin.from("jobs").update({ status: "done" }).eq("kind", kind).contains("payload", { argv: [...argv, "--confirm"] });
  check("one preview unlocks one Apply", await rejects(() => enqueueApply(kind, argv)));
  check("a hand-typed --confirm on Preview is refused", await rejects(() => enqueuePreview(kind, [...argv, "--confirm"])));
} finally {
  await admin.from("jobs").delete().eq("kind", kind).contains("payload", { argv });
}
check("rehearsal jobs cleaned up", (await mine()).length === 0);

console.log(fails.length ? `\n${fails.length} FAILED` : "\nall ok");
process.exit(fails.length ? 1 : 0);
