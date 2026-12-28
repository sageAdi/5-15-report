"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import type { DailyEntry } from "@/types";
import { SvgIcon } from "@/components/svg-icon";
import {
  EntryCard,
  EntryColumnLabels,
  EntryRow,
  pillActive,
  pillButton,
  pillIdle,
  type FormMessage,
} from "./entry-ui";

const NEW = "new";

interface DailyTabProps {
  /** Selected day as "yyyy-MM-dd". Chosen by the page's DayPicker. */
  date: string;
  /** Lets the page warn before switching day/tab with unsaved edits. */
  onUnsavedChange: (hasUnsaved: boolean) => void;
}

/**
 * Edits the day's entries in place: picking a date loads its entry into the form.
 * Days with several entries show a switcher; "+ New" starts another entry for the day.
 */
export function DailyTab({ date, onUnsavedChange }: DailyTabProps) {
  const [entries, setEntries] = useState<DailyEntry[]>([]);
  const [selectedId, setSelectedId] = useState<string>(NEW);
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<FormMessage>(null);

  const selected = entries.find((e) => e.id === selectedId) ?? null;
  const dirty = selected
    ? title !== selected.short_title || details !== selected.work_done
    : Boolean(title.trim() || details.trim());
  const canSave = dirty && Boolean(title.trim()) && Boolean(details.trim());

  useEffect(() => {
    onUnsavedChange(dirty);
  }, [dirty, onUnsavedChange]);

  function select(id: string, list: DailyEntry[]) {
    const entry = list.find((e) => e.id === id);
    setSelectedId(entry ? entry.id : NEW);
    setTitle(entry?.short_title ?? "");
    setDetails(entry?.work_done ?? "");
  }

  async function loadDay(day: string, keepId?: string) {
    setLoading(true);
    const response = await fetch(`/api/entries?weekStart=${day}&weekEnd=${day}`);
    const data = await response.json();
    const list = ((data.entries ?? []) as DailyEntry[]).sort((a, b) =>
      a.created_at.localeCompare(b.created_at)
    );
    setEntries(list);
    select(keepId ?? list[0]?.id ?? NEW, list);
    setLoading(false);
  }

  useEffect(() => {
    setMessage(null);
    void loadDay(date);
  }, [date]);

  function switchTo(id: string) {
    if (id === selectedId) return;
    if (dirty && !confirm("Discard unsaved changes to this entry?")) return;
    setMessage(null);
    select(id, entries);
  }

  async function save() {
    if (!canSave) return;
    setBusy(true);
    setMessage(null);
    const body = { entry_date: date, short_title: title.trim(), work_done: details.trim() };
    const response = selected
      ? await fetch(`/api/entries/${selected.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })
      : await fetch("/api/entries", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
    const data = await response.json().catch(() => ({}));
    setBusy(false);
    if (!response.ok) {
      setMessage({ kind: "error", text: data.error ?? "Failed to save entry" });
      return;
    }
    setMessage({ kind: "ok", text: "Saved" });
    await loadDay(date, data.entry?.id);
  }

  async function remove() {
    if (!selected || !confirm("Delete this entry? This cannot be undone.")) return;
    setBusy(true);
    const response = await fetch(`/api/entries/${selected.id}`, { method: "DELETE" });
    setBusy(false);
    if (response.ok) {
      setMessage({ kind: "ok", text: "Deleted" });
      await loadDay(date);
    } else {
      setMessage({ kind: "error", text: "Failed to delete" });
    }
  }

  const showSwitcher = entries.length > 1 || (entries.length > 0 && selectedId === NEW);

  return (
    <form
      data-testid="daily-entry-form"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <EntryCard
        title={selected ? "Edit entry" : "New entry"}
        subtitle={format(new Date(date + "T12:00:00"), "EEEE, MMMM d")}
        actions={
          !loading &&
          entries.length > 0 && (
            <>
              {showSwitcher &&
                entries.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => switchTo(entry.id)}
                    className={`${pillButton} max-w-[12rem] ${entry.id === selectedId ? pillActive : pillIdle}`}
                    title={entry.short_title}
                  >
                    <span className="truncate">{entry.short_title || "Untitled"}</span>
                  </button>
                ))}
              <button
                type="button"
                onClick={() => switchTo(NEW)}
                className={`${pillButton} ${selectedId === NEW ? pillActive : pillIdle}`}
              >
                + New
              </button>
            </>
          )
        }
        message={message}
        footerActions={
          <>
            {selected && (
              <button
                type="button"
                onClick={remove}
                disabled={busy}
                aria-label="Delete entry"
                title="Delete entry"
                className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
              >
                <SvgIcon src="/icons/trash.svg" className="h-5 w-5" />
              </button>
            )}
            <button type="submit" data-testid="save-entry" className="btn-primary" disabled={busy || !canSave}>
              {busy ? "Saving…" : selected ? "Save changes" : "Save entry"}
            </button>
          </>
        }
      >
        <EntryColumnLabels />
        {loading ? (
          <p className="px-5 py-10 text-center text-sm text-slate-500">Loading…</p>
        ) : (
          <EntryRow
            date={date}
            title={title}
            details={details}
            onTitleChange={setTitle}
            onDetailsChange={setDetails}
            dirty={dirty}
            testIds={{ title: "entry-title", details: "entry-work-done" }}
          />
        )}
      </EntryCard>
    </form>
  );
}
