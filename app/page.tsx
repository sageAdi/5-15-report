import { redirect } from "next/navigation";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { getCurrentWorkWeek } from "@/lib/dates";
import { getSupabaseAdmin } from "@/lib/supabase";
import { SvgIcon } from "@/components/svg-icon";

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
              <SvgIcon src="/icons/daily-entries.svg" className="h-6 w-6" />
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
              <SvgIcon src="/icons/weekly-review.svg" className="h-6 w-6" />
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
              <SvgIcon src="/icons/history.svg" className="h-6 w-6" />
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
              <SvgIcon src="/icons/settings.svg" className="h-6 w-6" />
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
