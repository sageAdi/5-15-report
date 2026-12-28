-- Daily entries no longer have a draft/finalized status (see docs/adr/0002-no-daily-entry-finalization.md).
-- Idempotent. Apply only after the app version that stops writing `status` is deployed.

alter table public.daily_entries drop column if exists status;
drop type if exists entry_status;
