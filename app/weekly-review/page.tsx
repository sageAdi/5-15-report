"use client";

import { useEffect, useMemo, useState } from "react";
import type { ZohoTimesheetDraft } from "@/lib/zoho-timesheet";
import type { DailyEntry, WeeklyReport } from "@/types";
import { PageHeader } from "@/components/page-header";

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
  const [data, setData] = useState<ReviewPayload | null>(null);
  const [editedBody, setEditedBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [zohoDraft, setZohoDraft] = useState<ZohoTimesheetDraft | null>(null);
  const [zohoUsedLlm, setZohoUsedLlm] = useState(false);
  const [zohoLoading, setZohoLoading] = useState(false);
  const [zohoFillLoading, setZohoFillLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"report" | "zoho">("report");
  const [selectedMonday, setSelectedMonday] = useState("");
  const [showCalendar, setShowCalendar] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState<Date>(new Date());

  useEffect(() => {
    if (selectedMonday) {
      setCalendarMonth(new Date(selectedMonday + "T12:00:00"));
    }
  }, [selectedMonday]);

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

  async function copyZohoBookmarklet() {
    setMessage(null);
    try {
      const response = await fetch("/api/zoho-timesheet/bookmarklet");
      const result = await response.json();
      if (!response.ok) {
        setMessage(result.error ?? "Could not build bookmarklet");
        return;
      }
      await navigator.clipboard.writeText(result.bookmarklet);
      setMessage(
        "Bookmarklet copied. Create a bookmark, paste this as the URL, name it Fill Zoho Timesheet."
      );
    } catch {
      setMessage("Could not copy bookmarklet");
    }
  }

  async function fillZohoInBrowser() {
    if (!zohoDraft) return;
    setMessage(null);
    setZohoFillLoading(true);
    try {
      const response = await fetch("/api/zoho-timesheet/fill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draft: zohoDraft }),
      });
      const result = await response.json();
      if (!response.ok) {
        setMessage(result.error ?? "Could not start Zoho browser fill");
        return;
      }
      setMessage(result.message ?? "Chromium opened for Zoho fill");
    } catch {
      setMessage("Could not start Zoho browser fill");
    } finally {
      setZohoFillLoading(false);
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
    return <p className="text-sm text-slate-500">Loading weekly review...</p>;
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Weekly Review"
        description="Review and finalize your weekly generated report."
      >
        {data && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Select Week:
            </span>
            
            {/* Custom Popover Week Picker (Monday to Friday only) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowCalendar(!showCalendar)}
                className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-3 py-1.5 text-xs font-semibold shadow-sm focus:border-brand-600 focus:outline-none flex items-center gap-2"
              >
                <svg className="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span>
                  Week of {data.weekStart}
                </span>
              </button>

              {showCalendar && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowCalendar(false)} />
                  <div className="absolute right-0 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-4 shadow-xl z-20 space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <button
                        type="button"
                        className="p-1 hover:bg-slate-100 rounded text-slate-600 transition"
                        onClick={() => {
                          setCalendarMonth((prev) => {
                            const d = new Date(prev);
                            d.setMonth(d.getMonth() - 1);
                            return d;
                          });
                        }}
                      >
                        &larr;
                      </button>
                      <span className="text-sm font-bold text-slate-900">
                        {calendarMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
                      </span>
                      <button
                        type="button"
                        className="p-1 hover:bg-slate-100 rounded text-slate-600 transition"
                        onClick={() => {
                          setCalendarMonth((prev) => {
                            const d = new Date(prev);
                            d.setMonth(d.getMonth() + 1);
                            return d;
                          });
                        }}
                      >
                        &rarr;
                      </button>
                    </div>

                    <div className="space-y-1">
                      <div className="grid grid-cols-5 text-center text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        <span>M</span>
                        <span>T</span>
                        <span>W</span>
                        <span>T</span>
                        <span>F</span>
                      </div>

                      {(() => {
                        const year = calendarMonth.getFullYear();
                        const month = calendarMonth.getMonth();
                        const firstDay = new Date(year, month, 1);
                        const firstDayOfWeek = firstDay.getDay();
                        const diff = 1 - (firstDayOfWeek === 0 ? 7 : firstDayOfWeek);
                        const startMonday = new Date(year, month, 1 + diff);

                        const weeks = [];
                        let current = new Date(startMonday);
                        for (let i = 0; i < 6; i++) {
                          weeks.push(new Date(current));
                          current.setDate(current.getDate() + 7);
                        }

                        return weeks.map((weekMon, idx) => {
                          const weekMonStr = `${weekMon.getFullYear()}-${String(weekMon.getMonth() + 1).padStart(2, "0")}-${String(weekMon.getDate()).padStart(2, "0")}`;
                          const isSelected = selectedMonday === weekMonStr;
                          
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => {
                                loadReview(weekMonStr);
                                setShowCalendar(false);
                              }}
                              className={`grid grid-cols-5 w-full text-center py-1.5 rounded-lg text-xs transition duration-150 group hover:bg-brand-50 ${
                                isSelected ? "bg-brand-600 text-white hover:bg-brand-600" : "text-slate-700 hover:text-brand-700"
                              }`}
                            >
                              {[0, 1, 2, 3, 4].map((dayIdx) => {
                                const dayDate = new Date(weekMon);
                                dayDate.setDate(weekMon.getDate() + dayIdx);
                                const isCurrentMonth = dayDate.getMonth() === month;
                                return (
                                  <span
                                    key={dayIdx}
                                    className={`font-medium ${
                                      isSelected
                                        ? "text-white"
                                        : isCurrentMonth
                                        ? "text-slate-800 group-hover:text-brand-700"
                                        : "text-slate-300"
                                    }`}
                                  >
                                    {dayDate.getDate()}
                                  </span>
                                );
                              })}
                            </button>
                          );
                        });
                      })()}
                    </div>
                  </div>
                </>
              )}
            </div>

            <span className="hidden sm:inline text-xs font-medium text-slate-400">
              ({data.weekStart} to {data.weekEnd})
            </span>
          </div>
        )}
      </PageHeader>
      
      {/* Messages / Warnings banner area */}
      <div className="space-y-3">
        {data?.report?.confidence_flag && (
          <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800 flex items-start gap-2 shadow-sm">
            <svg className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <div>
              <span className="font-semibold">Low confidence:</span> source material may be sparse. Review carefully before approval.
            </div>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="border-b border-slate-200">
        <nav className="-mb-px flex space-x-8" aria-label="Tabs">
          <button
            onClick={() => setActiveTab("report")}
            className={`border-b-2 py-4 px-1 text-sm font-medium transition duration-150 ${
              activeTab === "report"
                ? "border-brand-600 text-brand-600"
                : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700"
            }`}
          >
            Weekly Report Draft
          </button>
          <button
            onClick={() => setActiveTab("zoho")}
            className={`border-b-2 py-4 px-1 text-sm font-medium transition duration-150 ${
              activeTab === "zoho"
                ? "border-brand-600 text-brand-600"
                : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700"
            }`}
          >
            Zoho Timesheet Draft
          </button>
        </nav>
      </div>

      {/* Tab Contents */}
      {activeTab === "report" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Left column: Report editor */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">Weekly Report Draft</h2>
              <button
                type="button"
                data-testid="generate-report"
                className="rounded-lg bg-brand-600 hover:bg-brand-700 text-white px-3 py-1.5 text-xs font-semibold shadow-sm transition disabled:opacity-50"
                onClick={generateReport}
              >
                {data?.report ? "Regenerate report" : "Generate report"}
              </button>
            </div>

            <div className="rounded-lg bg-slate-50 p-4 border border-slate-200 shadow-inner">
              <div className="text-[10px] font-bold text-slate-400 tracking-wider mb-2">
                REVIEW CONTENT (5-15 FORMAT)
              </div>
              <textarea
                data-testid="report-body"
                className="w-full bg-transparent border-0 resize-none font-mono text-sm text-slate-800 focus:outline-none focus:ring-0 min-h-[340px]"
                value={editedBody}
                onChange={(e) => setEditedBody(e.target.value)}
                placeholder="Generate a report to begin editing..."
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 mt-5">
              <button
                type="button"
                data-testid="approve-report"
                className="rounded-lg bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 text-sm font-semibold shadow-sm transition disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={approveReport}
                disabled={!editedBody.trim()}
              >
                Approve
              </button>
              <button
                type="button"
                data-testid="save-report"
                className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-4 py-2 text-sm font-semibold shadow-sm transition disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={saveEdits}
                disabled={!data?.report}
              >
                Save edits
              </button>
              <button
                type="button"
                data-testid="copy-report"
                className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-4 py-2 text-sm font-semibold shadow-sm transition disabled:opacity-50"
                onClick={copyReport}
                disabled={!editedBody.trim()}
              >
                Copy report
              </button>
              {mailtoHref ? (
                <a
                  href={mailtoHref}
                  data-testid="open-mail-app"
                  className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-4 py-2 text-sm font-semibold shadow-sm transition inline-flex items-center"
                >
                  Open in mail app
                </a>
              ) : (
                <button
                  type="button"
                  className="rounded-lg border border-slate-300 bg-white text-slate-400 px-4 py-2 text-sm font-semibold transition cursor-not-allowed"
                  disabled
                >
                  Open in mail app
                </button>
              )}
            </div>

            {message && (
              <p className="mt-4 rounded-lg bg-brand-50 border border-brand-100 p-3 text-sm font-medium text-brand-700">
                {message}
              </p>
            )}
          </div>

          {/* Right column: Source entries */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-4 border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">Source Entries</h2>
              {data?.sourceEntries?.length ? (
                <span className="ml-auto text-xs font-semibold text-slate-400 bg-slate-100 rounded-full px-2 py-0.5">
                  {data.sourceEntries.length} {data.sourceEntries.length === 1 ? "entry" : "entries"}
                </span>
              ) : null}
            </div>

            {!data?.sourceEntries?.length ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <svg className="h-10 w-10 text-slate-300 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <p className="text-sm text-slate-400 italic">No daily entries for this week yet.</p>
              </div>
            ) : (
              <div className="space-y-5 max-h-[560px] overflow-y-auto pr-1">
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
                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                          <span>{dayLabel}</span>
                          <span className="flex-1 border-t border-slate-100" />
                        </div>
                        <div className="space-y-2">
                          {dayEntries.map((entry) => (
                            <div
                              key={entry.id}
                              className="rounded-lg border border-slate-100 bg-slate-50 px-4 py-3 hover:border-slate-200 transition"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-sm font-semibold text-slate-800 leading-snug">
                                  {entry.short_title || entry.jira_title || "(No title)"}
                                </p>
                                {entry.status === "finalized" ? (
                                  <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-emerald-600 bg-emerald-50 rounded-full px-2 py-0.5 border border-emerald-100">
                                    Finalized
                                  </span>
                                ) : (
                                  <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-amber-600 bg-amber-50 rounded-full px-2 py-0.5 border border-amber-100">
                                    Draft
                                  </span>
                                )}
                              </div>
                              {entry.work_done && (
                                <p className="mt-1.5 text-xs text-slate-500 line-clamp-3 leading-relaxed">
                                  {entry.work_done}
                                </p>
                              )}
                              {entry.section_override && (
                                <span className="mt-2 inline-block text-[10px] font-semibold text-brand-600 bg-brand-50 rounded-full px-2 py-0.5 border border-brand-100">
                                  {entry.section_override}
                                </span>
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
          </div>
        </div>
      )}

      {activeTab === "zoho" && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
          <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-slate-900">Zoho timesheet draft</h2>
              <p className="text-sm text-slate-500 max-w-xl">
                Keeps default Stand-up rows, then consolidates weekly work into at most 2 ABM - AIPD work rows.
              </p>
            </div>
            
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="generate-zoho-timesheet"
                className="w-full sm:w-auto rounded-lg bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 text-sm font-semibold shadow-sm transition disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={generateZohoTimesheet}
                disabled={zohoLoading || !data?.sourceEntries.length}
              >
                {zohoLoading ? "Generating..." : zohoDraft ? "Regenerate Zoho draft" : "Generate Zoho draft"}
              </button>
              <button
                type="button"
                data-testid="fill-zoho-browser"
                className="w-full sm:w-auto rounded-lg bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 text-sm font-semibold shadow-sm transition disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={fillZohoInBrowser}
                disabled={!zohoDraft || zohoFillLoading}
              >
                {zohoFillLoading ? "Opening browser..." : "Fill in Zoho browser"}
              </button>
              <button
                type="button"
                data-testid="copy-zoho-timesheet"
                className="w-full sm:w-auto rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-4 py-2 text-sm font-semibold shadow-sm transition disabled:opacity-50"
                onClick={copyZohoTimesheet}
                disabled={!zohoDraft}
              >
                Copy JSON
              </button>
              <button
                type="button"
                data-testid="copy-zoho-bookmarklet"
                className="w-full sm:w-auto rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-4 py-2 text-sm font-semibold shadow-sm transition"
                onClick={copyZohoBookmarklet}
              >
                Copy fill bookmarklet
              </button>
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 p-5 border border-slate-100">
            <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-600">
              <li>Ensure you are logged into Zoho Projects in your current browser session.</li>
              <li>Verify that the &quot;ABM - AIPD&quot; project is active in your timesheet list.</li>
              <li>Click <strong>Fill in Zoho browser</strong> to push the consolidated hours automatically.</li>
              <li>Review and submit the timesheet within the Zoho interface.</li>
            </ol>
            <div className="mt-4 pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
              <div>
                First run: <code className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">npx playwright install chromium</code>
              </div>
              <div>
                Fallback:{" "}
                <a className="font-semibold text-brand-600 hover:text-brand-700 underline" href="/zoho-fill">
                  bookmarklet install
                </a>{" "}
                + Copy JSON.
              </div>
            </div>
          </div>

          {data && (
            <div className="space-y-4 pt-2">
              <div className="text-sm font-semibold text-slate-700">
                Summary: Week {zohoDraft ? zohoDraft.week.start_date : data.weekStart} to {zohoDraft ? zohoDraft.week.end_date : data.weekEnd} · Total {zohoDraft ? zohoDraft.week.total_hours : "00:00"} {zohoDraft && `· ${zohoUsedLlm ? "LLM grouping" : "fallback grouping"}`}
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-200 shadow-sm">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-4 py-3 font-semibold text-slate-600">#</th>
                      <th className="px-4 py-3 font-semibold text-slate-600">Project</th>
                      <th className="px-4 py-3 font-semibold text-slate-600">Job</th>
                      <th className="px-4 py-3 font-semibold text-slate-600">Work item</th>
                      {zohoDates.map((date) => (
                        <th key={date} className="px-4 py-3 font-semibold text-slate-600 whitespace-nowrap">
                          {date.slice(5)}
                        </th>
                      ))}
                      <th className="px-4 py-3 font-semibold text-slate-600">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {zohoDraft ? (
                      zohoDraft.entries.map((row) => (
                        <tr key={`${row.serial_number}-${row.work_item}`} className="hover:bg-slate-50/50 transition duration-150">
                          <td className="px-4 py-3 text-slate-500 font-medium">{row.serial_number}</td>
                          <td className="px-4 py-3 text-slate-900 font-medium whitespace-nowrap">{row.project_name}</td>
                          <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{row.job_name}</td>
                          <td className="px-4 py-3 text-slate-600 max-w-xs">{row.work_item}</td>
                          {zohoDates.map((date) => (
                            <td key={date} className="px-4 py-3 font-mono tabular-nums text-slate-600">
                              {row.time_entries[date] ?? "00:00"}
                            </td>
                          ))}
                          <td className="px-4 py-3 font-mono tabular-nums font-semibold text-slate-900">{row.total}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5 + zohoDates.length} className="px-4 py-8 text-center text-slate-400 italic">
                          No Zoho timesheet draft generated. Click &quot;Generate Zoho draft&quot; above.
                        </td>
                      </tr>
                    )}
                    <tr className="bg-slate-50/75 font-semibold text-slate-900">
                      <td className="px-4 py-3" colSpan={4}>
                        Daily Totals
                      </td>
                      {zohoDates.map((date) => (
                        <td key={date} className="px-4 py-3 font-mono tabular-nums">
                          {zohoDraft ? zohoDraft.daily_totals[date] : "00:00"}
                        </td>
                      ))}
                      <td className="px-4 py-3 font-mono tabular-nums text-brand-600 font-bold">{zohoDraft ? zohoDraft.week.total_hours : "00:00"}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {message && (
            <p className="mt-4 rounded-lg bg-brand-50 border border-brand-100 p-3 text-sm font-medium text-brand-700">
              {message}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
