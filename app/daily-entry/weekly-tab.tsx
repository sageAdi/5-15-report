"use client";

import { useEffect, useState } from "react";
import { addDays, format } from "date-fns";
import type { DailyEntry, GitHubCommit } from "@/types";
import { SvgIcon } from "@/components/svg-icon";
import { Button } from "@/components/ui/button";
import { EntryCard, EntryColumnLabels, EntryRow, type FormMessage } from "./entry-ui";

/** One editable line in the weekly table. `id` is set once the row exists in the database. */
interface WeekRow {
  key: string;
  id?: string;
  entry_date: string;
  short_title: string;
  work_done: string;
  dirty: boolean;
}

let rowCounter = 0;
function newRowKey() {
  rowCounter += 1;
  return `new-${rowCounter}`;
}

function blankRow(date: string): WeekRow {
  return { key: newRowKey(), entry_date: date, short_title: "", work_done: "", dirty: false };
}

function isBlank(row: WeekRow) {
  return !row.id && !row.short_title.trim() && !row.work_done.trim();
}

function weekDates(monday: Date) {
  return Array.from({ length: 5 }, (_, i) => format(addDays(monday, i), "yyyy-MM-dd"));
}

/** Existing entries for each Mon–Fri date, plus one blank row for days that have none. */
function buildRows(monday: Date, entries: DailyEntry[]): WeekRow[] {
  return weekDates(monday).flatMap((date) => {
    const dayEntries = entries
      .filter((e) => e.entry_date === date)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map<WeekRow>((e) => ({
        key: e.id,
        id: e.id,
        entry_date: e.entry_date,
        short_title: e.short_title,
        work_done: e.work_done,
        dirty: false,
      }));
    return dayEntries.length > 0 ? dayEntries : [blankRow(date)];
  });
}

interface WeeklyTabProps {
  /** Monday of the week to show, as "yyyy-MM-dd". Chosen by the page's WeekPicker. */
  monday: string;
  /** Lets the page warn before switching week/tab with unsaved edits. */
  onUnsavedChange: (hasUnsaved: boolean) => void;
}

export function WeeklyTab({ monday, onUnsavedChange }: WeeklyTabProps) {
  const selectedMonday = new Date(monday + "T12:00:00");
  const [rows, setRows] = useState<WeekRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<FormMessage>(null);

  const [githubConfigured, setGithubConfigured] = useState<boolean | null>(null);
  const [githubLoading, setGithubLoading] = useState(false);

  const mondayStr = monday;
  const fridayStr = format(addDays(selectedMonday, 4), "yyyy-MM-dd");
  const hasUnsaved = rows.some((r) => r.dirty);

  useEffect(() => {
    onUnsavedChange(hasUnsaved);
  }, [hasUnsaved, onUnsavedChange]);

  async function loadWeek(monday: Date) {
    setLoading(true);
    const start = format(monday, "yyyy-MM-dd");
    const end = format(addDays(monday, 4), "yyyy-MM-dd");
    const response = await fetch(`/api/entries?weekStart=${start}&weekEnd=${end}`);
    const data = await response.json();
    const loaded: DailyEntry[] = data.entries ?? [];
    setRows(buildRows(monday, loaded));
    setLoading(false);
  }

  useEffect(() => {
    setMessage(null);
    void loadWeek(new Date(monday + "T12:00:00"));
  }, [monday]);

  useEffect(() => {
    void fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        setGithubConfigured(Boolean(data.user?.github_username && data.user?.github_pat));
      })
      .catch(() => setGithubConfigured(false));
  }, []);

  function updateRow(key: string, field: "short_title" | "work_done", value: string) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, [field]: value, dirty: true } : r)));
  }

  function addRow(date: string) {
    setRows((prev) => {
      const lastIndex = prev.map((r) => r.entry_date).lastIndexOf(date);
      const next = [...prev];
      next.splice(lastIndex + 1, 0, blankRow(date));
      return next;
    });
  }

  async function saveWeek() {
    setMessage(null);
    const toSave = rows.filter((r) => r.dirty && !isBlank(r));
    const incomplete = toSave.filter((r) => !r.short_title.trim() || !r.work_done.trim());
    if (incomplete.length > 0) {
      setMessage({
        kind: "error",
        text: `Add a title and details for ${incomplete
          .map((r) => format(new Date(r.entry_date + "T00:00:00"), "EEE MMM d"))
          .join(", ")}`,
      });
      return;
    }
    if (toSave.length === 0) {
      setMessage({ kind: "ok", text: "Nothing to save" });
      return;
    }

    setSaving(true);
    const results = await Promise.all(
      toSave.map((r) => {
        const body = {
          entry_date: r.entry_date,
          short_title: r.short_title.trim(),
          work_done: r.work_done.trim(),
        };
        return r.id
          ? fetch(`/api/entries/${r.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            })
          : fetch("/api/entries", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            });
      })
    );
    setSaving(false);

    const failed = results.filter((r) => !r.ok).length;
    if (failed > 0) {
      setMessage({ kind: "error", text: `${failed} of ${toSave.length} rows failed to save` });
      return;
    }
    setMessage({ kind: "ok", text: `Saved ${toSave.length} ${toSave.length === 1 ? "entry" : "entries"}` });
    await loadWeek(selectedMonday);
  }

  /** Pulls the week's commits, writes one AI summary per day into the table. Nothing is saved until "Save week". */
  async function fillFromGitHub() {
    setMessage(null);
    setGithubLoading(true);

    try {
      const response = await fetch(`/api/github-commits?weekStart=${mondayStr}&weekEnd=${fridayStr}`);
      const data = await response.json();
      if (!response.ok) {
        setMessage({ kind: "error", text: data.error ?? "Failed to fetch commits" });
        return;
      }

      const commits: GitHubCommit[] = data.commits ?? [];
      const byDate = new Map<string, GitHubCommit[]>();
      for (const c of commits) {
        if (c.date < mondayStr || c.date > fridayStr) continue;
        byDate.set(c.date, [...(byDate.get(c.date) ?? []), c]);
      }
      if (byDate.size === 0) {
        setMessage({ kind: "ok", text: "No commits this week" });
        return;
      }

      const summaries = await Promise.all(
        [...byDate.entries()].map(async ([date, dayCommits]) => {
          const commitList = dayCommits.map((c) => `- ${c.message.trim()}`).join("\n");
          // If AI is unavailable, fall back to the raw commit messages so the row is still filled.
          const raw = {
            date,
            short_title: dayCommits[0].message.split("\n")[0].trim().slice(0, 100),
            work_done: commitList,
          };
          try {
            const res = await fetch("/api/github-commits/enhance", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                commit_message: commitList,
                repo: [...new Set(dayCommits.map((c) => c.repo))].join(", "),
                date,
              }),
            });
            const body = (await res.json().catch(() => ({}))) as {
              short_title?: string;
              work_done?: string;
              fallback?: boolean;
              error?: string;
            };
            if (!res.ok || !body.short_title || !body.work_done) {
              return { ...raw, aiError: body.error ?? `HTTP ${res.status}` };
            }
            return {
              date,
              short_title: body.short_title,
              work_done: body.work_done,
              aiError: body.fallback ? body.error ?? "AI enhancement failed" : undefined,
            };
          } catch (err) {
            return { ...raw, aiError: err instanceof Error ? err.message : "Request failed" };
          }
        })
      );

      const filled = summaries;
      const aiErrors = [...new Set(summaries.map((s) => s.aiError).filter(Boolean))];
      setRows((prev) => {
        let next = [...prev];
        for (const s of filled) {
          const blankIndex = next.findIndex((r) => r.entry_date === s.date && isBlank(r));
          const row: WeekRow = {
            ...(blankIndex >= 0 ? next[blankIndex] : blankRow(s.date)),
            short_title: s.short_title,
            work_done: s.work_done,
            dirty: true,
          };
          if (blankIndex >= 0) {
            next[blankIndex] = row;
          } else {
            const lastIndex = next.map((r) => r.entry_date).lastIndexOf(s.date);
            next = [...next.slice(0, lastIndex + 1), row, ...next.slice(lastIndex + 1)];
          }
        }
        return next;
      });

      const rawCount = summaries.filter((s) => s.aiError).length;
      setMessage({
        kind: rawCount > 0 ? "error" : "ok",
        text:
          `Filled ${filled.length} ${filled.length === 1 ? "day" : "days"}, review and save.` +
          (rawCount > 0 ? ` Used raw commits for ${rawCount} (AI: ${aiErrors.join("; ")}).` : ""),
      });
    } finally {
      setGithubLoading(false);
    }
  }

  const filledDays = new Set(rows.filter((r) => r.short_title.trim() || r.work_done.trim()).map((r) => r.entry_date)).size;
  const unsavedCount = rows.filter((r) => r.dirty && !isBlank(r)).length;

  return (
    <EntryCard
      title="Week entries"
      subtitle={
        loading ? "Loading…" : `${filledDays} of 5 days filled${unsavedCount > 0 ? ` · ${unsavedCount} unsaved` : ""}`
      }
      actions={
        <>
          {githubConfigured === true && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="fill-from-github"
              onClick={fillFromGitHub}
              disabled={githubLoading || loading}
            >
              <SvgIcon src="/icons/github.svg" className="h-3.5 w-3.5" />
              {githubLoading ? "Filling…" : "Fill from GitHub"}
            </Button>
          )}
          {githubConfigured === false && (
            <Button asChild variant="outline" size="sm">
              <a
                href="/settings"
                title="Add your GitHub username and token in Settings to fill the week from your commits"
              >
                <SvgIcon src="/icons/github.svg" className="h-3.5 w-3.5" />
                Connect GitHub
              </a>
            </Button>
          )}
        </>
      }
      message={message}
      footerActions={
        <Button
          type="button"
          data-testid="save-week"
          onClick={saveWeek}
          disabled={saving || loading || !hasUnsaved}
        >
          {saving ? "Saving…" : "Save week"}
        </Button>
      }
    >
      <EntryColumnLabels />
      {loading ? (
        <p className="px-5 py-10 text-center text-sm text-muted-foreground">Loading…</p>
      ) : (
        <div className="divide-y" data-testid="weekly-entry-table">
          {rows.map((row, index) => {
            const firstOfDay = index === 0 || rows[index - 1].entry_date !== row.entry_date;
            const lastOfDay = index === rows.length - 1 || rows[index + 1].entry_date !== row.entry_date;
            return (
              <EntryRow
                key={row.key}
                date={row.entry_date}
                showDate={firstOfDay}
                title={row.short_title}
                details={row.work_done}
                onTitleChange={(v) => updateRow(row.key, "short_title", v)}
                onDetailsChange={(v) => updateRow(row.key, "work_done", v)}
                dirty={row.dirty}
                dateExtra={
                  lastOfDay && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Add row for this day"
                      title="Add row for this day"
                      className="h-7 w-7 text-primary hover:bg-brand-50 hover:text-brand-800"
                      onClick={() => addRow(row.entry_date)}
                    >
                      <SvgIcon src="/icons/plus.svg" className="h-4 w-4" />
                    </Button>
                  )
                }
              />
            );
          })}
        </div>
      )}
    </EntryCard>
  );
}
