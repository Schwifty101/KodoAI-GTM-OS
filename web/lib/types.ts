export const STATUSES = [
  "scraped", "cleaned", "rejected", "enriched", "no_buyer", "signalled", "selected",
  "drafted", "sent", "replied", "booked", "bounced", "suppressed", "unsubscribed",
] as const;
export const VECTORS = ["conversion_recovery", "capacity", "rebooking_retention"] as const;

export type Evidence = { text: string; url: string; quote: string; date?: string };
export type SignalRecord = {
  current_signal: Evidence | null;
  relevant_handoff: Evidence | null;
  likely_objective?: string | null;
  reason_to_respond?: string | null;
  platform?: string | null;
  judged_on?: string;
};

export type Lead = {
  id: string;
  name: string;
  city: string | null;
  state: string | null;
  domain: string | null;
  website: string | null;
  status: string;
  vector: string | null;
  signal_led: boolean;
  approved: boolean;
  owner_name: string | null;
  owner_title: string | null;
  owner_email: string | null;
  email_source: string | null;
  select_reason: string | null;
  reject_reason: string | null;
  rating: number | null;
  review_count: number | null;
  signal: SignalRecord | null;
  batch_id: string | null;
  batch_no: number | null;
  tz: string | null;
  created_at: string;
  batches: { name: string } | null;
};

export const LEAD_COLUMNS =
  "id,name,city,state,domain,website,status,vector,signal_led,approved,owner_name,owner_title,owner_email,email_source,select_reason,reject_reason,rating,review_count,signal,batch_id,batch_no,tz,created_at,batches(name)";

export type Mailbox = {
  id: string; address: string; daily_cap: number; enabled_on: string | null; paused: boolean; paused_reason: string | null;
  ramp_from: string | null; replies_checked_at: string | null; allowance_today: number | null; allowance_date: string | null;
};
export type TouchStatus = "drafted" | "held" | "edited" | "approved" | "scheduled" | "sending" | "sent" | "cancelled";
export type Touch = {
  id: string; lead_id: string; touch_no: number; status: TouchStatus; subject: string | null; body: string | null; objective: string | null;
  scheduled_for: string | null; sent_at: string | null; outcome: string | null;
  send_at: string | null; approved_at: string | null; problems: string[]; gmail_thread_id: string | null; opener: string | null;
  leads: { name: string; owner_email: string | null; status: string; mailbox_id: string | null } | null;
};

export type BatchMetrics = {
  batch_id: string; name: string; created_at: string;
  scraped: number; cleaned: number; enriched: number; signalled: number; signal_led: number; drafted: number;
  sent: number; bounced: number; replied: number; positive: number; booked: number;
  apify_usd: number; hunter_credits: number; serper_queries: number; groq_tokens: number;
  apify_usd_per_lead: number | null; apify_usd_per_verified_email: number | null; hunter_credits_per_verified_email: number | null;
};

export type Setting = { key: string; value: unknown; updated_at: string };
export type Job = {
  id: string; kind: string; payload: { argv?: string[] } & Record<string, unknown>; status: string; run_after: string;
  started_at: string | null; finished_at: string | null; attempts: number; result: unknown; error: string | null; created_at: string;
};
export type SpendRow = { provider: string; units_today: number; usd_today: number; units_month: number; usd_month: number };

export type Coverage = {
  id: string; seq: number; metro_rank: number; metro: string; state: string; tile: string;
  status: "pending" | "running" | "done" | "failed"; places_found: number | null; new_leads: number | null; saturated: boolean;
  queries_run: number | null; scrape_batch_id: string | null; error: string | null; started_at: string | null; scraped_at: string | null;
};
