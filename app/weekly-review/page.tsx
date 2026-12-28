"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import type { ZohoTimesheetDraft } from "@/lib/zoho-timesheet";
import type { DailyEntry, WeeklyReport } from "@/types";
import { PageHeader } from "@/components/page-header";
import { WeekPicker } from "@/components/week-picker";
import { SvgIcon } from "@/components/svg-icon";
import { ZohoConstantRowsEditor } from "@/components/zoho-constant-rows-editor";
import { useTabParam } from "@/lib/use-tab-param";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

const tabIds = ["report", "zoho"] as const;

interface ReviewPayload {
  report: WeeklyReport | null;
  sourceEntries: DailyEntry[];
  weekStart: string;
  weekEnd: string;
  outlookEnabled: boolean;
  emailSubject: string;
  user: {
    full_name: string;
    manager_email: string | null;
    cc_list: string[];
  };
}

export default function WeeklyReviewPage() {
  return (
    <Suspense>
      <WeeklyReview />
    </Suspense>
  );
}

function WeeklyReview() {
  const [data, setData] = useState<ReviewPayload | null>(null);
  const [editedBody, setEditedBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [zohoDraft, setZohoDraft] = useState<ZohoTimesheetDraft | null>(null);
  const [zohoUsedLlm, setZohoUsedLlm] = useState(false);
  const [zohoLoading, setZohoLoading] = useState(false);
  const [activeTab, setActiveTab] = useTabParam(tabIds, "report");
  const [selectedMonday, setSelectedMonday] = useState("");

  async function loadReview(date?: string) {
    setLoading(true);
    const url = date ? `/api/reports/current?date=${date}` : "/api/reports/current";
    const response = await fetch(url);
    const payload = await response.json();
    setData(payload);
    if (payload.weekStart) {
      setSelectedMonday(payload.weekStart);
    }
    const body =
      payload.report?.edited_body ??
      payload.report?.generated_body ??
      "";
    setEditedBody(body);
    setLoading(false);
  }

  useEffect(() => {
    loadReview();
  }, []);

  const mailtoHref = useMemo(() => {
    if (!data || !editedBody.trim()) return null;
    const params = new URLSearchParams();
    params.set("subject", data.emailSubject);
    params.set("body", editedBody);
    if (data.user.cc_list.length) {
      params.set("cc", data.user.cc_list.join(","));
    }
    const to = data.user.manager_email ?? "";
    return `mailto:${to}?${params.toString()}`;
  }, [data, editedBody]);

  async function generateReport() {
    setMessage(null);
    const response = await fetch("/api/reports/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date: selectedMonday }),
    });
    const result = await response.json();
    if (!response.ok) {
      setMessage(result.error ?? "Generation failed");
      return;
    }
    setMessage("Report generated");
    await loadReview(selectedMonday);
  }

  async function saveEdits() {
    if (!data?.report) return;
    setMessage(null);
    const response = await fetch(`/api/reports/${data.report.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ edited_body: editedBody }),
    });
    if (!response.ok) {
      const result = await response.json();
      setMessage(result.error ?? "Save failed");
      return;
    }
    setMessage("Draft saved");
    await loadReview(selectedMonday);
  }

  async function approveReport() {
    if (!data?.report) return;
    setMessage(null);
    const response = await fetch(`/api/reports/${data.report.id}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ approved_body: editedBody }),
    });
    const result = await response.json();
    if (!response.ok) {
      setMessage(result.error ?? "Approval failed");
      return;
    }
    if (result.outlookEnabled && result.draftLink) {
      setMessage(`Report approved. Outlook draft: ${result.draftLink}`);
    } else {
      setMessage("Report approved. Use Copy or Open in mail app to send.");
    }
    await loadReview(selectedMonday);
  }

  async function copyReport() {
    if (!editedBody.trim()) return;
    try {
      const text = data?.emailSubject
        ? `Subject: ${data.emailSubject}\n\n${editedBody}`
        : editedBody;
      await navigator.clipboard.writeText(text);
      setMessage("Report copied to clipboard");
    } catch {
      setMessage("Could not copy to clipboard");
    }
  }

  async function generateZohoTimesheet() {
    setMessage(null);
    setZohoLoading(true);
    try {
      const response = await fetch("/api/zoho-timesheet/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: selectedMonday }),
      });
      const result = await response.json();
      if (!response.ok) {
        setMessage(result.error ?? "Zoho timesheet generation failed");
        return;
      }
      setZohoDraft(result.draft);
      setZohoUsedLlm(Boolean(result.usedLlm));
      setMessage(
        result.usedLlm
          ? "Zoho timesheet draft generated with LLM grouping"
          : "Zoho timesheet draft generated (fallback without LLM)"
      );
    } finally {
      setZohoLoading(false);
    }
  }

  async function copyZohoTimesheet() {
    if (!zohoDraft) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(zohoDraft, null, 2));
      setMessage("Zoho timesheet JSON copied to clipboard");
    } catch {
      setMessage("Could not copy Zoho timesheet");
    }
  }

  const zohoDates = useMemo(() => {
    if (zohoDraft) {
      return Object.keys(zohoDraft.daily_totals)
        .sort()
        .filter((date) => {
          const day = new Date(date + "T12:00:00").getDay();
          return day >= 1 && day <= 5; // Monday = 1, Friday = 5
        });
    }
    if (data) {
      const dates = [];
      try {
        const start = new Date(data.weekStart + "T12:00:00");
        for (let i = 0; i < 5; i++) {
          const current = new Date(start);
          current.setDate(start.getDate() + i);
          const yyyy = current.getFullYear();
          const mm = String(current.getMonth() + 1).padStart(2, "0");
          const dd = String(current.getDate()).padStart(2, "0");
          dates.push(`${yyyy}-${mm}-${dd}`);
        }
      } catch (err) {
        console.error("Error generating preview dates", err);
      }
      return dates;
    }
    return [];
  }, [zohoDraft, data]);

  if (loading) {
    return <p className="text-sm text-muted-foreground">Loading weekly review...</p>;
  }

  const messageAlert = message && (
    <Alert variant="info">
      <AlertDescription className="font-medium">{message}</AlertDescription>
    </Alert>
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title="Weekly Report"
        description="Review and finalize your weekly generated report."
      >
        {data && (
          <WeekPicker value={data.weekStart} onChange={(monday) => loadReview(monday)} disabled={loading} />
        )}
      </PageHeader>

      {data?.report?.confidence_flag && (
        <Alert variant="warning" className="flex items-start gap-2">
          <SvgIcon src="/icons/warning.svg" className="mt-0.5 h-5 w-5 text-amber-600" />
          <AlertDescription>
            <span className="font-semibold">Low confidence:</span> source material may be sparse. Review carefully
            before approval.
          </AlertDescription>
        </Alert>
      )}

      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as (typeof tabIds)[number])}>
        <TabsList>
          <TabsTrigger value="report">Weekly Report Draft</TabsTrigger>
          <TabsTrigger value="zoho">Zoho Timesheet Draft</TabsTrigger>
        </TabsList>

        <TabsContent value="report" className="mt-6">
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
            {/* Left column: Report editor */}
            <Card className="shadow-sm">
              <CardHeader className="flex-row items-center justify-between space-y-0 border-b pb-4">
                <CardTitle className="text-lg">Weekly Report Draft</CardTitle>
                <Button type="button" size="sm" data-testid="generate-report" onClick={generateReport}>
                  {data?.report ? "Regenerate report" : "Generate report"}
                </Button>
              </CardHeader>
              <CardContent className="space-y-5 pt-6">
                <div className="rounded-lg border bg-muted/50 p-4 shadow-inner">
                  <div className="mb-2 text-[10px] font-bold tracking-wider text-muted-foreground">
                    REVIEW CONTENT (5-15 FORMAT)
                  </div>
                  <Textarea
                    data-testid="report-body"
                    className="min-h-[340px] resize-none border-0 bg-transparent p-0 font-mono text-sm shadow-none focus-visible:ring-0"
                    value={editedBody}
                    onChange={(e) => setEditedBody(e.target.value)}
                    placeholder="Generate a report to begin editing..."
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    data-testid="approve-report"
                    onClick={approveReport}
                    disabled={!editedBody.trim()}
                  >
                    Approve
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    data-testid="save-report"
                    onClick={saveEdits}
                    disabled={!data?.report}
                  >
                    Save edits
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    data-testid="copy-report"
                    aria-label="Copy report"
                    title="Copy report"
                    onClick={copyReport}
                    disabled={!editedBody.trim()}
                  >
                    <SvgIcon src="/icons/copy.svg" className="h-5 w-5" />
                  </Button>
                  {mailtoHref ? (
                    <Button asChild variant="outline" size="icon">
                      <a
                        href={mailtoHref}
                        data-testid="open-mail-app"
                        aria-label="Open in mail app"
                        title="Open in mail app"
                      >
                        <SvgIcon src="/icons/mail.svg" className="h-5 w-5" />
                      </a>
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Open in mail app (generate a report first)"
                      title="Generate a report to open it in your mail app"
                      disabled
                    >
                      <SvgIcon src="/icons/mail.svg" className="h-5 w-5" />
                    </Button>
                  )}
                </div>

                {messageAlert}
              </CardContent>
            </Card>

            {/* Right column: Source entries */}
            <Card className="shadow-sm">
              <CardHeader className="flex-row items-center gap-2 space-y-0 border-b pb-4">
                <CardTitle className="text-lg">Source Entries</CardTitle>
                {data?.sourceEntries?.length ? (
                  <Badge variant="secondary" className="ml-auto">
                    {data.sourceEntries.length} {data.sourceEntries.length === 1 ? "entry" : "entries"}
                  </Badge>
                ) : null}
              </CardHeader>
              <CardContent className="pt-6">
                {!data?.sourceEntries?.length ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <SvgIcon src="/icons/document.svg" className="mb-3 h-10 w-10 text-slate-300" />
                    <p className="text-sm italic text-muted-foreground">No daily entries for this week yet.</p>
                  </div>
                ) : (
                  <div className="max-h-[560px] space-y-5 overflow-y-auto pr-1">
                    {(() => {
                      // Group entries by date
                      const grouped = data.sourceEntries.reduce<Record<string, DailyEntry[]>>((acc, entry) => {
                        const key = entry.entry_date;
                        if (!acc[key]) acc[key] = [];
                        acc[key].push(entry);
                        return acc;
                      }, {});
                      const sortedDates = Object.keys(grouped).sort();

                      return sortedDates.map((date) => {
                        const dayEntries = grouped[date];
                        const dayLabel = new Date(date + "T12:00:00").toLocaleDateString("en-US", {
                          weekday: "long",
                          month: "short",
                          day: "numeric",
                        });
                        return (
                          <div key={date}>
                            <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                              <span>{dayLabel}</span>
                              <span className="flex-1 border-t" />
                            </div>
                            <div className="space-y-2">
                              {dayEntries.map((entry) => (
                                <div
                                  key={entry.id}
                                  className="rounded-lg border bg-muted/50 px-4 py-3 transition hover:border-slate-300"
                                >
                                  <p className="text-sm font-semibold leading-snug text-foreground">
                                    {entry.short_title || entry.jira_title || "(No title)"}
                                  </p>
                                  {entry.work_done && (
                                    <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                                      {entry.work_done}
                                    </p>
                                  )}
                                  {entry.section_override && (
                                    <Badge variant="info" className="mt-2 text-[10px]">
                                      {entry.section_override}
                                    </Badge>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="zoho" className="mt-6">
          <Card className="shadow-sm">
            <CardHeader className="gap-4 space-y-0 border-b pb-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1">
                <CardTitle className="text-lg">Zoho timesheet draft</CardTitle>
                <CardDescription className="max-w-xl">
                  Adds your constant rows (e.g. Stand-ups), then consolidates weekly work into at most 2 ABM - AIPD
                  work rows. Copy the JSON and enter it in Zoho.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  data-testid="generate-zoho-timesheet"
                  className="w-full sm:w-auto"
                  onClick={generateZohoTimesheet}
                  disabled={zohoLoading || !data?.sourceEntries.length}
                >
                  {zohoLoading ? "Generating..." : zohoDraft ? "Regenerate Zoho draft" : "Generate Zoho draft"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  data-testid="copy-zoho-timesheet"
                  aria-label="Copy JSON"
                  title="Copy JSON"
                  onClick={copyZohoTimesheet}
                  disabled={!zohoDraft}
                >
                  <SvgIcon src="/icons/copy.svg" className="h-5 w-5" />
                </Button>
              </div>
            </CardHeader>

            <CardContent className="space-y-6 pt-6">
              <ZohoConstantRowsEditor onSaved={setMessage} />

              {data && (
                <div className="space-y-4 pt-2">
                  <div className="text-sm font-semibold text-secondary-foreground">
                    Summary: Week {zohoDraft ? zohoDraft.week.start_date : data.weekStart} to{" "}
                    {zohoDraft ? zohoDraft.week.end_date : data.weekEnd} · Total{" "}
                    {zohoDraft ? zohoDraft.week.total_hours : "00:00"}{" "}
                    {zohoDraft && `· ${zohoUsedLlm ? "LLM grouping" : "fallback grouping"}`}
                  </div>
                  <div className="rounded-lg border shadow-sm">
                    <Table>
                      <TableHeader className="bg-muted/50">
                        <TableRow>
                          <TableHead>#</TableHead>
                          <TableHead>Project</TableHead>
                          <TableHead>Job</TableHead>
                          <TableHead>Work item</TableHead>
                          {zohoDates.map((date) => (
                            <TableHead key={date} className="whitespace-nowrap">
                              {date.slice(5)}
                            </TableHead>
                          ))}
                          <TableHead>Total</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {zohoDraft ? (
                          zohoDraft.entries.map((row) => (
                            <TableRow key={`${row.serial_number}-${row.work_item}`}>
                              <TableCell className="font-medium text-muted-foreground">{row.serial_number}</TableCell>
                              <TableCell className="whitespace-nowrap font-medium">{row.project_name}</TableCell>
                              <TableCell className="whitespace-nowrap text-muted-foreground">{row.job_name}</TableCell>
                              <TableCell className="max-w-xs text-secondary-foreground">{row.work_item}</TableCell>
                              {zohoDates.map((date) => (
                                <TableCell key={date} className="font-mono tabular-nums text-secondary-foreground">
                                  {row.time_entries[date] ?? "00:00"}
                                </TableCell>
                              ))}
                              <TableCell className="font-mono font-semibold tabular-nums">{row.total}</TableCell>
                            </TableRow>
                          ))
                        ) : (
                          <TableRow>
                            <TableCell
                              colSpan={5 + zohoDates.length}
                              className="py-8 text-center italic text-muted-foreground"
                            >
                              No Zoho timesheet draft generated. Click &quot;Generate Zoho draft&quot; above.
                            </TableCell>
                          </TableRow>
                        )}
                        <TableRow className="bg-muted/50 font-semibold hover:bg-muted/50">
                          <TableCell colSpan={4}>Daily Totals</TableCell>
                          {zohoDates.map((date) => (
                            <TableCell key={date} className="font-mono tabular-nums">
                              {zohoDraft ? zohoDraft.daily_totals[date] : "00:00"}
                            </TableCell>
                          ))}
                          <TableCell className="font-mono font-bold tabular-nums text-primary">
                            {zohoDraft ? zohoDraft.week.total_hours : "00:00"}
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}

              {messageAlert}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
