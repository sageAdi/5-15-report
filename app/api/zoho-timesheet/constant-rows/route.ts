import { NextResponse } from "next/server";
import { z } from "zod";
import { isErrorResponse, requireSessionUser } from "@/lib/api-auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import {
  DEFAULT_STANDUP_TEMPLATES,
  constantRowsSchema,
  resolveConstantRows,
} from "@/lib/zoho-timesheet";

export async function GET() {
  const auth = await requireSessionUser();
  if (isErrorResponse(auth)) return auth;

  return NextResponse.json({
    rows: resolveConstantRows(auth.user.zoho_constant_rows),
    isDefault: auth.user.zoho_constant_rows == null,
    defaults: DEFAULT_STANDUP_TEMPLATES,
  });
}

const putBodySchema = z.object({
  /** null resets to the defaults. */
  rows: constantRowsSchema.nullable(),
});

export async function PUT(request: Request) {
  const auth = await requireSessionUser();
  if (isErrorResponse(auth)) return auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = putBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid constant rows" },
      { status: 400 }
    );
  }

  const { error } = await getSupabaseAdmin()
    .from("users")
    .update({ zoho_constant_rows: parsed.data.rows })
    .eq("id", auth.user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    rows: resolveConstantRows(parsed.data.rows),
    isDefault: parsed.data.rows == null,
  });
}
