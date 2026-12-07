import { redirect } from "next/navigation";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { getCurrentWorkWeek } from "@/lib/dates";
import { getSupabaseAdmin } from "@/lib/supabase";

export default async function HomePage() {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login");
  }

  const timezone = user.timezone || "UTC";
  const currentWeek = getCurrentWorkWeek(timezone);

  const supabase = getSupabaseAdmin();

  // Entry count and report status for the current week are independent; fetch in parallel.
  const [{ count: entryCount }, { data: report }] = await Promise.all([
    supabase
      .from("daily_entries")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("entry_date", currentWeek.weekStartStr)
      .lte("entry_date", currentWeek.weekEndStr),
    supabase
      .from("weekly_reports")
      .select("status")
      .eq("user_id", user.id)
      .eq("week_start", currentWeek.weekStartStr)
      .eq("week_end", currentWeek.weekEndStr)
      .eq("mode", user.role === "manager" ? "manager" : "developer")
      .maybeSingle(),
  ]);

  return (
    <div className="space-y-6">
      {/* Dashboard Summary Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Welcome back, {user.full_name || user.work_email.split("@")[0]}
            </h1>
            <p className="text-sm text-slate-500">
              Current Work Week: <span className="font-semibold text-slate-700">{currentWeek.weekStartStr}</span> to <span className="font-semibold text-slate-700">{currentWeek.weekEndStr}</span>
            </p>
          </div>
          
          <div className="flex gap-4">
            <div className="rounded-lg bg-slate-50 px-4 py-2 border border-slate-100 text-center min-w-[100px]">
              <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Entries Logged</span>
              <span className="text-xl font-bold text-slate-800">{entryCount ?? 0}</span>
            </div>
            <div className="rounded-lg bg-slate-50 px-4 py-2 border border-slate-100 text-center min-w-[100px]">
              <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Report Status</span>
              <span className={`text-xs font-bold block mt-1 uppercase ${
                report?.status === "approved"
                  ? "text-emerald-600 font-semibold"
                  : report?.status
                  ? "text-brand-600 font-semibold"
                  : "text-slate-400 font-medium"
              }`}>
                {report?.status ?? "Not generated"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Card Grid */}
      <div className="grid gap-6 md:grid-cols-2">
        <Link
          href="/daily-entry"
          className="group rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition duration-200 hover:border-brand-600 hover:shadow-md flex flex-col justify-between h-48"
        >
          <div className="space-y-3">
            <div className="inline-flex items-center justify-center rounded-lg bg-brand-50 p-2 text-brand-600 group-hover:bg-brand-600 group-hover:text-white transition duration-200">
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
              </svg>
            </div>
            <h2 className="text-lg font-bold text-slate-900">Daily Entry</h2>
            <p className="text-sm text-slate-500">Add and finalize today&apos;s work notes to build your week report.</p>
          </div>
          <span className="text-xs font-semibold text-brand-600 group-hover:underline flex items-center gap-1 mt-4">
            Log today&apos;s work &rarr;
          </span>
        </Link>

        <Link
          href="/weekly-review"
          className="group rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition duration-200 hover:border-brand-600 hover:shadow-md flex flex-col justify-between h-48"
        >
          <div className="space-y-3">
            <div className="inline-flex items-center justify-center rounded-lg bg-brand-50 p-2 text-brand-600 group-hover:bg-brand-600 group-hover:text-white transition duration-200">
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h2 className="text-lg font-bold text-slate-900">Weekly Review</h2>
            <p className="text-sm text-slate-500">Review and finalize weekly 5-15 status reports and Zoho timesheets.</p>
          </div>
          <span className="text-xs font-semibold text-brand-600 group-hover:underline flex items-center gap-1 mt-4">
            Go to weekly review &rarr;
          </span>
        </Link>

        <Link
          href="/history"
          className="group rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition duration-200 hover:border-brand-600 hover:shadow-md flex flex-col justify-between h-48"
        >
          <div className="space-y-3">
            <div className="inline-flex items-center justify-center rounded-lg bg-brand-50 p-2 text-brand-600 group-hover:bg-brand-600 group-hover:text-white transition duration-200">
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h2 className="text-lg font-bold text-slate-900">History</h2>
            <p className="text-sm text-slate-500">Browse historical status reports and generated timesheet summaries.</p>
          </div>
          <span className="text-xs font-semibold text-brand-600 group-hover:underline flex items-center gap-1 mt-4">
            View archive &rarr;
          </span>
        </Link>

        <Link
          href="/settings"
          className="group rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition duration-200 hover:border-brand-600 hover:shadow-md flex flex-col justify-between h-48"
        >
          <div className="space-y-3">
            <div className="inline-flex items-center justify-center rounded-lg bg-brand-50 p-2 text-brand-600 group-hover:bg-brand-600 group-hover:text-white transition duration-200">
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <h2 className="text-lg font-bold text-slate-900">Settings</h2>
            <p className="text-sm text-slate-500">Configure managers, Magic Link CC distributions, and timezone preferences.</p>
          </div>
          <span className="text-xs font-semibold text-brand-600 group-hover:underline flex items-center gap-1 mt-4">
            Configure profile &rarr;
          </span>
        </Link>
      </div>
    </div>
  );
}
