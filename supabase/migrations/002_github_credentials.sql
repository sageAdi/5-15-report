-- Add GitHub credentials to users table (idempotent)

alter table public.users
  add column if not exists github_username text,
  add column if not exists github_pat text;
