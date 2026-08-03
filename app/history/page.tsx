"use client";

import { useEffect, useState } from "react";
import type { WeeklyReport } from "@/types";
import { PageHeader } from "@/components/page-header";

export default function HistoryPage() {
  const [reports, setReports] = useState<WeeklyReport[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const response = await fetch("/api/reports");
      const data = await response.json();
      setReports(data.reports ?? []);
      setLoading(false);
    }
    load();
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Report History"
        description="Past weekly reports and approval status."
      />

      <section className="card">
        {loading ? (
          <p className="text-sm text-slate-500">Loading...</p>
        ) : reports.length === 0 ? (
          <p className="text-sm text-slate-500">No reports yet.</p>
        ) : (
          <ul className="space-y-3">
            {reports.map((report) => (
              <li key={report.id} className="rounded-lg border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-medium">
                      {report.week_start} — {report.week_end}
                    </p>
                    <p className="text-sm text-slate-500 capitalize">
                      {report.mode} · {report.status.replace("_", " ")}
                    </p>
                  </div>
                  {report.confidence_flag && (
                    <span className="rounded-full bg-amber-100 px-2 py-1 text-xs text-amber-800">
                      Low confidence
                    </span>
                  )}
                </div>
                <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded bg-slate-50 p-3 text-xs text-slate-700">
                  {report.approved_body ?? report.edited_body ?? report.generated_body ?? ""}
                </pre>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
