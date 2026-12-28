---
name: LogBridge
colors:
  primary: "#1e293b" # Slate 800
  on-primary: "#ffffff"
  primary-container: "#2563eb" # Brand Blue (Tailwind Blue-600)
  on-primary-container: "#ffffff"
  secondary: "#475569" # Slate 600
  on-secondary: "#ffffff"
  background: "#f8fafc" # Slate 50
  on-background: "#0f172a" # Slate 900
  surface: "#ffffff"
  on-surface: "#0f172a"
  surface-variant: "#f1f5f9" # Slate 100
  on-surface-variant: "#334155" # Slate 700
  outline: "#cbd5e1" # Slate 300
  outline-variant: "#e2e8f0" # Slate 200
  error: "#ef4444" # Red 500
  on-error: "#ffffff"
  error-container: "#fee2e2" # Red 100
  on-error-container: "#991b1b" # Red 800
  success: "#22c55e" # Green 500
  on-success: "#ffffff"
  success-container: "#dcfce7" # Green 100
  on-success-container: "#166534" # Green 800
  warning: "#f59e0b" # Amber 500
  on-warning: "#ffffff"
  warning-container: "#fef3c7" # Amber 100
  on-warning-container: "#92400e" # Amber 800
typography:
  display-lg:
    fontFamily: Inter, system-ui, sans-serif
    fontSize: 48px
    fontWeight: "700"
    lineHeight: 56px
    letterSpacing: -0.02em
  display-md:
    fontFamily: Inter, system-ui, sans-serif
    fontSize: 36px
    fontWeight: "700"
    lineHeight: 44px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter, system-ui, sans-serif
    fontSize: 24px
    fontWeight: "600"
    lineHeight: 32px
  headline-md:
    fontFamily: Inter, system-ui, sans-serif
    fontSize: 20px
    fontWeight: "600"
    lineHeight: 28px
  body-lg:
    fontFamily: Inter, system-ui, sans-serif
    fontSize: 18px
    fontWeight: "400"
    lineHeight: 28px
  body-md:
    fontFamily: Inter, system-ui, sans-serif
    fontSize: 16px
    fontWeight: "400"
    lineHeight: 24px
  body-sm:
    fontFamily: Inter, system-ui, sans-serif
    fontSize: 14px
    fontWeight: "400"
    lineHeight: 20px
  label-lg:
    fontFamily: Inter, system-ui, sans-serif
    fontSize: 16px
    fontWeight: "600"
    lineHeight: 24px
  label-md:
    fontFamily: Inter, system-ui, sans-serif
    fontSize: 14px
    fontWeight: "600"
    lineHeight: 20px
  label-sm:
    fontFamily: Inter, system-ui, sans-serif
    fontSize: 12px
    fontWeight: "600"
    lineHeight: 16px
    letterSpacing: 0.05em
rounded:
  xs: 4px
  sm: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
spacing:
  unit: 8px
  container-padding: 24px
  card-gap: 16px
  section-margin: 32px
components:
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: "{spacing.container-padding}"
  button-primary:
    backgroundColor: "{colors.primary-container}"
    textColor: "{colors.on-primary-container}"
    typography: "{typography.label-md}"
    rounded: "{rounded.DEFAULT}"
    height: 40px
    padding: "0 16px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    typography: "{typography.label-md}"
    rounded: "{rounded.DEFAULT}"
    height: 40px
    padding: "0 16px"
  input-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-md}"
    rounded: "{rounded.DEFAULT}"
    padding: "10px 14px"
  badge-success:
    backgroundColor: "{colors.success-container}"
    textColor: "{colors.on-success-container}"
    rounded: "{rounded.full}"
    padding: "4px 12px"
  badge-warning:
    backgroundColor: "{colors.warning-container}"
    textColor: "{colors.on-warning-container}"
    rounded: "{rounded.full}"
    padding: "4px 12px"
  badge-error:
    backgroundColor: "{colors.error-container}"
    textColor: "{colors.on-error-container}"
    rounded: "{rounded.full}"
    padding: "4px 12px"
  icon-success:
    textColor: "{colors.success}"
  icon-warning:
    textColor: "{colors.warning}"
  icon-error:
    textColor: "{colors.error}"
  side-nav:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    width: 240px
    padding: "24px 16px"
  nav-link-active:
    textColor: "{colors.primary-container}"
    typography: "{typography.label-md}"
  nav-link-inactive:
    textColor: "{colors.secondary}"
    typography: "{typography.label-md}"
---

# LogBridge Design System

This document is the visual identity specification and design system guidelines for **LogBridge**. It is configured to be ingested by Google Stitch and agentic coding workflows to generate clean, consistent, and highly accessible user interfaces.

---

## 🧭 Global Navigation Consistency

To avoid visual variation between screens, every view in the application (except the Login page) must use the identical, left-side navigation panel styled using the `components.side-nav` token:

1. **Branding (Top-aligned)**:
   - Text label: "LogBridge" (using `typography.headline-md`).
   - Active hover state triggers a transition to `colors.primary-container`.
2. **Navigation Items (Vertical stack)**:
   - Core links: **Home**, **Log Work**, **Weekly Report**, **History**, and **Settings**.
   - **Active State** (`components.nav-link-active`): Highlighted using the brand accent `colors.primary-container` (#2563eb) with a left-edge indicator border.
   - **Inactive State** (`components.nav-link-inactive`): Colored in secondary text `colors.secondary` (#475569) with a smooth transition to active styling on hover.
3. **Profile & Sign Out (Bottom-aligned)**:
   - User profile info showing the user's logged-in email.
   - A clean "Sign Out" action button.

---

## 🎨 Visual Identity & Principles

LogBridge is a professional utility that developers and managers use daily or weekly. The design must be:
- **Clean and Focused**: Low cognitive load. Keep UI noise to a minimum so that the focus remains on writing notes and reviewing weekly drafts.
- **Accessible**: Strong contrast ratios conforming to WCAG 2.1 AA standards. High readability for text sections.
- **Responsive**: Sidebar collapses into a mobile bottom bar or hamburger menu for mobile viewports.
- **Icons over text where feasible**: Use an icon instead of a text label wherever the action is universally understood (delete, edit, copy, close, add, settings, calendar navigation). Render icons with `components/svg-icon.tsx` from SVGs in `public/icons/`. Every icon-only button needs an `aria-label` and a `title` tooltip. Keep text labels on primary actions (Save, Generate, Approve) and on anything an icon would make ambiguous.

---

## 🧩 Component Library (shadcn/ui)

UI primitives come from [shadcn/ui](https://ui.shadcn.com) (Tailwind v3 build, `new-york` style), generated into `components/ui/`. Use them instead of hand-styled elements: `Button` (variants `default`, `outline`, `ghost`, `link`, `destructive`; size `icon` for icon-only buttons), `Card`, `Input`, `Textarea`, `Label`, `Select`, `Tabs`, `Table`, `Badge` (`success`, `warning`, `info`), `Alert` (`warning`, `info`, `success`), `Popover`, `Collapsible`, `Separator`.

- Theme tokens live as CSS variables in `app/globals.css` and map to the colors above (`--primary` = brand blue-600, neutrals = Slate). Prefer token classes (`bg-primary`, `text-muted-foreground`, `border`) over raw palette classes.
- Add new primitives with `pnpm dlx shadcn@2.3.0 add <name>` (2.3.0 is the last CLI that targets Tailwind v3).
- Icons still render with `components/svg-icon.tsx`; `lucide-react` is only used inside shadcn primitives.

---

## 🎛️ Layout Templates & Screen Consistency

To achieve total layout consistency across all views:
1. **Background Color**: Every page must use the background color `colors.background` (#f8fafc) behind the content workspace.
2. **Page Containment & Spacing**:
   - The main workspace (excluding the sidebar) must be contained in a centered container with a maximum width of `1280px` (`max-w-7xl`).
   - Use standard padding of `spacing.container-padding` (`24px`) on the sides, and a vertical page margin of `spacing.section-margin` (`32px`).
3. **Screen Headers**:
   - Each page must have a left-aligned header title using `typography.headline-lg` (`24px`, weight `600`) and styled with `colors.primary`.
4. **Card Standardization**:
   - Content groupings, logs, details, and editor blocks must reside inside cards styled with `components.card` (white background, standard padding, and `12px` rounded corners).
   - Cards in lists must use a gap of `spacing.card-gap` (`16px`) for visual separation.
5. **Form Field & Button Consistency**:
   - All input controls (text inputs, selects, dropdowns, textareas) must use `components.input-field` (white surface, Slate-300 outline, `8px` rounded corners, and vertical/horizontal padding `10px 14px`).
   - Standard action buttons must always align to the bottom right of form blocks, placing primary actions (`components.button-primary`) in brand blue and secondary actions (`components.button-secondary`) in outline Slate.

---

## 📐 Page Guidelines & Wireframes

Here is how the main screens should be structured:

### Week Picker (shared)
Every screen that works on one week uses `components/week-picker.tsx`: ‹ › buttons to step one week, and a "📅 Dec 7 – 11, 2026" button that opens a Mon–Fri calendar where clicking a row selects that week (plus "Go to this week"). It sits in the page header, right-aligned. Don't build a second week selector.

### 1. Log Work Screen
Allows users to log task entries one day at a time or a whole week at once. Two tabs:
- **Header**: Left-aligned "Log Work" title.
- **Daily Entry tab**: a Day Picker (`components/day-picker.tsx`, same look as the Week Picker) in the page header. Picking a date loads that day's entry straight into the form; there is no separate list. Days with several entries show switcher pills plus a plus-icon "New entry" pill. Footer: a trash icon button (Delete, with tooltip and aria-label) and Save. Entries have no draft/finalized status. Use icon-only buttons for universally understood actions (delete); keep text on primary actions.
- **Both tabs** are built from the same parts in `app/daily-entry/entry-ui.tsx` (EntryCard, EntryRow, DateBadge), so the daily form is one row of the weekly layout.
- **Weekly Entry tab**: a Mon–Fri table for the week chosen with the shared Week Picker in the page header (shown only on this tab). One editable row per day (title + what was done), a plus icon button to add extra entries on a day, and a "Save week" button. When GitHub credentials are set in Settings, "Fill week from GitHub" writes one AI summary per day into the table for review before saving; otherwise a note links to Settings.
- **Daily Entry Form**:
  - **Date** (using standard date input).
  - **Short Title** (using `components.input-field` text input).
  - **What Was Done** (using `components.input-field` textarea for work done).
  - **Action**: "Add Entry" button (`components.button-primary`) aligned to the bottom right of the form.

### 2. Weekly Report Screen (`/weekly-review`)
Crucial Monday morning flow.
- **Header**: Left-aligned "Weekly Report" title.
- **Week Selector**: the shared Week Picker (`components/week-picker.tsx`) in the page header.
- **Layout Tabs**: Tabs to switch between two main sub-views:
  1. **5-15 Report**:
     - The AI-Generated Draft report inside a `components.card` text editor.
       - Formatted in the 4 fixed sections: Achievements, Challenges, Opportunities, and Plans.
       - Interactive edit mode allowing direct text correction.
       - Action buttons below the editor: "Approve" and "Save edits" (text), then icon buttons for Copy report (copy icon) and Open in mail app (mail icon).
  2. **Zoho Timesheet**:
     - **Header Actions**: "Generate Zoho draft" (text) and a copy-icon Copy JSON button.
     - **Constant Rows Editor**: A collapsible panel for editing the rows added every week (job, work item, Mon–Fri minutes), with a plus-icon Add row, a trash-icon remove per row, "Save constant rows" and "Reset to defaults".
     - **Timesheet Summary & Grid**:
       - Summary text displaying the week range, total hours, and grouping method.
       - A responsive timesheet data table containing columns for `#`, `Project`, `Job`, `Work item`, date columns (`MM-DD`), and `Total`.
- **Note**: No daily source entries are displayed directly on this screen.

### 3. History Screen
Review archived status.
- **Header**: Left-aligned "History" title.
- **Content Panels**: Contains historical records for both types of generated documents:
  - **5-15 Reports History**: Table or list of approved weekly 5-15 reports showing week range, email subject, and contents.
  - **Zoho Timesheet History**: Table or list of generated Zoho timesheets showing week start/end, total hours, and consolidated work items.

### 4. Settings Screen
Profile configuration.
- **Header**: Left-aligned "Account Settings" title.
- **Form Cards**: Full Name, Work Email, Manager's Email, CC List (comma-separated emails), Timezone selector grouped in standard cards.
- **Save Actions**: "Save Settings" button aligned to the bottom right.
