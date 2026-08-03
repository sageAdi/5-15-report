import type { SupabaseClient } from "@supabase/supabase-js";
import type { DailyEntry } from "@/types";
import {
  getCurrentWorkWeek,
  getPreviousWorkWeek,
  getWorkWeekContaining,
  type WeekWindow,
} from "@/lib/dates";

export interface ReportSourceResult {
  week: WeekWindow;
  entries: DailyEntry[];
  error: { message: string } | null;
  resolution: "previous_week" | "current_week" | "latest_entry_week" | "empty";
}

async function loadEntriesInWeek(
  supabase: SupabaseClient,
  userId: string,
  week: WeekWindow
): Promise<{ entries: DailyEntry[]; error: { message: string } | null }> {
  const { data, error } = await supabase
    .from("daily_entries")
    .select("*")
    .eq("user_id", userId)
    .gte("entry_date", week.weekStartStr)
    .lte("entry_date", week.weekEndStr)
    .order("entry_date", { ascending: true });

  return { entries: (data as DailyEntry[] | null) ?? [], error: error ? { message: error.message } : null };
}

/**
 * Resolve which work week to report on:
 * 1. Previous Mon–Fri if it has any entries (draft or finalized)
 * 2. Else current Mon–Fri if it has entries
 * 3. Else the Mon–Fri week of the user's most recent entry
 * 4. Else previous week with an empty list
 */
export async function loadReportSourceEntries(
  supabase: SupabaseClient,
  userId: string,
  timezone: string,
  targetDate?: string | null
): Promise<ReportSourceResult> {
  if (targetDate) {
    const targetWeek = getWorkWeekContaining(targetDate);
    const loaded = await loadEntriesInWeek(supabase, userId, targetWeek);
    return {
      week: targetWeek,
      entries: loaded.entries,
      error: loaded.error,
      resolution: "current_week",
    };
  }

  const previousWeek = getPreviousWorkWeek(timezone);
  const previous = await loadEntriesInWeek(supabase, userId, previousWeek);
  if (previous.error) {
    return { week: previousWeek, entries: [], error: previous.error, resolution: "empty" };
  }
  if (previous.entries.length > 0) {
    return { week: previousWeek, entries: previous.entries, error: null, resolution: "previous_week" };
  }

  const currentWeek = getCurrentWorkWeek(timezone);
  const current = await loadEntriesInWeek(supabase, userId, currentWeek);
  if (current.error) {
    return { week: currentWeek, entries: [], error: current.error, resolution: "empty" };
  }
  if (current.entries.length > 0) {
    return { week: currentWeek, entries: current.entries, error: null, resolution: "current_week" };
  }

  const { data: latest, error: latestError } = await supabase
    .from("daily_entries")
    .select("entry_date")
    .eq("user_id", userId)
    .order("entry_date", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (latestError) {
    return { week: previousWeek, entries: [], error: { message: latestError.message }, resolution: "empty" };
  }

  if (latest?.entry_date) {
    const latestWeek = getWorkWeekContaining(latest.entry_date);
    const loaded = await loadEntriesInWeek(supabase, userId, latestWeek);
    if (loaded.error) {
      return { week: latestWeek, entries: [], error: loaded.error, resolution: "empty" };
    }
    if (loaded.entries.length > 0) {
      return {
        week: latestWeek,
        entries: loaded.entries,
        error: null,
        resolution: "latest_entry_week",
      };
    }
  }

  return { week: previousWeek, entries: [], error: null, resolution: "empty" };
}
