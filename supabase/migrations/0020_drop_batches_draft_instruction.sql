-- Drops the unused batches.draft_instruction column (the redraft instruction was removed with the Touch 1 rewrite, 2026-11-30).
-- NOT applied. Apply only AFTER the touch1-rewrite branch is deployed to the VM (the old deployed redraft code still writes this column) and with the owner's yes.
alter table batches drop column if exists draft_instruction;
