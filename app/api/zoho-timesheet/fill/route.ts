import { NextResponse } from "next/server";
import { isErrorResponse, requireSessionUser } from "@/lib/api-auth";
import {
  isLocalZohoFillAllowed,
  parseZohoFillRequestBody,
  spawnZohoFillScript,
  writeZohoDraftTempFile,
  ZOHO_FILL_LOCAL_ONLY_MESSAGE,
  ZOHO_FILL_STARTED_MESSAGE,
} from "@/lib/zoho-playwright-fill";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireSessionUser();
  if (isErrorResponse(auth)) return auth;

  if (!isLocalZohoFillAllowed()) {
    return NextResponse.json({ error: ZOHO_FILL_LOCAL_ONLY_MESSAGE }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = parseZohoFillRequestBody(body);
  if ("error" in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const draftPath = await writeZohoDraftTempFile(parsed.draft, auth.user.id);
    const { pid } = await spawnZohoFillScript(draftPath);
    return NextResponse.json({
      ok: true,
      message: ZOHO_FILL_STARTED_MESSAGE,
      pid: pid ?? null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to start Zoho fill";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
