"use client";

import { useEffect, useState } from "react";
import { startOfWeek, addDays, subDays, format } from "date-fns";
import type { DailyEntry, DailyEntryInput } from "@/types";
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
  const [selectedMonday, setSelectedMonday] = useState<Date>(() => startOfWeek(new Date(), { weekStartsOn: 1 }));

  async function loadEntries(monday: Date) {
    setLoading(true);
    const mondayStr = format(monday, "yyyy-MM-dd");
    const fridayStr = format(addDays(monday, 4), "yyyy-MM-dd");
    const response = await fetch(`/api/entries?weekStart=${mondayStr}&weekEnd=${fridayStr}`);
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
                    <div key={entry.id} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-sm font-medium text-slate-900">{entry.entry_date}</span>
                        {entry.status === "finalized" ? (
                          <span className="inline-flex items-center rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-medium text-green-700 border border-green-200">Finalized</span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 border border-amber-200">Draft</span>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-slate-900 mb-1">{entry.short_title}</p>
                      <p className="text-xs text-slate-500 line-clamp-2 mb-3">{entry.work_done}</p>
                      <div className="flex gap-2">
                        <button type="button" className="btn-secondary py-1 px-3 text-xs" onClick={() => startEdit(entry)}>Edit</button>
                        {entry.status === "draft" && (
                          <button type="button" data-testid={`finalize-${entry.id}`} className="btn-primary py-1 px-3 text-xs" onClick={() => finalizeEntry(entry.id)}>Finalize</button>
                        )}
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
                      <th scope="col" className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Date
                      </th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Title
                      </th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                        What Was Done
                      </th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Status
                      </th>
                      <th scope="col" className="relative px-6 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-slate-200">
                    {filteredEntries.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-6 py-10 text-center text-sm text-slate-500">
                          No entries found for this week.
                        </td>
                      </tr>
                    ) : (
                      filteredEntries.map((entry) => (
                        <tr key={entry.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-900 font-medium">
                            {entry.entry_date}
                          </td>
                          <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-900">
                            {entry.short_title}
                          </td>
                          <td className="px-6 py-4 text-sm text-slate-600 max-w-xs truncate" title={entry.work_done}>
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
