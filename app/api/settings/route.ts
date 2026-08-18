import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { isErrorResponse, requireSessionUser } from "@/lib/api-auth";
import type { UserSettingsInput } from "@/types";

export async function GET() {
  const auth = await requireSessionUser();
  if (isErrorResponse(auth)) return auth;

  return NextResponse.json({ user: auth.user });
}

export async function PATCH(request: Request) {
  const auth = await requireSessionUser();
  if (isErrorResponse(auth)) return auth;

  const body = (await request.json()) as UserSettingsInput;
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("users")
    .update({
      full_name: body.full_name,
      role: body.role,
      timezone: body.timezone,
      manager_name: body.manager_name,
      manager_email: body.manager_email,
      cc_list: body.cc_list,
      github_username: body.github_username ?? null,
      github_pat: body.github_pat ?? null,
    })
    .eq("id", auth.user.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ user: data });
}
