import { NextResponse } from "next/server";
import { generateZohoTimesheet } from "@/lib/ai-zoho-timesheet";
import { isErrorResponse, requireSessionUser } from "@/lib/api-auth";
import { loadReportSourceEntries } from "@/lib/report-sources";
import { getSupabaseAdmin } from "@/lib/supabase";
import { resolveConstantRows } from "@/lib/zoho-timesheet";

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
  const source = await loadReportSourceEntries(supabase, auth.user.id, auth.user.timezone, targetDate);
  const week = source.week;
  const entries = source.entries;

  if (source.error) {
    return NextResponse.json({ error: source.error.message }, { status: 500 });
  }

  if (entries.length === 0) {
    return NextResponse.json(
      {
        error: `No daily entries found for week ${week.weekStartStr} to ${week.weekEndStr}. Add entries on Log Work, then generate again.`,
      },
      { status: 400 }
    );
  }

  const { draft, usedLlm } = await generateZohoTimesheet(
    entries,
    week.weekStartStr,
    week.weekEndStr,
    resolveConstantRows(auth.user.zoho_constant_rows)
  );

  return NextResponse.json({
    draft,
    usedLlm,
    weekStart: week.weekStartStr,
    weekEnd: week.weekEndStr,
    sourceEntryCount: entries.length,
  });
}
