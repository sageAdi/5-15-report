export type UserRole = "developer" | "manager";
export type EntryStatus = "draft" | "finalized";
export type ReportMode = "developer" | "manager";
export type ReportStatus = "generated" | "edited" | "approved" | "draft_created";

export interface User {
  id: string;
  auth_provider_id: string;
  full_name: string;
  work_email: string;
  role: UserRole;
  timezone: string;
  manager_name: string | null;
  manager_email: string | null;
  cc_list: string[];
  github_username: string | null;
  github_pat: string | null;
  created_at: string;
  updated_at: string;
}

export interface DailyEntry {
  id: string;
  user_id: string;
  entry_date: string;
  short_title: string;
  work_done: string;
  jira_title: string;
  jira_description: string;
  section_override: string | null;
  importance: string | null;
  status: EntryStatus;
  created_at: string;
  updated_at: string;
}

export interface WeeklyReport {
  id: string;
  user_id: string;
  week_start: string;
  week_end: string;
  mode: ReportMode;
  generated_body: string | null;
  edited_body: string | null;
  approved_body: string | null;
  status: ReportStatus;
  confidence_flag: boolean;
  created_at: string;
  updated_at: string;
}

export interface OutlookDraft {
  id: string;
  weekly_report_id: string;
  graph_draft_id: string;
  draft_link: string | null;
  superseded: boolean;
  created_at: string;
}

export interface DailyEntryInput {
  entry_date: string;
  short_title: string;
  work_done: string;
  jira_title?: string;
  jira_description?: string;
  section_override?: string | null;
  importance?: string | null;
  status?: EntryStatus;
}

export interface UserSettingsInput {
  full_name?: string;
  role?: UserRole;
  timezone?: string;
  manager_name?: string | null;
  manager_email?: string | null;
  cc_list?: string[];
  github_username?: string | null;
  github_pat?: string | null;
}

export interface GitHubCommit {
  sha: string;
  repo: string;
  message: string;
  date: string;
  url: string;
}
