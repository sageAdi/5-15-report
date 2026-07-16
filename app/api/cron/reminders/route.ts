import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getTodayInTimezone } from "@/lib/dates";

function authorizeCron(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

/** Weekday 6 PM IST reminder + Monday 9 AM IST review reminder hooks. */
export async function GET(request: Request) {
  if (!authorizeCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  const { data: users } = await supabase.from("users").select("id, timezone, work_email, full_name");

  const reminders: Array<{ userId: string; type: string; reason: string }> = [];

  for (const user of users ?? []) {
    const today = getTodayInTimezone(user.timezone);
    const day = new Date(`${today}T12:00:00`).getDay();

    if (day >= 1 && day <= 5) {
      const { count } = await supabase
        .from("daily_entries")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("entry_date", today)
        .eq("status", "finalized");

      if (!count) {
        reminders.push({
          userId: user.id,
          type: "daily_missing",
          reason: `No finalized entry for ${today}`,
        });
      }
    }

    if (day === 1) {
      reminders.push({
        userId: user.id,
        type: "monday_review",
        reason: "Weekly report review due",
      });
    }
  }

  // Integration point: send email/push via Graph or notification service.
  return NextResponse.json({
    processedAt: new Date().toISOString(),
    reminderCount: reminders.length,
    reminders,
  });
}
