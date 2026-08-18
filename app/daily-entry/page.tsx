"use client";

import { useEffect, useState } from "react";
import { startOfWeek, addDays, subDays, format } from "date-fns";
import type { DailyEntry, DailyEntryInput, GitHubCommit } from "@/types";
import { PageHeader } from "@/components/page-header";

const emptyForm: DailyEntryInput = {
  entry_date: new Date().toISOString().slice(0, 10),
  short_title: "",
  work_done: "",
  jira_title: "",
  jira_description: "",
  section_override: "",
  importance: "",
  status: "draft",
};

export default function DailyEntryPage() {
  const [entries, setEntries] = useState<DailyEntry[]>([]);
  const [form, setForm] = useState<DailyEntryInput>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [selectedMonday, setSelectedMonday] = useState<Date>(() =>
    startOfWeek(new Date(), { weekStartsOn: 1 })
  );

  // GitHub commits state
  const [commitsOpen, setCommitsOpen] = useState(false);
  const [commits, setCommits] = useState<GitHubCommit[]>([]);
  const [commitsLoading, setCommitsLoading] = useState(false);
  const [commitsError, setCommitsError] = useState<string | null>(null);
  const [commitsCopied, setCommitsCopied] = useState(false);
  // Per-commit save state: sha -> 'idle' | 'saving' | 'enhancing' | 'saved' | 'error'
  const [commitSaveState, setCommitSaveState] = useState<Record<string, string>>({});

  async function loadEntries(monday: Date) {
    setLoading(true);
    const mondayStr = format(monday, "yyyy-MM-dd");
    const fridayStr = format(addDays(monday, 4), "yyyy-MM-dd");
    const response = await fetch(
      `/api/entries?weekStart=${mondayStr}&weekEnd=${fridayStr}`
    );
    const data = await response.json();
    setEntries(data.entries ?? []);
    setLoading(false);
  }

  useEffect(() => {
    loadEntries(selectedMonday);
  }, [selectedMonday]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setMessage(null);

    const method = editingId ? "PATCH" : "POST";
    const url = editingId ? `/api/entries/${editingId}` : "/api/entries";

    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });

    if (!response.ok) {
      const error = await response.json();
      setMessage(error.error ?? "Failed to save entry");
      return;
    }

    setForm(emptyForm);
    setEditingId(null);
    setMessage("Entry saved");
    await loadEntries(selectedMonday);
  }

  function startEdit(entry: DailyEntry) {
    setEditingId(entry.id);
    setForm({
      entry_date: entry.entry_date,
      short_title: entry.short_title,
      work_done: entry.work_done,
      jira_title: entry.jira_title,
      jira_description: entry.jira_description,
      section_override: entry.section_override ?? "",
      importance: entry.importance ?? "",
      status: entry.status,
    });
  }

  async function finalizeEntry(id: string) {
    const response = await fetch(`/api/entries/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "finalized" }),
    });
    if (response.ok) await loadEntries(selectedMonday);
  }

  async function deleteEntry(id: string) {
    if (!confirm("Delete this entry? This cannot be undone.")) return;
    const response = await fetch(`/api/entries/${id}`, { method: "DELETE" });
    if (response.ok) await loadEntries(selectedMonday);
  }

  function copyWeekJson() {
    const mondayStr = format(selectedMonday, "yyyy-MM-dd");
    const fridayStr = format(addDays(selectedMonday, 4), "yyyy-MM-dd");
    const filtered = entries.filter(
      (e) => e.entry_date >= mondayStr && e.entry_date <= fridayStr
    );
    const payload = filtered.map(({ id, user_id, created_at, ...rest }) => rest);
    navigator.clipboard.writeText(JSON.stringify(payload, null, 2)).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  async function fetchGitHubCommits() {
    setCommitsError(null);
    setCommits([]);
    setCommitsLoading(true);
    setCommitsOpen(true);

    const mondayStr = format(selectedMonday, "yyyy-MM-dd");
    const sundayStr = format(addDays(selectedMonday, 6), "yyyy-MM-dd");

    const response = await fetch(
      `/api/github-commits?weekStart=${mondayStr}&weekEnd=${sundayStr}`
    );
    const data = await response.json();

    if (!response.ok) {
      setCommitsError(data.error ?? "Failed to fetch commits");
    } else {
      setCommits(data.commits ?? []);
    }

    setCommitsLoading(false);
  }

  function copyAllCommits() {
    const text = commits
      .map((c) => `[${c.date}] ${c.repo}  ${c.sha}  ${c.message}`)
      .join("\n");
    navigator.clipboard.writeText(text).then(() => {
      setCommitsCopied(true);
      setTimeout(() => setCommitsCopied(false), 2000);
    });
  }

  async function saveCommitAsEntry(commit: GitHubCommit) {
    const key = commit.sha;
    setCommitSaveState((s) => ({ ...s, [key]: "saving" }));
    const firstLine = commit.message.split("\n")[0].trim();
    const response = await fetch("/api/entries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entry_date: commit.date,
        short_title: firstLine.slice(0, 100),
        work_done: commit.message.trim(),
        status: "draft",
      }),
    });
    if (response.ok) {
      setCommitSaveState((s) => ({ ...s, [key]: "saved" }));
      await loadEntries(selectedMonday);
    } else {
      setCommitSaveState((s) => ({ ...s, [key]: "error" }));
    }
  }

  async function saveCommitWithAI(commit: GitHubCommit) {
    const key = `ai-${commit.sha}`;
    setCommitSaveState((s) => ({ ...s, [key]: "enhancing" }));

    // Step 1: enhance with AI
    const enhanceRes = await fetch("/api/github-commits/enhance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        commit_message: commit.message,
        repo: commit.repo,
        date: commit.date,
      }),
    });

    if (!enhanceRes.ok) {
      setCommitSaveState((s) => ({ ...s, [key]: "error" }));
      return;
    }

    const enhanced = await enhanceRes.json() as {
      short_title: string;
      work_done: string;
      entry_date: string;
    };

    // Step 2: save the enhanced entry
    const saveRes = await fetch("/api/entries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entry_date: enhanced.entry_date,
        short_title: enhanced.short_title,
        work_done: enhanced.work_done,
        status: "draft",
      }),
    });

    if (saveRes.ok) {
      setCommitSaveState((s) => ({ ...s, [key]: "saved" }));
      await loadEntries(selectedMonday);
    } else {
      setCommitSaveState((s) => ({ ...s, [key]: "error" }));
    }
  }

  // Group commits by date for display
  const commitsByDate = commits.reduce<Record<string, GitHubCommit[]>>((acc, c) => {
    (acc[c.date] ??= []).push(c);
    return acc;
  }, {});
  const sortedDates = Object.keys(commitsByDate).sort((a, b) => b.localeCompare(a));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Entry"
        description="Add task notes for the day. Finalize when ready for weekly report generation."
      />

      <form onSubmit={handleSubmit} className="card space-y-4" data-testid="daily-entry-form">
        <h2 className="text-lg font-medium">{editingId ? "Edit entry" : "New entry"}</h2>
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="entry_date">Date</label>
            <input
              id="entry_date"
              data-testid="entry-date"
              type="date"
              className="input cursor-pointer"
              value={form.entry_date}
              onChange={(e) => setForm({ ...form, entry_date: e.target.value })}
              onClick={(e) => {
                try {
                  e.currentTarget.showPicker();
                } catch {}
              }}
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="short_title">Short title</label>
            <input
              id="short_title"
              data-testid="entry-title"
              className="input"
              value={form.short_title}
              onChange={(e) => setForm({ ...form, short_title: e.target.value })}
              required
            />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="work_done">What was done</label>
          <textarea
            id="work_done"
            data-testid="entry-work-done"
            className="input min-h-24"
            value={form.work_done}
            onChange={(e) => setForm({ ...form, work_done: e.target.value })}
            required
          />
        </div>
        <div className="flex gap-3">
          <button type="submit" data-testid="save-entry" className="btn-primary">
            {editingId ? "Update entry" : "Save entry"}
          </button>
          {editingId && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setEditingId(null);
                setForm(emptyForm);
              }}
            >
              Cancel edit
            </button>
          )}
        </div>
        {message && <p className="text-sm text-brand-700">{message}</p>}
      </form>

      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-medium text-slate-900">Recent entries</h2>
            <button
              type="button"
              data-testid="copy-week-json"
              className="btn-secondary py-1 px-3 text-xs"
              onClick={copyWeekJson}
              disabled={loading || entries.length === 0}
            >
              {copied ? "✓ Copied!" : "Copy JSON"}
            </button>
          </div>
          <div className="flex items-center gap-2 flex-col sm:flex-row w-full">
            <button
              type="button"
              onClick={() => setSelectedMonday((m) => subDays(m, 7))}
              className="btn-secondary py-1.5 px-3 text-xs w-full"
            >
              Previous Week
            </button>
            <span className="text-xs font-semibold text-slate-700 bg-slate-100 px-3 py-2 rounded-lg min-w-[200px] text-center w-full">
              {(() => {
                const mondayFormatted = format(selectedMonday, "MMM d, yyyy");
                const fridayFormatted = format(addDays(selectedMonday, 4), "MMM d, yyyy");
                return `${mondayFormatted} – ${fridayFormatted}`;
              })()}
            </span>
            <button
              type="button"
              onClick={() => setSelectedMonday((m) => addDays(m, 7))}
              className="btn-secondary py-1.5 px-3 text-xs w-full"
            >
              Next Week
            </button>
          </div>
        </div>

        {/* GitHub commits panel */}
        <div className="border-b border-slate-100 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              data-testid="fetch-github-commits"
              className="btn-secondary py-1.5 px-3 text-xs flex items-center gap-1.5"
              onClick={fetchGitHubCommits}
              disabled={commitsLoading}
            >
              {/* GitHub mark SVG */}
              <svg className="w-3.5 h-3.5" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38
                  0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13
                  -.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66
                  .07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15
                  -.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27
                  .68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12
                  .51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48
                  0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
              </svg>
              {commitsLoading ? "Fetching…" : "Fetch GitHub commits"}
            </button>
            {commitsOpen && !commitsLoading && (
              <span className="text-xs text-slate-500">
                {commits.length === 0 && !commitsError
                  ? "No commits found for this week"
                  : `${commits.length} commit${commits.length !== 1 ? "s" : ""}`}
              </span>
            )}
          </div>

          {commitsOpen && (
            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 overflow-hidden">
              {/* Panel header */}
              <div className="flex items-center justify-between px-4 py-2 bg-slate-100 border-b border-slate-200">
                <span className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
                  GitHub commits —{" "}
                  {format(selectedMonday, "MMM d")}–{format(addDays(selectedMonday, 6), "MMM d, yyyy")}
                </span>
                <div className="flex items-center gap-2">
                  {commits.length > 0 && (
                    <button
                      type="button"
                      className="btn-secondary py-1 px-2.5 text-xs"
                      onClick={copyAllCommits}
                    >
                      {commitsCopied ? "✓ Copied!" : "Copy all"}
                    </button>
                  )}
                  <button
                    type="button"
                    className="text-slate-400 hover:text-slate-600 text-sm leading-none px-1"
                    onClick={() => setCommitsOpen(false)}
                    aria-label="Close commits panel"
                  >
                    ✕
                  </button>
                </div>
              </div>

              {/* Panel body */}
              <div className="max-h-96 overflow-y-auto">
                {commitsLoading && (
                  <p className="px-4 py-6 text-sm text-slate-500 text-center">
                    Fetching commits from GitHub…
                  </p>
                )}

                {!commitsLoading && commitsError && (
                  <div className="px-4 py-4 text-sm text-red-600 space-y-1">
                    <p className="font-medium">Could not fetch commits</p>
                    <p className="text-red-500">{commitsError}</p>
                    {commitsError.includes("credentials not configured") && (
                      <p className="text-slate-500 text-xs mt-2">
                        Go to{" "}
                        <a href="/settings" className="text-brand-600 underline hover:text-brand-800">
                          Settings
                        </a>{" "}
                        to add your GitHub username and Personal Access Token.
                      </p>
                    )}
                  </div>
                )}

                {!commitsLoading && !commitsError && commits.length === 0 && (
                  <p className="px-4 py-6 text-sm text-slate-500 text-center">
                    No commits found for this week.
                  </p>
                )}

                {!commitsLoading && !commitsError && commits.length > 0 && (
                  <div className="divide-y divide-slate-100">
                    {sortedDates.map((date) => (
                      <div key={date} className="px-4 py-3">
                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
                          {format(new Date(date + "T00:00:00"), "EEEE, MMM d")}
                        </p>
                        <ul className="space-y-2">
                          {commitsByDate[date].map((commit) => (
                            <li key={commit.sha} className="flex items-start gap-3">
                              <span className="mt-0.5 font-mono text-xs text-slate-400 shrink-0 w-14">
                                {commit.sha}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="text-sm text-slate-800 leading-snug whitespace-pre-wrap">
                                  {commit.message.trim()}
                                </p>
                                <div className="flex items-center gap-2 mt-1 flex-wrap">
                                  <span className="text-xs text-slate-400 truncate">
                                    {commit.repo}
                                  </span>
                                  <a
                                    href={commit.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-xs text-brand-600 hover:text-brand-800 shrink-0"
                                  >
                                    View ↗
                                  </a>
                                  <button
                                    type="button"
                                    disabled={!!commitSaveState[commit.sha] && commitSaveState[commit.sha] !== "error"}
                                    onClick={() => saveCommitAsEntry(commit)}
                                    className="btn-secondary py-0.5 px-2 text-xs shrink-0 disabled:opacity-50"
                                  >
                                    {commitSaveState[commit.sha] === "saving" && "Saving…"}
                                    {commitSaveState[commit.sha] === "saved" && "✓ Saved"}
                                    {commitSaveState[commit.sha] === "error" && "Retry"}
                                    {(!commitSaveState[commit.sha] || commitSaveState[commit.sha] === "idle") && "Save as entry"}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={!!commitSaveState[`ai-${commit.sha}`] && commitSaveState[`ai-${commit.sha}`] !== "error"}
                                    onClick={() => saveCommitWithAI(commit)}
                                    className="btn-primary py-0.5 px-2 text-xs shrink-0 disabled:opacity-50"
                                  >
                                    {commitSaveState[`ai-${commit.sha}`] === "enhancing" && "✨ Enhancing…"}
                                    {commitSaveState[`ai-${commit.sha}`] === "saving" && "Saving…"}
                                    {commitSaveState[`ai-${commit.sha}`] === "saved" && "✓ Saved with AI"}
                                    {commitSaveState[`ai-${commit.sha}`] === "error" && "Retry AI"}
                                    {(!commitSaveState[`ai-${commit.sha}`] || commitSaveState[`ai-${commit.sha}`] === "idle") && "✨ Save with AI"}
                                  </button>
                                </div>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {loading ? (
          <p className="mt-4 text-sm text-slate-500">Loading...</p>
        ) : entries.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">No entries yet.</p>
        ) : (() => {
          const mondayStr = format(selectedMonday, "yyyy-MM-dd");
          const fridayStr = format(addDays(selectedMonday, 4), "yyyy-MM-dd");
          const filteredEntries = entries.filter((entry) => {
            return entry.entry_date >= mondayStr && entry.entry_date <= fridayStr;
          });

          return (
            <div className="mt-4 space-y-4">
              {/* Mobile card list */}
              <div className="mt-4 space-y-3 md:hidden">
                {filteredEntries.length === 0 ? (
                  <p className="text-sm text-slate-500">No entries found for this week.</p>
                ) : (
                  filteredEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-sm font-medium text-slate-900">
                          {entry.entry_date}
                        </span>
                        {entry.status === "finalized" ? (
                          <span className="inline-flex items-center rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-medium text-green-700 border border-green-200">
                            Finalized
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 border border-amber-200">
                            Draft
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-slate-900 mb-1">
                        {entry.short_title}
                      </p>
                      <p className="text-xs text-slate-500 line-clamp-2 mb-3">
                        {entry.work_done}
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className="btn-secondary py-1 px-3 text-xs"
                          onClick={() => startEdit(entry)}
                        >
                          Edit
                        </button>
                        {entry.status === "draft" && (
                          <button
                            type="button"
                            data-testid={`finalize-${entry.id}`}
                            className="btn-primary py-1 px-3 text-xs"
                            onClick={() => finalizeEntry(entry.id)}
                          >
                            Finalize
                          </button>
                        )}
                        <button
                          type="button"
                          className="py-1 px-3 text-xs rounded-lg border border-red-200 text-red-600 hover:bg-red-50 transition-colors"
                          onClick={() => deleteEntry(entry.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-lg">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-50">
                    <tr>
                      <th
                        scope="col"
                        className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500"
                      >
                        Date
                      </th>
                      <th
                        scope="col"
                        className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500"
                      >
                        Title
                      </th>
                      <th
                        scope="col"
                        className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500"
                      >
                        What Was Done
                      </th>
                      <th
                        scope="col"
                        className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500"
                      >
                        Status
                      </th>
                      <th
                        scope="col"
                        className="relative px-6 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500"
                      >
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-slate-200">
                    {filteredEntries.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-6 py-10 text-center text-sm text-slate-500"
                        >
                          No entries found for this week.
                        </td>
                      </tr>
                    ) : (
                      filteredEntries.map((entry) => (
                        <tr
                          key={entry.id}
                          className="hover:bg-slate-50/50 transition-colors"
                        >
                          <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-900 font-medium">
                            {entry.entry_date}
                          </td>
                          <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-900">
                            {entry.short_title}
                          </td>
                          <td
                            className="px-6 py-4 text-sm text-slate-600 max-w-xs truncate"
                            title={entry.work_done}
                          >
                            {entry.work_done}
                          </td>
                          <td className="whitespace-nowrap px-6 py-4 text-sm">
                            {entry.status === "finalized" ? (
                              <span className="inline-flex items-center rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-medium text-green-700 border border-green-200">
                                Finalized
                              </span>
                            ) : (
                              <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 border border-amber-200">
                                Draft
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-6 py-4 text-right text-sm font-medium">
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                className="btn-secondary py-1 px-3 text-xs"
                                onClick={() => startEdit(entry)}
                              >
                                Edit
                              </button>
                              {entry.status === "draft" && (
                                <button
                                  type="button"
                                  data-testid={`finalize-${entry.id}`}
                                  className="btn-primary py-1 px-3 text-xs"
                                  onClick={() => finalizeEntry(entry.id)}
                                >
                                  Finalize
                                </button>
                              )}
                              <button
                                type="button"
                                className="py-1 px-3 text-xs rounded-lg border border-red-200 text-red-600 hover:bg-red-50 transition-colors"
                                onClick={() => deleteEntry(entry.id)}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}
      </section>
    </div>
  );
}
