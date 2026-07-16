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
