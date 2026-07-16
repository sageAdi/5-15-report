import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { isErrorResponse, requireSessionUser } from "@/lib/api-auth";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireSessionUser();
  if (isErrorResponse(auth)) return auth;

  const { id } = await context.params;
  const body = (await request.json()) as { edited_body?: string };
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("weekly_reports")
    .update({
      edited_body: body.edited_body,
      status: "edited",
    })
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ report: data });
}
