-- Why a first email bounced: address (bad mailbox, 5.1.1 and the like) or policy (their server refused us, 5.7.1). Set when a bounce is read; empty for older bounces and for touches that did not bounce.
alter table touches add column if not exists bounce_kind text check (bounce_kind in ('address', 'policy'));
