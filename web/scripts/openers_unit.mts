// Pure-logic checks for web/lib/openers.ts. No database, no network.
// Run: cd web && npx tsx scripts/openers_unit.mts
import assert from "node:assert/strict";
import { editedOpener, openerLabel } from "../lib/openers";

// unchanged body keeps the tag (trimmed compare, so stray whitespace is not an edit)
assert.equal(editedOpener("story", 1, "Hi Ann", "Hi Ann"), "story", "same text, same tag");
assert.equal(editedOpener("builder", 1, "Hi Ann", "  Hi Ann\n"), "builder", "whitespace only is not an edit");

// changed Touch 1 body marks the tag edited
assert.equal(editedOpener("story", 1, "Hi Ann", "Hi Ann, quick one"), "story_edited");
assert.equal(editedOpener("builder", 1, "Hi Ann", "Hello Ann"), "builder_edited");

// already edited stays edited, changed or not
assert.equal(editedOpener("story_edited", 1, "a", "b"), "story_edited", "already edited, changed");
assert.equal(editedOpener("builder_edited", 1, "a", "a"), "builder_edited", "already edited, unchanged");

// null stays null (old touches have no tag)
assert.equal(editedOpener(null, 1, "a", "b"), null, "null stays null");

// Touch 2 and Touch 3 never change the tag
assert.equal(editedOpener("story", 2, "a", "b"), "story", "touch 2");
assert.equal(editedOpener("builder", 3, "a", "b"), "builder", "touch 3");
assert.equal(editedOpener(null, 2, "a", "b"), null, "touch 2 null");

// an unknown tag is returned unchanged
assert.equal(editedOpener("mystery", 1, "a", "b"), "mystery", "unknown tag");

// labels
assert.equal(openerLabel("story"), "Story");
assert.equal(openerLabel("builder"), "Builder (retired 2026-12-08)");
assert.equal(openerLabel("outcome"), "Outcome");
assert.equal(openerLabel("story_edited"), "Story, edited by owner");
assert.equal(openerLabel("builder_edited"), "Builder, edited by owner");
assert.equal(openerLabel(null), "Before this test (old template)");
assert.equal(openerLabel("mystery"), "mystery", "unknown label as is");

console.log("openers_unit: ok");
