-- 5-15 Report App — initial schema (idempotent)

create extension if not exists "pgcrypto";

do $$ begin
  create type user_role as enum ('developer', 'manager');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type entry_status as enum ('draft', 'finalized');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type report_mode as enum ('developer', 'manager');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type report_status as enum ('generated', 'edited', 'approved', 'draft_created');
exception when duplicate_object then null;
end $$;

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  auth_provider_id text unique not null,
  full_name text not null,
  work_email text unique not null,
  role user_role not null default 'developer',
  timezone text not null default 'Asia/Kolkata',
  manager_name text,
  manager_email text,
  cc_list text[] default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reporting_relationships (
  id uuid primary key default gen_random_uuid(),
  manager_user_id uuid not null references public.users(id) on delete cascade,
  report_user_id uuid not null references public.users(id) on delete cascade,
  unique (manager_user_id, report_user_id),
  check (manager_user_id <> report_user_id)
);

create table if not exists public.daily_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  entry_date date not null,
  short_title text not null,
  work_done text not null,
  jira_title text default '',
  jira_description text default '',
  section_override text,
  importance text,
  status entry_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists daily_entries_user_date_idx on public.daily_entries (user_id, entry_date);

create table if not exists public.weekly_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  week_start date not null,
  week_end date not null,
  mode report_mode not null default 'developer',
  generated_body text,
  edited_body text,
  approved_body text,
  status report_status not null default 'generated',
  confidence_flag boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, week_start, week_end, mode)
);

create table if not exists public.weekly_report_sources (
  id uuid primary key default gen_random_uuid(),
  weekly_report_id uuid not null references public.weekly_reports(id) on delete cascade,
  daily_entry_id uuid references public.daily_entries(id) on delete set null,
  source_weekly_report_id uuid references public.weekly_reports(id) on delete set null,
  check (
    (daily_entry_id is not null and source_weekly_report_id is null)
    or (daily_entry_id is null and source_weekly_report_id is not null)
  )
);

create table if not exists public.outlook_drafts (
  id uuid primary key default gen_random_uuid(),
  weekly_report_id uuid not null references public.weekly_reports(id) on delete cascade,
  graph_draft_id text not null,
  draft_link text,
  superseded boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.manager_selections (
  id uuid primary key default gen_random_uuid(),
  manager_weekly_report_id uuid not null references public.weekly_reports(id) on delete cascade,
  source_employee_weekly_report_id uuid not null references public.weekly_reports(id) on delete cascade,
  selected_highlights text not null
);

alter table public.users enable row level security;
alter table public.reporting_relationships enable row level security;
alter table public.daily_entries enable row level security;
alter table public.weekly_reports enable row level security;
alter table public.weekly_report_sources enable row level security;
alter table public.outlook_drafts enable row level security;
alter table public.manager_selections enable row level security;

create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists users_updated_at on public.users;
create trigger users_updated_at before update on public.users
  for each row execute function public.set_updated_at();

drop trigger if exists daily_entries_updated_at on public.daily_entries;
create trigger daily_entries_updated_at before update on public.daily_entries
  for each row execute function public.set_updated_at();

drop trigger if exists weekly_reports_updated_at on public.weekly_reports;
create trigger weekly_reports_updated_at before update on public.weekly_reports
  for each row execute function public.set_updated_at();

notify pgrst, 'reload schema';
