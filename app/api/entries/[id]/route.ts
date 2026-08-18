import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { isErrorResponse, requireSessionUser } from "@/lib/api-auth";
import type { DailyEntryInput, EntryStatus } from "@/types";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireSessionUser();
  if (isErrorResponse(auth)) return auth;

  const { id } = await context.params;
  const body = (await request.json()) as Partial<DailyEntryInput> & { status?: EntryStatus };
  const supabase = getSupabaseAdmin();

  const { data: existing, error: fetchError } = await supabase
    .from("daily_entries")
    .select("*")
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 500 });
  }
  if (!existing) {
    return NextResponse.json({ error: "Entry not found" }, { status: 404 });
  }

  const { data, error } = await supabase
    .from("daily_entries")
    .update({
      entry_date: body.entry_date ?? existing.entry_date,
      short_title: body.short_title ?? existing.short_title,
      work_done: body.work_done ?? existing.work_done,
      jira_title: body.jira_title ?? existing.jira_title,
      jira_description: body.jira_description ?? existing.jira_description,
      section_override:
        body.section_override !== undefined ? body.section_override : existing.section_override,
      importance: body.importance !== undefined ? body.importance : existing.importance,
      status: body.status ?? existing.status,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ entry: data });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const auth = await requireSessionUser();
  if (isErrorResponse(auth)) return auth;

  const { id } = await context.params;
  const supabase = getSupabaseAdmin();

  // Verify ownership before deleting
  const { data: existing, error: fetchError } = await supabase
    .from("daily_entries")
    .select("id")
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 500 });
  }
  if (!existing) {
    return NextResponse.json({ error: "Entry not found" }, { status: 404 });
  }

  // Remove weekly_report_sources rows referencing this entry first.
  // The FK is ON DELETE SET NULL, but the check constraint requires at least
  // one of daily_entry_id / source_weekly_report_id to be non-null, so we
  // must clean up the join rows before deleting the entry itself.
  const { error: sourcesError } = await supabase
    .from("weekly_report_sources")
    .delete()
    .eq("daily_entry_id", id);

  if (sourcesError) {
    return NextResponse.json({ error: sourcesError.message }, { status: 500 });
  }

  const { error } = await supabase
    .from("daily_entries")
    .delete()
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return new NextResponse(null, { status: 204 });
}
