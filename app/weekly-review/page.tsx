"use client";

import { useEffect, useMemo, useState } from "react";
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
    </div>
  );
}
