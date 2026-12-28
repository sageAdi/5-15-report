import { addDays, format, getDay, parseISO, subDays } from "date-fns";
import { z } from "zod";
import { JOB_NAMES } from "@/docs/zoho";

export const DEFAULT_ZOHO_PROJECT = "ABM - AIPD";
export const DEFAULT_BILLABLE_STATUS = "Billable";
export const TARGET_WEEKDAY_MINUTES = 8 * 60;

export type WeekdayKey = "sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat";

export interface ZohoTimeRow {
  serial_number: number;
  client_name: null;
  project_name: string;
  job_name: string;
  work_item: string;
  billable_status: string;
  time_entries: Record<string, string>;
  total: string;
}

export interface ZohoTimesheetDraft {
  week: {
    start_date: string;
    end_date: string;
    total_hours: string;
  };
  daily_totals: Record<string, string>;
  entries: ZohoTimeRow[];
}

export interface WorkRowAllocation {
  job_name: string;
  work_item: string;
  /** Minutes per yyyy-MM-dd (weekdays only; weekends ignored). */
  minutes_by_date: Record<string, number>;
}

/** A row with the same hours every week (e.g. Stand-ups), applied before LLM work rows. */
export interface ConstantRowTemplate {
  job_name: string;
  work_item: string;
  minutes_by_weekday: Partial<Record<WeekdayKey, number>>;
}

const minutesSchema = z.number().int().min(0).max(TARGET_WEEKDAY_MINUTES);

export const constantRowTemplateSchema = z.object({
  job_name: z.string().trim().min(1).max(100),
  work_item: z.string().trim().min(1).max(200),
  minutes_by_weekday: z
    .object({
      sun: minutesSchema,
      mon: minutesSchema,
      tue: minutesSchema,
      wed: minutesSchema,
      thu: minutesSchema,
      fri: minutesSchema,
      sat: minutesSchema,
    })
    .partial(),
});

export const constantRowsSchema = z.array(constantRowTemplateSchema).max(20);

/** Default constant rows, used when the user has not saved their own. */
export const DEFAULT_STANDUP_TEMPLATES: ConstantRowTemplate[] = [
  {
    job_name: "Stand-up",
    work_item: "Meeting",
    minutes_by_weekday: { mon: 15, tue: 15, wed: 15, thu: 15, fri: 15 },
  },
  {
    job_name: "Stand-up",
    work_item: "AI Engineering team stand up",
    minutes_by_weekday: { mon: 15, wed: 15, fri: 15 },
  },
  {
    job_name: "Stand-up",
    work_item: "AI Dev and Product Stand up",
    minutes_by_weekday: { tue: 15, thu: 15 },
  },
];

const WEEKDAY_KEYS: WeekdayKey[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

export function minutesToHhMm(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function hhMmToMinutes(value: string): number {
  const match = /^(\d{1,3}):(\d{2})$/.exec(value.trim());
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function getAllowedJobsForProject(projectName = DEFAULT_ZOHO_PROJECT): string[] {
  const jobs = JOB_NAMES.filter((job) => job.projectName === projectName).map((job) => job.jobName);
  return Array.from(new Set(jobs));
}

/** Zoho weekly log is Sun–Sat; app work week is Mon–Fri. */
export function getZohoCalendarWeek(weekStartMon: string, weekEndFri: string): {
  start_date: string;
  end_date: string;
  allDates: string[];
  weekdays: string[];
} {
  const monday = parseISO(`${weekStartMon}T12:00:00`);
  const friday = parseISO(`${weekEndFri}T12:00:00`);
  const sunday = subDays(monday, 1);
  const saturday = addDays(friday, 1);

  const allDates: string[] = [];
  let cursor = sunday;
  while (cursor <= saturday) {
    allDates.push(format(cursor, "yyyy-MM-dd"));
    cursor = addDays(cursor, 1);
  }

  const weekdays = allDates.filter((date) => {
    const day = getDay(parseISO(`${date}T12:00:00`));
    return day >= 1 && day <= 5;
  });

  return {
    start_date: format(sunday, "yyyy-MM-dd"),
    end_date: format(saturday, "yyyy-MM-dd"),
    allDates,
    weekdays,
  };
}

function weekdayKeyForDate(dateStr: string): WeekdayKey {
  const day = getDay(parseISO(`${dateStr}T12:00:00`));
  return WEEKDAY_KEYS[day];
}

export function emptyTimeEntries(allDates: string[]): Record<string, string> {
  return Object.fromEntries(allDates.map((date) => [date, "00:00"]));
}

/** The user's saved constant rows, or the defaults when none are saved or the value is invalid. */
export function resolveConstantRows(saved: unknown): ConstantRowTemplate[] {
  if (saved == null) return DEFAULT_STANDUP_TEMPLATES;
  const parsed = constantRowsSchema.safeParse(saved);
  return parsed.success ? parsed.data : DEFAULT_STANDUP_TEMPLATES;
}

export function buildConstantRows(
  allDates: string[],
  templates: ConstantRowTemplate[] = DEFAULT_STANDUP_TEMPLATES
): ZohoTimeRow[] {
  return templates.map((template, index) => {
    const time_entries = emptyTimeEntries(allDates);
    let totalMinutes = 0;

    for (const date of allDates) {
      const key = weekdayKeyForDate(date);
      const minutes = template.minutes_by_weekday[key] ?? 0;
      time_entries[date] = minutesToHhMm(minutes);
      totalMinutes += minutes;
    }

    return {
      serial_number: index + 1,
      client_name: null,
      project_name: DEFAULT_ZOHO_PROJECT,
      job_name: template.job_name,
      work_item: template.work_item,
      billable_status: DEFAULT_BILLABLE_STATUS,
      time_entries,
      total: minutesToHhMm(totalMinutes),
    };
  });
}

/** Remaining billable minutes per weekday after constant rows (target 8h/day). */
export function remainingMinutesByDate(
  weekdays: string[],
  templates: ConstantRowTemplate[] = DEFAULT_STANDUP_TEMPLATES
): Record<string, number> {
  const standupMinutesByDate: Record<string, number> = {};

  for (const date of weekdays) {
    const key = weekdayKeyForDate(date);
    let used = 0;
    for (const template of templates) {
      used += template.minutes_by_weekday[key] ?? 0;
    }
    standupMinutesByDate[date] = Math.max(0, TARGET_WEEKDAY_MINUTES - used);
  }

  return standupMinutesByDate;
}

export function sumTimeEntries(time_entries: Record<string, string>): number {
  return Object.values(time_entries).reduce((sum, value) => sum + hhMmToMinutes(value), 0);
}

export function assembleTimesheetDraft(
  weekStartMon: string,
  weekEndFri: string,
  workRows: WorkRowAllocation[],
  constantRows: ConstantRowTemplate[] = DEFAULT_STANDUP_TEMPLATES
): ZohoTimesheetDraft {
  const { start_date, end_date, allDates, weekdays } = getZohoCalendarWeek(weekStartMon, weekEndFri);
  const standupRows = buildConstantRows(allDates, constantRows);
  const remaining = remainingMinutesByDate(weekdays, constantRows);

  const normalizedWork = normalizeWorkRows(workRows, weekdays, remaining, allDates);

  const entries: ZohoTimeRow[] = [
    ...standupRows,
    ...normalizedWork.map((row, index) => {
      const time_entries = emptyTimeEntries(allDates);
      let totalMinutes = 0;
      for (const [date, minutes] of Object.entries(row.minutes_by_date)) {
        if (!(date in time_entries)) continue;
        time_entries[date] = minutesToHhMm(minutes);
        totalMinutes += minutes;
      }
      return {
        serial_number: standupRows.length + index + 1,
        client_name: null,
        project_name: DEFAULT_ZOHO_PROJECT,
        job_name: row.job_name,
        work_item: row.work_item,
        billable_status: DEFAULT_BILLABLE_STATUS,
        time_entries,
        total: minutesToHhMm(totalMinutes),
      };
    }),
  ];

  const daily_totals: Record<string, string> = {};
  for (const date of allDates) {
    const minutes = entries.reduce(
      (sum, row) => sum + hhMmToMinutes(row.time_entries[date] ?? "00:00"),
      0
    );
    daily_totals[date] = minutesToHhMm(minutes);
  }

  const weekTotal = Object.values(daily_totals).reduce((sum, value) => sum + hhMmToMinutes(value), 0);

  return {
    week: {
      start_date,
      end_date,
      total_hours: minutesToHhMm(weekTotal),
    },
    daily_totals,
    entries,
  };
}

/** Soft cap on non–Stand-up work rows so drafts stay compact for Zoho fill. */
export const MAX_WORK_ROWS = 2;

function totalMinutes(row: WorkRowAllocation): number {
  return Object.values(row.minutes_by_date).reduce((sum, minutes) => sum + minutes, 0);
}

/**
 * Collapse excess work rows into at most `maxRows` by merging same-job rows first,
 * then folding the smallest leftovers into the largest remaining row.
 */
export function consolidateWorkRows(
  workRows: WorkRowAllocation[],
  maxRows = MAX_WORK_ROWS
): WorkRowAllocation[] {
  if (workRows.length <= maxRows) return workRows;

  // Merge rows that already share a job into one work item per job.
  const byJob = new Map<string, WorkRowAllocation>();
  for (const row of workRows) {
    const existing = byJob.get(row.job_name);
    if (!existing) {
      byJob.set(row.job_name, {
        job_name: row.job_name,
        work_item: row.work_item,
        minutes_by_date: { ...row.minutes_by_date },
      });
      continue;
    }

    for (const [date, minutes] of Object.entries(row.minutes_by_date)) {
      existing.minutes_by_date[date] = (existing.minutes_by_date[date] ?? 0) + minutes;
    }
    if (existing.work_item !== row.work_item) {
      existing.work_item = `${existing.work_item}; ${row.work_item}`;
    }
  }

  let merged = Array.from(byJob.values());
  if (merged.length <= maxRows) return merged;

  // Keep the largest rows; fold the rest into the largest kept row.
  merged = [...merged].sort((a, b) => totalMinutes(b) - totalMinutes(a));
  const kept = merged.slice(0, maxRows);
  const extras = merged.slice(maxRows);
  const sink = kept[0];

  for (const extra of extras) {
    for (const [date, minutes] of Object.entries(extra.minutes_by_date)) {
      sink.minutes_by_date[date] = (sink.minutes_by_date[date] ?? 0) + minutes;
    }
    if (!sink.work_item.includes(extra.work_item)) {
      sink.work_item = `${sink.work_item}; ${extra.work_item}`;
    }
  }

  // Keep work_item titles readable after aggressive merges.
  if (sink.work_item.length > 120) {
    sink.work_item = `${sink.work_item.slice(0, 117).trimEnd()}...`;
  }

  return kept;
}

/**
 * Force work-row minutes to exactly consume remaining capacity per day.
 * Prefer LLM proportions; fall back to a single Frontend Development bucket.
 */
export function normalizeWorkRows(
  workRows: WorkRowAllocation[],
  weekdays: string[],
  remaining: Record<string, number>,
  allDates: string[]
): WorkRowAllocation[] {
  const allowedJobs = new Set(getAllowedJobsForProject());
  const cleaned = consolidateWorkRows(
    workRows
      .map((row) => ({
        job_name: allowedJobs.has(row.job_name) ? row.job_name : "Frontend Development",
        work_item: row.work_item.trim() || "Development work",
        minutes_by_date: Object.fromEntries(
          Object.entries(row.minutes_by_date ?? {}).map(([date, minutes]) => [
            date,
            Math.max(0, Math.round(Number(minutes) || 0)),
          ])
        ),
      }))
      .filter((row) => row.work_item.length > 0)
  );

  const rows =
    cleaned.length > 0
      ? cleaned
      : [
          {
            job_name: "Frontend Development",
            work_item: "Development work",
            minutes_by_date: {} as Record<string, number>,
          },
        ];

  const result: WorkRowAllocation[] = rows.map((row) => ({
    ...row,
    minutes_by_date: Object.fromEntries(allDates.map((date) => [date, 0])),
  }));

  for (const date of weekdays) {
    const target = remaining[date] ?? 0;
    if (target <= 0) continue;

    const proposed = rows.map((row) => row.minutes_by_date[date] ?? 0);
    const proposedSum = proposed.reduce((a, b) => a + b, 0);

    if (proposedSum <= 0) {
      // Dump all residual onto the first work row for that day.
      result[0].minutes_by_date[date] = target;
      continue;
    }

    // Scale proposed minutes to exact remaining capacity.
    let allocated = 0;
    for (let i = 0; i < result.length; i += 1) {
      if (i === result.length - 1) {
        result[i].minutes_by_date[date] = Math.max(0, target - allocated);
      } else {
        const share = Math.round((proposed[i] / proposedSum) * target);
        result[i].minutes_by_date[date] = share;
        allocated += share;
      }
    }
  }

  // Drop work rows that ended up with zero minutes for the whole week.
  const nonEmpty = result.filter((row) =>
    Object.values(row.minutes_by_date).some((minutes) => minutes > 0)
  );

  return nonEmpty.length > 0 ? nonEmpty : result.slice(0, 1);
}

export function buildFallbackWorkRows(
  weekdays: string[],
  remaining: Record<string, number>,
  workItem: string
): WorkRowAllocation[] {
  return [
    {
      job_name: "Frontend Development",
      work_item: workItem,
      minutes_by_date: Object.fromEntries(weekdays.map((date) => [date, remaining[date] ?? 0])),
    },
  ];
}
