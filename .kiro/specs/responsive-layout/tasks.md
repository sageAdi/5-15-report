# Implementation Plan: Responsive Layout

## Overview

Make 4 targeted responsive changes across 3 files to ensure all pages work cleanly on mobile viewports. Changes are purely Tailwind class adjustments and a new mobile card-list component — no new dependencies or architectural changes required.

## Tasks

- [x] 1. Fix daily-entry form grid for mobile
  - In `app/daily-entry/page.tsx`, change the 2-column form grid from `grid-cols-2` to `grid-cols-1 sm:grid-cols-2` so the Date and Short Title fields stack vertically on small screens
  - _Requirements: responsive form layout on mobile_

- [x] 2. Add mobile card-list layout to daily-entry entries section
  - In `app/daily-entry/page.tsx`, add a card-list view rendered only on mobile (`block md:hidden`) alongside the existing table (`hidden md:block`)
  - Each card shows: date + status badge on one row, title below, truncated `work_done` text, and Edit/Finalize action buttons
  - The existing table markup must remain unchanged for `md:` and above
  - _Requirements: entries readable and actionable on mobile without horizontal scroll_

- [x] 3. Fix weekly-review Zoho tab button row wrapping
  - In `app/weekly-review/page.tsx`, change the Zoho tab header from a single `flex items-start justify-between` row to a stacked mobile layout: description text above, buttons wrapping below
  - Each button in the row should be `w-full sm:w-auto` so they fill the screen on mobile and auto-size on larger viewports
  - _Requirements: Zoho tab controls accessible on mobile without overflow_

- [x] 4. Fix week picker overflow in weekly-review PageHeader
  - In `app/weekly-review/page.tsx`, wrap the `(start to end)` date range string inside the PageHeader in a `hidden sm:inline` span so it is hidden on small viewports and does not push the week picker off-screen
  - _Requirements: PageHeader week picker fits within mobile viewport_

- [x] 5. Tighten page-header children wrapper for wrapping
  - In `components/page-header.tsx`, change the children wrapper div's classes from `mt-4 flex items-center gap-3 md:mt-0` to `mt-3 flex flex-wrap items-center gap-2 md:mt-0` so the week picker and sibling controls wrap to a second line on narrow screens instead of overflowing
  - _Requirements: PageHeader children wrap cleanly on all viewport sizes_

- [x] 6. Commit and push all changes to GitHub
  - Stage all modified files (`app/daily-entry/page.tsx`, `app/weekly-review/page.tsx`, `components/page-header.tsx`)
  - Create a commit with message: `feat: make all pages responsive for mobile viewports`
  - Push the branch to the remote repository
  - _Requirements: changes available in version control_

## Notes

- Tasks are strictly sequential — each task builds on the previous one
- Tasks 1–5 are pure Tailwind class edits; no new packages needed
- Task 6 is a git operation and depends on tasks 1–5 being complete
- No property-based tests are applicable here (UI layout/rendering tasks)

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2"] },
    { "id": 2, "tasks": ["3"] },
    { "id": 3, "tasks": ["4"] },
    { "id": 4, "tasks": ["5"] },
    { "id": 5, "tasks": ["6"] }
  ]
}
```
