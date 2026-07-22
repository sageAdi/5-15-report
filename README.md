# 5-15 Report App

Cloud web app for daily work notes, AI-generated weekly 5-15 reports, Monday review, and email preparation for your manager.

## Stack

- **Next.js 15** (App Router)
- **Supabase** (PostgreSQL + Auth magic links)
- **Google Gemini** (report generation)
- **Microsoft Graph** (Outlook drafts — disabled by default)

## Setup

1. Install dependencies:

```bash
npm install
```

2. Copy environment variables:

```bash
cp .env.example .env.local
```

3. Apply the database schema (creates `public.users` and related tables):

```bash
npm run db:migrate
```

Or paste [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) into the Supabase **SQL Editor** and run it. Set `DATABASE_PASSWORD` (Database settings → Database password) in `.env` if using the script.

4. Configure Supabase Auth:
   - Authentication → Providers → enable **Email**
   - Authentication → URL Configuration:
     - Site URL: `http://localhost:3000`
     - Redirect URLs: `http://localhost:3000/auth/callback`
   - Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`

5. Set `GEMINI_API_KEY` (from [AI Studio](https://aistudio.google.com/apikey)) and keep `OUTLOOK_ENABLED=false` until Microsoft Graph is available.

6. Run locally:

```bash
npm run dev
```

7. (Optional) Zoho Weekly Log fill via Playwright — one-time browser install:

```bash
npx playwright install chromium
```

On Weekly Review, generate a Zoho draft, then **Fill in Zoho browser**. The app opens headed Chromium (login profile under `.local/`), fills the grid, and never clicks Save. Local `npm run dev` only — not on Vercel.

## Auth (current)

Sign in uses a **Supabase email magic link**. Microsoft Entra ID login is deferred until admin approval is available.

## Outlook drafts

Outlook Graph draft creation is gated by `OUTLOOK_ENABLED`:

- `false` (default): Approve saves the report as `approved`. Use **Copy report** or **Open in mail app** on Weekly Review.
- `true`: When a Microsoft Graph access token is also available, Approve creates an Outlook draft and sets status `draft_created`.

## Phase 1 Features

- Magic-link sign-in
- User settings (manager, timezone, CC)
- Daily entry CRUD with draft/finalized status
- AI weekly report generation from finalized entries (previous Mon–Fri)
- Weekly review, edit, approve
- Copy / mailto helpers when Outlook is disabled
- Report history
- Cron reminder endpoint (`/api/cron/reminders`) for Vercel Cron

## Phase 2 (Deferred)

- Manager aggregation from direct reports
- Manager review UI
- Full RLS policies for manager access to approved team reports
- Re-enable Microsoft OAuth + Outlook Graph drafts

## AI-DLC Artifacts

Workflow artifacts live under `aidlc-docs/` per AI-DLC minimal flow.
