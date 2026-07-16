import { NextResponse } from "next/server";
import { getSessionUser } from "./auth";
import type { User } from "@/types";

export async function requireSessionUser(): Promise<
  { user: User; accessToken?: string } | NextResponse
> {
  try {
    const user = await getSessionUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Graph accessToken is only available when Microsoft auth is re-enabled.
    return { user };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Auth failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export function isErrorResponse(
  result: { user: User; accessToken?: string } | NextResponse
): result is NextResponse {
  return result instanceof NextResponse;
}
