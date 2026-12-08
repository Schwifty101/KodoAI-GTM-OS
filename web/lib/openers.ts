// Opener tag on Touch 1 (touches.opener): story, outcome (builder, retired), plus the owner-edited variants. Pure, no database.

/** The tag after a body edit. Only a changed Touch 1 body turns story/builder into *_edited. */
export function editedOpener(opener: string | null, touchNo: number, oldBody: string, newBody: string): string | null {
  if (touchNo !== 1 || oldBody.trim() === newBody.trim()) return opener;
  if (opener === "story" || opener === "outcome" || opener === "builder") return `${opener}_edited`;
  return opener;
}

const LABELS: Record<string, string> = {
  story: "Story",
  outcome: "Outcome",
  builder: "Builder (retired 2026-12-08)",
  story_edited: "Story, edited by owner",
  outcome_edited: "Outcome, edited by owner",
  builder_edited: "Builder, edited by owner",
};

/** Plain-language name of a tag; null is a touch drafted before the test. */
export function openerLabel(opener: string | null): string {
  if (opener === null) return "Before this test (old template)";
  return LABELS[opener] ?? opener;
}
