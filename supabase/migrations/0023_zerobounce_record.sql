-- ZeroBounce verdict on the lead (2026-12-10 bounce rate v2). All nullable, no backfill. Applied with the owner's yes.
alter table leads
  add column if not exists zb_status text,
  add column if not exists zb_sub_status text,
  add column if not exists zb_checked_at timestamptz;
