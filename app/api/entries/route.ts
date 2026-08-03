import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { isErrorResponse, requireSessionUser } from "@/lib/api-auth";
import type { DailyEntryInput } from "@/types";

export async function GET(request: Request) {
  const auth = await requireSessionUser();
  if (isErrorResponse(auth)) return auth;

  const { searchParams } = new URL(request.url);
  const weekStart = searchParams.get("weekStart");
  const weekEnd = searchParams.get("weekEnd");

  const supabase = getSupabaseAdmin();
  let query = supabase
    .from("daily_entries")
    .select("*")
    .eq("user_id", auth.user.id)
    .order("entry_date", { ascending: false });

  if (weekStart && weekEnd) {
    query = query.gte("entry_date", weekStart).lte("entry_date", weekEnd);
  } else {
    query = query.limit(30);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ entries: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await requireSessionUser();
  if (isErrorResponse(auth)) return auth;

  const body = (await request.json()) as DailyEntryInput;
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("daily_entries")
    .insert({
      user_id: auth.user.id,
      entry_date: body.entry_date,
      short_title: body.short_title,
      work_done: body.work_done,
      jira_title: body.jira_title ?? "",
      jira_description: body.jira_description ?? "",
      section_override: body.section_override || null,
      importance: body.importance || null,
      status: body.status ?? "draft",
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ entry: data }, { status: 201 });
}
