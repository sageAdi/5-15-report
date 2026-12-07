# 5-15 Report

Personal weekly reporting and Zoho timesheet drafting app. Next.js (App Router) + TypeScript, Supabase (auth + Postgres), Google GenAI, Zod.

## Where to look

- `5-15-report-spec.md`: product spec
- `GLOSSARY.md`: domain vocabulary; use its terms
- `DESIGN.md`: UI/design notes
- `docs/adr/`: architecture decisions

## Commands

- `npm run dev`: local dev server
- `npm run typecheck` and `npm run lint`: run both before calling work done
- `npm run test:ai-report`: Playwright test for AI report generation
- `npm run db:migrate`: apply Supabase schema

## Security rules

- Never put secrets in code, docs, tests, or logs; use env vars (see `.env.example`).
- Check the authenticated user on every API route and server action; never trust client-supplied user IDs.
- Validate external input with Zod at the boundary.

## Agent skills

### Issue tracker

Issues and specs live as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`), recorded as a `Status:` line in each issue file. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.
