# 5-15 Report App Summary

## Goal

Build a cloud-based web app where a user can:

- Add daily work notes from phone or laptop
- Convert finalized weekly notes into a 5-15 report using AI
- Review and edit the generated report every Monday
- Create an Outlook draft for the manager after explicit approval
- Access report history from anywhere

The system should support both:

- Developer weekly reports
- Reporting manager weekly reports based on their own work plus approved reports from direct reports

## Agreed Scope

### In Scope

- Web app accessible anywhere
- Microsoft sign-in
- Cloud-backed database
- Daily entry form
- Weekly AI-generated report
- Monday review and approval flow
- Outlook draft creation through Microsoft Graph
- Report history
- Roles for developer and reporting manager
- Data model prepared for multi-user and reporting hierarchy

### Out of Scope for v1

- Outlook auto-send
- Jira API integration
- Attachments
- Company directory sync
- Admin portal beyond basic settings

## Weekly Report Rules

- Weekly source window: previous Monday to previous Friday
- Weekends are excluded from both subject and report content
- Reports are generated in the user's local timezone
- Only finalized daily entries are used for generation
- Users can edit daily entries until weekly approval
- If entries change after approval, a new report draft must be generated

## Developer Report Template

### Subject

`5-15 <Your Name> <MM/DD/YYYY> - <MM/DD/YYYY>`

### Body Structure

```text
Hi <Manager First Name>,
Please find below my 5-15 report for the week
1. Achievements:
a. ...
2. Challenges:
a. ...
3. Opportunities:
a. ...
4. Plans:
a. ...
Thanks,
<Your Name>
```

### Formatting Rules

- Keep the four sections in fixed order
- Use lettered bullets such as `a.`, `b.`, `c.`
- Omit empty sections entirely
- Allow AI to rewrite into concise manager-ready language
- Do not allow AI to invent facts

## Reporting Manager Mode

- Same overall email structure as developer mode
- Includes the manager's own work plus selected highlights from approved direct-report weekly reports
- Managers can see approved weekly reports from direct reports
- Managers cannot see raw daily notes from direct reports
- Team highlights must be manually reviewed and selected before inclusion

## User Workflow

### Daily Workflow

- Open the app on phone or laptop
- Add one or more task entries for the day
- Each entry includes:
  - Date
  - Short title or task summary
  - What was done
  - Jira title
  - Jira description
  - Optional section override
  - Optional importance
  - Status
- Finalize the entries when ready

### Monday Workflow

- On Monday at 9:00 AM IST, the app prepares the weekly draft for review
- The user receives a reminder to review it
- The review screen shows:
  - Raw source entries
  - Generated report draft
- The user can edit the final report before approval
- On approval, the app creates an Outlook draft
- If approved again later, a new Outlook draft is created and the older one is marked superseded

## Reminders

- Weekday reminder at 6:00 PM IST if no finalized entry exists for that day
- Monday reminder at 9:00 AM IST to review the generated weekly report

## Recommended Tech Stack

- Frontend and backend: Next.js
- Hosting: Vercel
- Database: Supabase
- Authentication: Microsoft login
- Outlook integration: Microsoft Graph
- AI report generation: OpenAI

## Core Data Model

### Users

- Full name
- Work email
- Role
- Timezone
- Manager name
- Manager email
- CC list

### Reporting Relationships

- Manager user id
- Report user id

### Daily Entries

- User id
- Date
- Short title
- Work done
- Jira title
- Jira description
- Optional section override
- Optional importance
- Status: `draft` or `finalized`

### Weekly Reports

- User id
- Week start
- Week end
- Mode: `developer` or `manager`
- Generated body
- Edited body
- Approved body
- Status: `generated`, `edited`, `approved`, or `draft_created`
- Confidence flag

### Weekly Report Sources

- Link weekly reports to the daily entries or approved team reports used to generate them

### Outlook Drafts

- Weekly report id
- Microsoft Graph draft id
- Draft link if available
- Superseded flag

### Manager Selections

- Manager weekly report id
- Source employee weekly report id
- Selected highlights or snippets

## Security and Permissions

- Microsoft login only
- Use minimum Microsoft Graph permissions needed for profile access and draft creation
- Do not request send-mail permission in v1
- Enforce access control at the database level
- Users can access only their own daily entries and weekly reports
- Managers can additionally access approved weekly reports of direct reports

## AI Generation Rules

- Use only grounded source material
- Summarize and classify user-entered work into:
  - Achievements
  - Challenges
  - Opportunities
  - Plans
- Keep language concise and manager-readable
- If source material is weak, generate a sparse draft and flag low confidence
- Do not fabricate accomplishments, blockers, or future plans

## Suggested Pages

- `Login`
- `Settings`
- `Daily Entry`
- `Weekly Review`
- `History`
- `Manager Review` in phase 2

## Delivery Plan

### Phase 1

- Auth and settings
- Daily entry flow
- Weekly generation flow
- Weekly review and edit screen
- Outlook draft creation
- Reminder and Monday scheduling

### Phase 2

- Multi-user support in practice
- Reporting hierarchy workflows
- Manager aggregation and review flow

## Main Risks

- Microsoft OAuth and Graph setup is the most likely integration friction
- AI output quality depends on how structured the daily input is
- Manager mode adds real access-control and workflow complexity, so it should follow the developer workflow
