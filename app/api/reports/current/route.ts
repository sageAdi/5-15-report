import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { formatEmailSubject } from "@/lib/email-subject";
import { isOutlookEnabled } from "@/lib/outlook-config";
import { loadReportSourceEntries } from "@/lib/report-sources";
import { isErrorResponse, requireSessionUser } from "@/lib/api-auth";

export async function GET(request: NextRequest) {
  const auth = await requireSessionUser();
  if (isErrorResponse(auth)) return auth;

  const { searchParams } = new URL(request.url);
  const targetDate = searchParams.get("date");

  const supabase = getSupabaseAdmin();
  const source = await loadReportSourceEntries(supabase, auth.user.id, auth.user.timezone, targetDate);
  const week = source.week;

  if (source.error) {
    return NextResponse.json({ error: source.error.message }, { status: 500 });
  }

  const { data: report } = await supabase
    .from("weekly_reports")
    .select("*")
    .eq("user_id", auth.user.id)
    .eq("week_start", week.weekStartStr)
    .eq("week_end", week.weekEndStr)
    .eq("mode", auth.user.role === "manager" ? "manager" : "developer")
    .maybeSingle();

  return NextResponse.json({
    report: report ?? null,
    sourceEntries: source.entries,
    weekStart: week.weekStartStr,
    weekEnd: week.weekEndStr,
    outlookEnabled: isOutlookEnabled(),
    emailSubject: formatEmailSubject(auth.user.full_name, week.weekStartStr, week.weekEndStr),
    user: {
      full_name: auth.user.full_name,
      manager_email: auth.user.manager_email,
      cc_list: auth.user.cc_list ?? [],
    },
  });
}
