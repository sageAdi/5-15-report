"use client";

import { useEffect, useState } from "react";
import type { WeeklyReport } from "@/types";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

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

      <Card className="shadow-sm">
        <CardContent className="pt-6">
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : reports.length === 0 ? (
            <p className="text-sm text-muted-foreground">No reports yet.</p>
          ) : (
            <ul className="space-y-3">
              {reports.map((report) => (
                <li key={report.id} className="rounded-lg border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-medium">
                        {report.week_start} — {report.week_end}
                      </p>
                      <p className="text-sm capitalize text-muted-foreground">
                        {report.mode} · {report.status.replace("_", " ")}
                      </p>
                    </div>
                    {report.confidence_flag && <Badge variant="warning">Low confidence</Badge>}
                  </div>
                  <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-md bg-muted/50 p-3 text-xs text-secondary-foreground">
                    {report.approved_body ?? report.edited_body ?? report.generated_body ?? ""}
                  </pre>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
