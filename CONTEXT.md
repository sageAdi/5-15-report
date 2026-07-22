# 5-15 Report

Personal weekly reporting and Zoho timesheet drafting for developers.

## Language

**Daily Entry**:
A narrative log of work done on one calendar day for the 5-15 report.
_Avoid_: Timesheet row, time log

**Zoho Timesheet Draft**:
A Sun–Sat grid of project/job/work-item rows with hours-per-day, ready to copy into Zoho People Weekly Log.
_Avoid_: Weekly report, daily entry

**Stand-up Row**:
A fixed recurring Zoho timesheet row under job Stand-up that is applied every week before work allocation.
_Avoid_: Meeting entry, default entry (ambiguous)

**Work Row**:
A non–Stand-up Zoho timesheet row grouped from one or more Daily Entries that share a work item theme.
_Avoid_: Task, ticket (unless referring to Jira specifically)

**Work Item**:
The free-text task title shown on a Zoho timesheet row.
_Avoid_: Short title (app field), description

**Playwright Fill**:
A local headed Chromium session started from Weekly Review that fills Zoho People Weekly Log from a Zoho Timesheet Draft and never clicks Save.
_Avoid_: API sync, scraper, auto-submit

**Fill Bookmarklet**:
A fallback browser bookmark or userscript that reads a Zoho Timesheet Draft from the clipboard and fills Zoho People Weekly Log in the current session.
_Avoid_: Primary fill path (prefer Playwright Fill)
