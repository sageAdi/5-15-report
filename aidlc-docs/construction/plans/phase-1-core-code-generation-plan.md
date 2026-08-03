# Code Generation Plan — phase-1-core

## Unit: phase-1-core (Phase 1)

- [x] 1. Scaffold Next.js project (`package.json`, configs, Tailwind)
- [x] 2. Add Supabase schema migration with RLS policies
- [x] 3. Add shared types and lib utilities (dates, supabase, auth)
- [x] 4. Implement Microsoft auth (NextAuth + Azure AD)
- [x] 5. Build pages: login, settings, daily entry, weekly review, history
- [x] 6. Build API routes: entries, reports, generate, approve, cron reminders
- [x] 7. Implement AI report generation service (OpenAI)
- [x] 8. Implement Outlook draft service (Microsoft Graph)
- [x] 9. Add README and `.env.example`
- [x] 10. Run build and fix errors

## Traceability

| Step | Requirements |
|---|---|
| 2–4 | FR-1, FR-2, NFR-1, NFR-2 |
| 5–6 | FR-3, FR-5, FR-6, FR-7 |
| 7 | FR-4 |
| 8 | FR-5 |

## Scoped Enhancement — Grounded 5-15 Report Quality (Approved 2026-08-03)

- [x] 11. Update `lib/ai-report.ts` prompt and section order for a grounded, balanced 4–6 achievement summary.
- [x] 12. Validate model section payloads before templating and preserve the source-title fallback for malformed responses.
- [x] 13. Add focused report-generation unit tests and a runnable test script.
- [x] 14. Run report-generation tests, typecheck, and production build; record results in the code summary.

| Step | Requirements |
|---|---|
| 11–14 | FR-4, NFR-1, Security Baseline |
