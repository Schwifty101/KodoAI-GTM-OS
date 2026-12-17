// Plain-language display text for database values. Display only: routes, statuses and reasons in the database never change.
// One source for lead status words, the five status groups and reject-reason sentences.

/** Raw database value to readable text: underscores become spaces. The fallback for any value this file does not know. */
export const humanize = (raw: string): string => raw.replace(/_/g, " ");

const blank = (v: string | null | undefined): v is null | undefined | "" => v == null || v.trim() === "";

// Lead status

export const STATUS_WORDS: Record<string, string> = {
  scraped: "Found", cleaned: "Checked", enriched: "Owner found", signalled: "Signal added", selected: "Chosen", drafted: "Draft ready",
  sent: "Sent", replied: "Replied", booked: "Booked", rejected: "Not a fit", no_buyer: "No owner found", suppressed: "Do not contact",
  unsubscribed: "Opted out", bounced: "Bounced",
};

/** Display word for a lead status; "n/a" when empty, the raw value with underscores as spaces when unknown. */
export const statusWord = (status: string | null | undefined): string => (blank(status) ? "n/a" : STATUS_WORDS[status] ?? humanize(status));

export type StatusGroupId = "processing" | "ready" | "outreach" | "replied" | "unusable";
export type StatusGroup = { id: StatusGroupId; label: string; statuses: string[] };

/** The five groups used by filters and chips, in display order. Every database status is in exactly one. */
export const STATUS_GROUPS: StatusGroup[] = [
  { id: "processing", label: "Still processing", statuses: ["scraped", "cleaned"] },
  { id: "ready", label: "Ready to draft", statuses: ["enriched", "signalled", "selected"] },
  { id: "outreach", label: "In outreach", statuses: ["drafted", "sent"] },
  { id: "replied", label: "Replied", statuses: ["replied", "booked"] },
  { id: "unusable", label: "Not usable", statuses: ["rejected", "no_buyer", "suppressed", "unsubscribed", "bounced"] },
];

/** The group a status belongs to, or undefined for an unknown status. */
export const statusGroup = (status: string | null | undefined): StatusGroup | undefined => STATUS_GROUPS.find((g) => !blank(status) && g.statuses.includes(status));

/** The raw statuses of a group id, for a database filter; empty for an unknown id. */
export const statusesOf = (id: string): string[] => STATUS_GROUPS.find((g) => g.id === id)?.statuses ?? [];

/** The statuses a Leads page chip filters on: the group's, without rejected (those leads have their own tab and All leads hides them). The group keeps rejected because Home counts the whole group. */
export const chipStatuses = (id: string): string[] => statusesOf(id).filter((s) => s !== "rejected");

export type BadgeKind = "ok" | "warn" | "bad" | "wait" | "idle";

const KINDS: Record<string, BadgeKind> = {
  scraped: "wait", cleaned: "wait", enriched: "ok", signalled: "ok", selected: "ok", drafted: "wait", sent: "ok", replied: "ok", booked: "ok",
  rejected: "idle", no_buyer: "idle", suppressed: "bad", unsubscribed: "bad", bounced: "bad",
};

/** StatusBadge kind for a lead status: ok = usable or done, wait = still moving, idle = dropped quietly, bad = a hard stop. Unknown is idle. */
export const statusKind = (status: string | null | undefined): BadgeKind => (blank(status) ? "idle" : KINDS[status] ?? "idle");

// Reject reasons

/**
 * Plain sentence per reject reason. Sources: gtm/clean.py (clean_decision, run_clean), gtm/select.py (select_decision, blocked_reason),
 * gtm/draft.py (run_draft skips), the Review page ("operator"), gtm/sheet_verify.py, and the strings web/lib/metrics.ts whereLeadsDie builds.
 */
export const REJECT_REASONS: Record<string, string> = {
  closed: "The business is marked permanently closed.",
  no_website: "It has no usable website, only a booking or social page or nothing at all.",
  not_us: "It is not in the US.",
  not_a_clinic: "Its name or categories say school, academy or training, not a clinic.",
  day_spa: "It is a day spa, and we only contact medical spas.",
  category: "Its name and categories do not say it is a medical spa.",
  chain: "It belongs to a chain or a group of locations, not an independent.",
  low_yield_category: "Only its name says med spa; its categories do not list Medical spa.",
  duplicate_domain: "Another lead already uses the same website.",
  operator: "You skipped it on the Review page.",
  not_signalled: "It has not been through the signals step yet.",
  no_email: "There is no verified owner email.",
  consumer_microsoft: "The owner's email is a consumer Outlook or Hotmail address, which sends our mail to Junk.",
  no_handoff: "The research found no usable angle to write about.",
  suppressed: "Its email or website is on the do-not-contact list.",
  already_contacted: "Someone at this company or website was already contacted.",
  "sheet: already contacted or suppressed": "A sheet row for a company already contacted or on the do-not-contact list.",
  "rejected, no reason": "Rejected, and no reason was saved.",
  "no_buyer: owner named": "No verified email, although the owner is named.",
  "no_buyer: no owner found": "No owner could be found.",
  touch1_exists: "It already has a first email (for example one that bounced). Needs your decision.",
  no_touch1_text: "There is no fixed first email for its angle yet.",
  no_owner_name: "The owner's name is missing, or starts with a title such as Dr.",
};

/** Plain sentence for a reject reason; "n/a" when empty, the raw value with underscores as spaces when unknown. */
export const rejectReason = (reason: string | null | undefined): string => (blank(reason) ? "n/a" : REJECT_REASONS[reason.trim()] ?? humanize(reason.trim()));
