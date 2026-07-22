import { NextResponse } from "next/server";
import { isErrorResponse, requireSessionUser } from "@/lib/api-auth";
import { buildZohoFillBookmarklet } from "@/lib/zoho-fill-bookmarklet";

export async function GET() {
  const auth = await requireSessionUser();
  if (isErrorResponse(auth)) return auth;

  try {
    const bookmarklet = buildZohoFillBookmarklet();
    return NextResponse.json({
      bookmarklet,
      instructions: [
        "In this app: Generate Zoho draft → Copy JSON",
        "Open Zoho People → Time Tracker → Weekly Log for that week",
        "Click the 'Fill Zoho Timesheet' bookmark once",
        "Review rows in Zoho, then save/submit yourself",
      ],
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to build bookmarklet" },
      { status: 500 }
    );
  }
}
