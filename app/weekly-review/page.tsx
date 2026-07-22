"use client";

import { useEffect, useMemo, useState } from "react";
import type { ZohoTimesheetDraft } from "@/lib/zoho-timesheet";
import type { DailyEntry, WeeklyReport } from "@/types";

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

  async function loadReview() {
    setLoading(true);
    const response = await fetch("/api/reports/current");
    const payload = await response.json();
    setData(payload);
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
    const response = await fetch("/api/reports/generate", { method: "POST" });
    const result = await response.json();
    if (!response.ok) {
      setMessage(result.error ?? "Generation failed");
      return;
    }
    setMessage("Report generated");
    await loadReview();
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
    await loadReview();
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
    await loadReview();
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
      const response = await fetch("/api/zoho-timesheet/generate", { method: "POST" });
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
    if (!zohoDraft) return [];
    return Object.keys(zohoDraft.daily_totals).sort();
  }, [zohoDraft]);

  if (loading) {
    return <p className="text-sm text-slate-500">Loading weekly review...</p>;
  }

  return (
    <div className="space-y-6">
      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">Weekly Review</h1>
            {data && (
              <p className="mt-1 text-sm text-slate-600">
                Week: {data.weekStart} to {data.weekEnd}
              </p>
            )}
          </div>
          <button type="button" data-testid="generate-report" className="btn-primary" onClick={generateReport}>
            {data?.report ? "Regenerate report" : "Generate report"}
          </button>
        </div>
        {data?.report?.confidence_flag && (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Low confidence: source material may be sparse. Review carefully before approval.
          </p>
        )}
        {data && !data.outlookEnabled && (
          <p className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-600">
            Outlook draft creation is disabled. After approval, copy the report or open your mail app.
          </p>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="text-lg font-medium">Source entries</h2>
          {data?.sourceEntries.length ? (
            <ul className="mt-4 space-y-3">
              {data.sourceEntries.map((entry) => (
                <li key={entry.id} className="rounded-lg border border-slate-200 p-3 text-sm">
                  <p className="font-medium">{entry.short_title}</p>
                  <p className="text-slate-500">{entry.entry_date}</p>
                  <p className="mt-1 whitespace-pre-wrap text-slate-700">{entry.work_done}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-slate-500">No daily entries for this week.</p>
          )}
        </section>

        <section className="card space-y-4">
          <h2 className="text-lg font-medium">Report draft</h2>
          <textarea
            data-testid="report-body"
            className="input min-h-80 font-mono text-sm"
            value={editedBody}
            onChange={(e) => setEditedBody(e.target.value)}
            placeholder="Generate a report to begin editing..."
          />
          <div className="flex flex-wrap gap-3">
            <button type="button" data-testid="save-report" className="btn-secondary" onClick={saveEdits} disabled={!data?.report}>
              Save edits
            </button>
            <button type="button" data-testid="approve-report" className="btn-primary" onClick={approveReport} disabled={!editedBody.trim()}>
              Approve
            </button>
            <button
              type="button"
              data-testid="copy-report"
              className="btn-secondary"
              onClick={copyReport}
              disabled={!editedBody.trim()}
            >
              Copy report
            </button>
            {mailtoHref ? (
              <a
                href={mailtoHref}
                data-testid="open-mail-app"
                className="btn-secondary"
              >
                Open in mail app
              </a>
            ) : (
              <button type="button" className="btn-secondary" disabled>
                Open in mail app
              </button>
            )}
          </div>
          {message && <p className="text-sm text-brand-700">{message}</p>}
        </section>
      </div>

      <section className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-medium">Zoho timesheet draft</h2>
            <p className="mt-1 text-sm text-slate-600">
              Keeps default Stand-up rows, then consolidates weekly work into at most 2 ABM - AIPD
              work rows.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              data-testid="generate-zoho-timesheet"
              className="btn-primary"
              onClick={generateZohoTimesheet}
              disabled={zohoLoading || !data?.sourceEntries.length}
            >
              {zohoLoading ? "Generating..." : zohoDraft ? "Regenerate Zoho draft" : "Generate Zoho draft"}
            </button>
            <button
              type="button"
              data-testid="fill-zoho-browser"
              className="btn-primary"
              onClick={fillZohoInBrowser}
              disabled={!zohoDraft || zohoFillLoading}
            >
              {zohoFillLoading ? "Opening browser..." : "Fill in Zoho browser"}
            </button>
            <button
              type="button"
              data-testid="copy-zoho-timesheet"
              className="btn-secondary"
              onClick={copyZohoTimesheet}
              disabled={!zohoDraft}
            >
              Copy JSON
            </button>
            <button
              type="button"
              data-testid="copy-zoho-bookmarklet"
              className="btn-secondary"
              onClick={copyZohoBookmarklet}
            >
              Copy fill bookmarklet
            </button>
          </div>
        </div>

        <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-600">
          <li>Generate the Zoho draft.</li>
          <li>
            Click <strong>Fill in Zoho browser</strong> (local app only). Chromium opens with a
            saved login profile.
          </li>
          <li>Log into Zoho if needed, then open Time Tracker → Weekly Log for that week.</li>
          <li>Wait for the grid to fill. Review Project/Job/hours — then Save manually in Zoho.</li>
        </ol>
        <p className="text-xs text-slate-500">
          First run: <code className="rounded bg-slate-100 px-1">npx playwright install chromium</code>
          . Fallback:{" "}
          <a className="text-brand-700 underline" href="/zoho-fill">
            bookmarklet install
          </a>{" "}
          + Copy JSON.
        </p>

        {zohoDraft && (
          <>
            <p className="text-sm text-slate-600">
              Week {zohoDraft.week.start_date} to {zohoDraft.week.end_date} · Total{" "}
              {zohoDraft.week.total_hours}
              {zohoUsedLlm ? " · LLM grouping" : " · fallback grouping"}
            </p>
            <div className="overflow-x-auto">
              <table className="min-w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="px-2 py-2 font-medium">#</th>
                    <th className="px-2 py-2 font-medium">Project</th>
                    <th className="px-2 py-2 font-medium">Job</th>
                    <th className="px-2 py-2 font-medium">Work item</th>
                    {zohoDates.map((date) => (
                      <th key={date} className="px-2 py-2 font-medium whitespace-nowrap">
                        {date.slice(5)}
                      </th>
                    ))}
                    <th className="px-2 py-2 font-medium">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {zohoDraft.entries.map((row) => (
                    <tr key={`${row.serial_number}-${row.work_item}`} className="border-b border-slate-100">
                      <td className="px-2 py-2">{row.serial_number}</td>
                      <td className="px-2 py-2 whitespace-nowrap">{row.project_name}</td>
                      <td className="px-2 py-2 whitespace-nowrap">{row.job_name}</td>
                      <td className="px-2 py-2 max-w-xs">{row.work_item}</td>
                      {zohoDates.map((date) => (
                        <td key={date} className="px-2 py-2 font-mono tabular-nums">
                          {row.time_entries[date] ?? "00:00"}
                        </td>
                      ))}
                      <td className="px-2 py-2 font-mono tabular-nums">{row.total}</td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50 font-medium">
                    <td className="px-2 py-2" colSpan={4}>
                      Total
                    </td>
                    {zohoDates.map((date) => (
                      <td key={date} className="px-2 py-2 font-mono tabular-nums">
                        {zohoDraft.daily_totals[date]}
                      </td>
                    ))}
                    <td className="px-2 py-2 font-mono tabular-nums">{zohoDraft.week.total_hours}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
