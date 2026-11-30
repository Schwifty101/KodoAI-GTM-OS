-- Touch 1 opener tag (design docs/superpowers/specs/2026-11-29-touch1-rewrite-design.md, 5.2). Applied by the owner only (approved 2026-11-30).
alter table touches add column if not exists opener text check (opener in ('story','builder','story_edited','builder_edited'));
