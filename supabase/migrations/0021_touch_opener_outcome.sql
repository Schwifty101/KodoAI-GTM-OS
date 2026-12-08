-- Touch 1 opener tag: add `outcome` (replaces `builder` for new leads, 2026-12-08) and its edited variant. `builder` stays valid: sent touches carry it. Applied by the owner only.
alter table touches drop constraint if exists touches_opener_check;
alter table touches add constraint touches_opener_check check (opener in ('story','builder','outcome','story_edited','builder_edited','outcome_edited'));
