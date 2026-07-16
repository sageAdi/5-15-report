import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { isErrorResponse, requireSessionUser } from "@/lib/api-auth";

export async function GET() {
  const auth = await requireSessionUser();
  if (isErrorResponse(auth)) return auth;

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("weekly_reports")
    .select("*")
    .eq("user_id", auth.user.id)
    .order("week_start", { ascending: false })
    .limit(20);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ reports: data ?? [] });
}
