# Code Summary — phase-1-core

Phase 1 Next.js scaffold implementing developer workflow from `5-15-report-spec.md`.

## Application Structure

- `app/` — pages and API routes
- `components/` — shared UI shell
- `lib/` — auth, Supabase, dates, AI, Graph
- `types/` — shared TypeScript types
- `supabase/migrations/` — database schema

## Key Flows

1. Microsoft login → user profile in Supabase
2. Daily entries → draft/finalized
3. Generate report → OpenAI grounded summarization
4. Review/edit → approve → Graph Outlook draft
