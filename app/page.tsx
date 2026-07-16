import { redirect } from "next/navigation";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";

export default async function HomePage() {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <div className="space-y-6">
      <section className="card">
        <h1 className="text-2xl font-semibold">Welcome back{user.full_name ? `, ${user.full_name}` : ""}</h1>
        <p className="mt-2 text-slate-600">
          Capture daily work notes, generate your weekly 5-15 report, review it on Monday, and
          prepare an email for your manager.
        </p>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <Link href="/daily-entry" className="card transition hover:border-brand-300">
          <h2 className="font-semibold">Daily Entry</h2>
          <p className="mt-1 text-sm text-slate-600">Add and finalize today&apos;s work notes.</p>
        </Link>
        <Link href="/weekly-review" className="card transition hover:border-brand-300">
          <h2 className="font-semibold">Weekly Review</h2>
          <p className="mt-1 text-sm text-slate-600">Review and approve your generated report.</p>
        </Link>
        <Link href="/history" className="card transition hover:border-brand-300">
          <h2 className="font-semibold">History</h2>
          <p className="mt-1 text-sm text-slate-600">Browse past weekly reports.</p>
        </Link>
        <Link href="/settings" className="card transition hover:border-brand-300">
          <h2 className="font-semibold">Settings</h2>
          <p className="mt-1 text-sm text-slate-600">Manager details, timezone, and CC list.</p>
        </Link>
      </section>
    </div>
  );
}
