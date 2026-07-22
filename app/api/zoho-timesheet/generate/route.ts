import { NextResponse } from "next/server";
import { generateZohoTimesheet } from "@/lib/ai-zoho-timesheet";
import { isErrorResponse, requireSessionUser } from "@/lib/api-auth";
import { loadReportSourceEntries } from "@/lib/report-sources";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function POST() {
  const auth = await requireSessionUser();
  if (isErrorResponse(auth)) return auth;

  const supabase = getSupabaseAdmin();
  const source = await loadReportSourceEntries(supabase, auth.user.id, auth.user.timezone);
  const week = source.week;
  const entries = source.entries;

  if (source.error) {
    return NextResponse.json({ error: source.error.message }, { status: 500 });
  }

  if (entries.length === 0) {
    return NextResponse.json(
      {
        error: `No daily entries found for week ${week.weekStartStr} to ${week.weekEndStr}. Add entries on Daily Entry, then generate again.`,
      },
      { status: 400 }
    );
  }

  const { draft, usedLlm } = await generateZohoTimesheet(
    entries,
    week.weekStartStr,
    week.weekEndStr
  );

  return NextResponse.json({
    draft,
    usedLlm,
    weekStart: week.weekStartStr,
    weekEnd: week.weekEndStr,
    sourceEntryCount: entries.length,
  });
}
