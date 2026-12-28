"use client";

import { useEffect, useMemo, useState } from "react";
import { SvgIcon } from "@/components/svg-icon";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  getAllowedJobsForProject,
  minutesToHhMm,
  type ConstantRowTemplate,
  type WeekdayKey,
} from "@/lib/zoho-timesheet";

const EDITABLE_DAYS: Array<{ key: WeekdayKey; label: string }> = [
  { key: "mon", label: "Mon" },
  { key: "tue", label: "Tue" },
  { key: "wed", label: "Wed" },
  { key: "thu", label: "Thu" },
  { key: "fri", label: "Fri" },
];

interface ConstantRowsEditorProps {
  /** Called after a save or reset so the parent can prompt for regeneration. */
  onSaved: (message: string) => void;
}

function blankRow(): ConstantRowTemplate {
  return { job_name: "Stand-up", work_item: "", minutes_by_weekday: {} };
}

export function ZohoConstantRowsEditor({ onSaved }: ConstantRowsEditorProps) {
  const [rows, setRows] = useState<ConstantRowTemplate[]>([]);
  const [isDefault, setIsDefault] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const jobOptions = useMemo(() => getAllowedJobsForProject(), []);

  useEffect(() => {
    fetch("/api/zoho-timesheet/constant-rows")
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Could not load constant rows");
        setRows(result.rows);
        setIsDefault(result.isDefault);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  function updateRow(index: number, patch: Partial<ConstantRowTemplate>) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
    setDirty(true);
  }

  function updateMinutes(index: number, day: WeekdayKey, value: string) {
    const minutes = Math.max(0, Math.round(Number(value) || 0));
    setRows((current) =>
      current.map((row, i) =>
        i === index
          ? { ...row, minutes_by_weekday: { ...row.minutes_by_weekday, [day]: minutes } }
          : row
      )
    );
    setDirty(true);
  }

  function removeRow(index: number) {
    setRows((current) => current.filter((_, i) => i !== index));
    setDirty(true);
  }

  function addRow() {
    setRows((current) => [...current, blankRow()]);
    setDirty(true);
  }

  async function save(nextRows: ConstantRowTemplate[] | null) {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/zoho-timesheet/constant-rows", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: nextRows }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? "Could not save constant rows");
        return;
      }
      setRows(result.rows);
      setIsDefault(result.isDefault);
      setDirty(false);
      onSaved(
        nextRows === null
          ? "Constant rows reset to defaults. Regenerate the Zoho draft to apply them."
          : "Constant rows saved. Regenerate the Zoho draft to apply them."
      );
    } catch {
      setError("Could not save constant rows");
    } finally {
      setSaving(false);
    }
  }

  const hasBlankWorkItem = rows.some((row) => !row.work_item.trim());

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="rounded-lg border bg-card"
      data-testid="zoho-constant-rows"
    >
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left">
        <div>
          <h3 className="text-sm font-bold text-foreground">Constant rows</h3>
          <p className="text-xs text-muted-foreground">
            Rows added with the same hours every week, such as Stand-ups. Work rows fill the rest of each 8h day.
            {isDefault ? " Using defaults." : ""}
          </p>
        </div>
        <span className="text-xs font-semibold text-primary">{open ? "Close" : "Edit"}</span>
      </CollapsibleTrigger>

      <CollapsibleContent className="space-y-4 border-t px-5 py-4">
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Job</TableHead>
                  <TableHead>Work item</TableHead>
                  {EDITABLE_DAYS.map((day) => (
                    <TableHead key={day.key} className="whitespace-nowrap">
                      {day.label} (min)
                    </TableHead>
                  ))}
                  <TableHead>Week</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row, index) => {
                  const weekMinutes = Object.values(row.minutes_by_weekday).reduce(
                    (sum, minutes) => sum + (minutes ?? 0),
                    0
                  );
                  const jobChoices = jobOptions.includes(row.job_name)
                    ? jobOptions
                    : [row.job_name, ...jobOptions];
                  return (
                    <TableRow key={index} className="hover:bg-transparent">
                      <TableCell>
                        <Select value={row.job_name} onValueChange={(value) => updateRow(index, { job_name: value })}>
                          <SelectTrigger aria-label="Job" className="w-44">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {jobChoices.map((job) => (
                              <SelectItem key={job} value={job}>
                                {job}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Input
                          aria-label="Work item"
                          className="w-56"
                          value={row.work_item}
                          placeholder="e.g. Meeting"
                          onChange={(event) => updateRow(index, { work_item: event.target.value })}
                        />
                      </TableCell>
                      {EDITABLE_DAYS.map((day) => (
                        <TableCell key={day.key}>
                          <Input
                            aria-label={`${day.label} minutes`}
                            type="number"
                            min={0}
                            max={480}
                            step={5}
                            className="w-20 font-mono tabular-nums"
                            value={row.minutes_by_weekday[day.key] ?? 0}
                            onChange={(event) => updateMinutes(index, day.key, event.target.value)}
                          />
                        </TableCell>
                      ))}
                      <TableCell className="font-mono tabular-nums text-muted-foreground">
                        {minutesToHhMm(weekMinutes)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label="Remove row"
                          title="Remove row"
                          className="text-muted-foreground hover:bg-red-50 hover:text-red-600"
                          onClick={() => removeRow(index)}
                        >
                          <SvgIcon src="/icons/trash.svg" className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {rows.length === 0 && (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={EDITABLE_DAYS.length + 4} className="py-4 text-center italic text-muted-foreground">
                      No constant rows. Work rows will fill the full 8h day.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>

            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" size="icon" aria-label="Add row" title="Add row" onClick={addRow}>
                <SvgIcon src="/icons/plus.svg" className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                size="sm"
                data-testid="save-zoho-constant-rows"
                onClick={() => save(rows)}
                disabled={saving || !dirty || hasBlankWorkItem}
              >
                {saving ? "Saving..." : "Save constant rows"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => save(null)}
                disabled={saving || (isDefault && !dirty)}
              >
                Reset to defaults
              </Button>
              {hasBlankWorkItem && <span className="text-xs text-amber-700">Every row needs a work item.</span>}
            </div>

            {error && <p className="text-sm font-medium text-destructive">{error}</p>}
          </>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}
