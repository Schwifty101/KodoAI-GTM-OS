// Plain name and one-line description for every job kind the worker accepts (gtm/worker.py ALLOWED). Display only: the kind stays the raw value.

export type JobInfo = { name: string; description: string };

export const JOB_NAMES: Record<string, JobInfo> = {
  walk: { name: "Scrape new areas", description: "Scrapes and checks the next map areas that have not been covered yet." },
  scrape: { name: "Scrape one area", description: "Scrapes one map area and stores the businesses it finds." },
  clean: { name: "Check scraped businesses", description: "Drops chains, day spas, schools and businesses with no website, before any paid lookup." },
  enrich: { name: "Find owners and emails", description: "Looks up the owner of each business and a verified email. Spends credits." },
  signals: { name: "Find recent news about each business", description: "Looks for a dated, sourced reason to write to each business." },
  select: { name: "Choose leads and number them into batches", description: "Picks the leads that can be emailed and numbers them into batches of 100." },
  draft: { name: "Write first emails", description: "Writes the first email for each approved lead. Nothing is sent." },
  followups: { name: "Write follow-ups", description: "Writes the Day 3 and Day 7 follow-ups that are due. Nothing is sent." },
  redraft: { name: "Reset drafts to the fixed text", description: "Puts the unsent first emails of a batch back to their fixed text. Approved emails are left alone." },
  "check-drafts": { name: "Check drafts for problems", description: "Runs the draft rules again on drafts you edited." },
  replies: { name: "Read replies", description: "Reads new Gmail replies and records bounces, opt-outs and answers." },
  "import-sheet": { name: "Import the Google Sheet", description: "Imports the rows of the Google Sheet as leads. A dry run unless confirmed." },
  "verify-sheet": { name: "Verify the sheet's emails", description: "Verifies the sheet's owner emails with Hunter, half a credit each." },
  "sheet-queue": { name: "Fill the Queue tab", description: "Writes the leads that are ready to the Queue tab of the sheet." },
  "sheet-paint": { name: "Colour and mark the sheet", description: "Colours the sheet rows and writes the status column." },
  recontact: { name: "Re-approach old contacts", description: "Gives old contacts that are due another round as new leads, after re-checking their email." },
};

/** Every kind the worker can run, in pipeline order. A unit script checks this against ALLOWED in gtm/worker.py. */
export const JOB_KINDS: string[] = Object.keys(JOB_NAMES);

/** Plain name of a job kind; "n/a" when empty, the raw kind with hyphens and underscores as spaces when unknown. */
export const jobName = (kind: string | null | undefined): string => (!kind ? "n/a" : JOB_NAMES[kind]?.name ?? kind.replace(/[-_]/g, " "));

/** One-line description of a job kind; empty for an unknown kind (never invented). */
export const jobDescription = (kind: string | null | undefined): string => (kind ? JOB_NAMES[kind]?.description ?? "" : "");
