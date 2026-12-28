-- Per-user Zoho timesheet constant rows (e.g. Stand-ups). Null means use the app defaults. Idempotent.

alter table public.users
  add column if not exists zoho_constant_rows jsonb;
