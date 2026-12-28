import { redirect } from "next/navigation";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { getCurrentWorkWeek } from "@/lib/dates";
import { getSupabaseAdmin } from "@/lib/supabase";
import { SvgIcon } from "@/components/svg-icon";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

const quickLinks = [
  {
    href: "/daily-entry",
    icon: "/icons/daily-entries.svg",
    title: "Log Work",
    body: "Write a day's entry or fill in the whole week for your report.",
    cta: "Log today's work",
  },
  {
    href: "/weekly-review",
    icon: "/icons/weekly-review.svg",
    title: "Weekly Report",
    body: "Review and finalize weekly 5-15 status reports and Zoho timesheets.",
    cta: "Go to weekly report",
  },
  {
    href: "/history",
    icon: "/icons/history.svg",
    title: "History",
    body: "Browse historical status reports and generated timesheet summaries.",
    cta: "View archive",
  },
  {
    href: "/settings",
    icon: "/icons/settings.svg",
    title: "Settings",
    body: "Configure managers, Magic Link CC distributions, and timezone preferences.",
    cta: "Configure profile",
  },
];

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
      <Card className="shadow-sm">
        <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Welcome back, {user.full_name || user.work_email.split("@")[0]}
            </h1>
            <p className="text-sm text-muted-foreground">
              Current Work Week: <span className="font-semibold text-secondary-foreground">{currentWeek.weekStartStr}</span>{" "}
              to <span className="font-semibold text-secondary-foreground">{currentWeek.weekEndStr}</span>
            </p>
          </div>

          <div className="flex gap-4">
            <div className="min-w-[100px] rounded-lg border bg-muted/50 px-4 py-2 text-center">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Entries Logged
              </span>
              <span className="text-xl font-bold text-foreground">{entryCount ?? 0}</span>
            </div>
            <div className="min-w-[100px] rounded-lg border bg-muted/50 px-4 py-2 text-center">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Report Status
              </span>
              <Badge
                variant={report?.status === "approved" ? "success" : report?.status ? "info" : "secondary"}
                className="mt-1 uppercase"
              >
                {report?.status ?? "Not generated"}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Navigation Card Grid */}
      <div className="grid gap-6 md:grid-cols-2">
        {quickLinks.map((link) => (
          <Link key={link.href} href={link.href} className="group">
            <Card className="flex h-48 flex-col justify-between p-6 shadow-sm transition duration-200 group-hover:border-primary group-hover:shadow-md">
              <div className="space-y-3">
                <div className="inline-flex items-center justify-center rounded-lg bg-brand-50 p-2 text-primary transition duration-200 group-hover:bg-primary group-hover:text-primary-foreground">
                  <SvgIcon src={link.icon} className="h-6 w-6" />
                </div>
                <h2 className="text-lg font-bold text-foreground">{link.title}</h2>
                <p className="text-sm text-muted-foreground">{link.body}</p>
              </div>
              <span className="mt-4 flex items-center gap-1 text-xs font-semibold text-primary group-hover:underline">
                {link.cta} &rarr;
              </span>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
