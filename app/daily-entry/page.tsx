"use client";

import { useEffect, useState } from "react";
import type { DailyEntry, DailyEntryInput } from "@/types";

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

  async function loadEntries() {
    setLoading(true);
    const response = await fetch("/api/entries");
    const data = await response.json();
    setEntries(data.entries ?? []);
    setLoading(false);
  }

  useEffect(() => {
    loadEntries();
  }, []);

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
    await loadEntries();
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
    if (response.ok) await loadEntries();
  }

  return (
    <div className="space-y-6">
      <section className="card">
        <h1 className="text-2xl font-semibold">Daily Entry</h1>
        <p className="mt-1 text-sm text-slate-600">
          Add task notes for the day. Finalize when ready for weekly report generation.
        </p>
      </section>

      <form onSubmit={handleSubmit} className="card space-y-4" data-testid="daily-entry-form">
        <h2 className="text-lg font-medium">{editingId ? "Edit entry" : "New entry"}</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="label" htmlFor="entry_date">Date</label>
            <input
              id="entry_date"
              data-testid="entry-date"
              type="date"
              className="input"
              value={form.entry_date}
              onChange={(e) => setForm({ ...form, entry_date: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="status">Status</label>
            <select
              id="status"
              data-testid="entry-status"
              className="input"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as DailyEntryInput["status"] })}
            >
              <option value="draft">Draft</option>
              <option value="finalized">Finalized</option>
            </select>
          </div>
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
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="label" htmlFor="jira_title">Jira title</label>
            <input
              id="jira_title"
              className="input"
              value={form.jira_title}
              onChange={(e) => setForm({ ...form, jira_title: e.target.value })}
            />
          </div>
          <div>
            <label className="label" htmlFor="importance">Importance</label>
            <input
              id="importance"
              className="input"
              value={form.importance ?? ""}
              onChange={(e) => setForm({ ...form, importance: e.target.value })}
            />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="jira_description">Jira description</label>
          <textarea
            id="jira_description"
            className="input min-h-20"
            value={form.jira_description}
            onChange={(e) => setForm({ ...form, jira_description: e.target.value })}
          />
        </div>
        <div>
          <label className="label" htmlFor="section_override">Section override (optional)</label>
          <select
            id="section_override"
            className="input"
            value={form.section_override ?? ""}
            onChange={(e) => setForm({ ...form, section_override: e.target.value })}
          >
            <option value="">Auto classify</option>
            <option value="Achievements">Achievements</option>
            <option value="Challenges">Challenges</option>
            <option value="Opportunities">Opportunities</option>
            <option value="Plans">Plans</option>
          </select>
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
        <h2 className="text-lg font-medium">Recent entries</h2>
        {loading ? (
          <p className="mt-4 text-sm text-slate-500">Loading...</p>
        ) : entries.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">No entries yet.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {entries.map((entry) => (
              <li key={entry.id} className="rounded-lg border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-medium">{entry.short_title}</p>
                    <p className="text-sm text-slate-500">
                      {entry.entry_date} · {entry.status}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" className="btn-secondary" onClick={() => startEdit(entry)}>
                      Edit
                    </button>
                    {entry.status === "draft" && (
                      <button
                        type="button"
                        data-testid={`finalize-${entry.id}`}
                        className="btn-primary"
                        onClick={() => finalizeEntry(entry.id)}
                      >
                        Finalize
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-2 text-sm text-slate-700 whitespace-pre-wrap">{entry.work_done}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
