# Requirements — 5-15 Report App

## Intent Analysis Summary

| Dimension | Assessment |
|---|---|
| Clarity | Clear — detailed spec provided |
| Request Type | New project |
| Scope | System-wide (web app + cloud integrations) |
| Complexity | Moderate — multi-integration but well-defined Phase 1 |
| Depth | Minimal |

## User Request

Build a cloud-based 5-15 weekly report web app from `5-15-report-spec.md` using AI-DLC minimal flow.

## Functional Requirements

### FR-1 Authentication
- Microsoft sign-in only (Entra ID / Azure AD).
- Session-based access to all app features.

### FR-2 User Profile & Settings
- Store: full name, work email, role (`developer` | `manager`), timezone, manager name/email, CC list.
- Editable settings page.

### FR-3 Daily Entry
- Create/edit daily work entries: date, title, work done, Jira title/description, optional section override, optional importance, status (`draft` | `finalized`).
- Finalize entries when ready; editable until weekly approval.

### FR-4 Weekly Report Generation
- Source window: previous Monday–Friday (weekends excluded), user timezone.
- Use only finalized daily entries.
- AI classifies into Achievements, Challenges, Opportunities, Plans without inventing facts.
- Developer template with fixed section order and lettered bullets; omit empty sections.
- Flag low confidence when source material is weak.

### FR-5 Weekly Review & Approval
- Monday 9:00 AM IST: prepare weekly draft for review.
- Review screen shows raw source entries + generated draft; user edits before approval.
- On approval: create Outlook draft via Microsoft Graph (no send permission).
- Re-approval creates new draft; prior draft marked superseded.

### FR-6 Report History
- List past weekly reports with status and dates.

### FR-7 Reminders (Phase 1 structure)
- Weekday 6:00 PM IST reminder if no finalized entry.
- Monday 9:00 AM IST review reminder.
- Implement via scheduled job endpoint (Vercel Cron).

### FR-8 Phase 2 Deferred
- Manager aggregation, direct-report approved report access, manager selections — schema prepared, UI/API stubbed.

## Non-Functional Requirements

### NFR-1 Hosting
- Next.js on Vercel; Supabase PostgreSQL with RLS.

### NFR-2 Security
- RLS: users access own data; managers access approved direct-report weekly reports only.
- Minimum Graph scopes: profile + mail draft creation (no send-mail).

### NFR-3 AI
- OpenAI for grounded summarization only.

### NFR-4 Timezone
- All week boundaries and reminders respect user timezone (default Asia/Kolkata).

## Key Requirements Summary

Phase 1 delivers auth, settings, daily entries, AI weekly generation, Monday review/approval, Outlook draft creation, history, and reminder cron hooks. Manager workflow and multi-user hierarchy follow in Phase 2.
