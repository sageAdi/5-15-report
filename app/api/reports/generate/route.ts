import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { generateWeeklyReport } from "@/lib/ai-report";
import { loadReportSourceEntries } from "@/lib/report-sources";
import { isErrorResponse, requireSessionUser } from "@/lib/api-auth";

export async function POST(request: Request) {
  const auth = await requireSessionUser();
  if (isErrorResponse(auth)) return auth;

  let targetDate: string | null = null;
  try {
    const body = await request.json();
    targetDate = body.date ?? null;
  } catch {
    // Fall back to default behavior
  }

  const supabase = getSupabaseAdmin();
  const mode = auth.user.role === "manager" ? "manager" : "developer";

  const source = await loadReportSourceEntries(supabase, auth.user.id, auth.user.timezone, targetDate);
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

  const generated = await generateWeeklyReport(
    auth.user,
    entries,
    week.weekStartStr,
    week.weekEndStr
  );

  const { data: report, error: reportError } = await supabase
    .from("weekly_reports")
    .upsert(
      {
        user_id: auth.user.id,
        week_start: week.weekStartStr,
        week_end: week.weekEndStr,
        mode,
        generated_body: generated.body,
        edited_body: generated.body,
        status: "generated",
        confidence_flag: generated.confidenceFlag,
      },
      { onConflict: "user_id,week_start,week_end,mode" }
    )
    .select("*")
    .single();

  if (reportError || !report) {
    return NextResponse.json({ error: reportError?.message ?? "Failed to save report" }, { status: 500 });
  }

  await supabase.from("weekly_report_sources").delete().eq("weekly_report_id", report.id);

  if (entries.length) {
    await supabase.from("weekly_report_sources").insert(
      entries.map((entry) => ({
        weekly_report_id: report.id,
        daily_entry_id: entry.id,
      }))
    );
  }

  return NextResponse.json({ report });
}
