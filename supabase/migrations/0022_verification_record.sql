-- Save what the email checks said (2026-12-09 bounce reduction). All nullable, no backfill. Applied by the owner only.
alter table leads
  add column if not exists hunter_status text,
  add column if not exists hunter_score int,
  add column if not exists verified_at timestamptz,
  add column if not exists nb_result text,
  add column if not exists nb_flags text[],
  add column if not exists nb_checked_at timestamptz;
