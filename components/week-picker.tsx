"use client";

import { useEffect, useState } from "react";
import {
  addDays,
  addMonths,
  addWeeks,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from "date-fns";
import { SvgIcon } from "@/components/svg-icon";

interface WeekPickerProps {
  /** Monday of the selected week, as "yyyy-MM-dd". */
  value: string;
  /** Called with the Monday ("yyyy-MM-dd") of the newly chosen week. */
  onChange: (monday: string) => void;
  disabled?: boolean;
}

function parseDay(value: string) {
  return new Date(value + "T12:00:00");
}

function toDayStr(date: Date) {
  return format(date, "yyyy-MM-dd");
}

/** "Dec 28, 2026 – Jan 1, 2027" or "Dec 7 – 11, 2026" style label for a Mon–Fri week. */
export function formatWeekRange(monday: string) {
  const start = parseDay(monday);
  const end = addDays(start, 4);
  if (start.getFullYear() !== end.getFullYear()) {
    return `${format(start, "MMM d, yyyy")} – ${format(end, "MMM d, yyyy")}`;
  }
  if (!isSameMonth(start, end)) {
    return `${format(start, "MMM d")} – ${format(end, "MMM d, yyyy")}`;
  }
  return `${format(start, "MMM d")} – ${format(end, "d, yyyy")}`;
}

/** Mon–Fri week selector: ‹ › to step a week, or open a calendar and click a week row. */
export function WeekPicker({ value, onChange, disabled }: WeekPickerProps) {
  const [open, setOpen] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => startOfMonth(parseDay(value)));

  useEffect(() => {
    setCalendarMonth(startOfMonth(parseDay(value)));
  }, [value]);

  const selected = parseDay(value);
  const firstMonday = startOfWeek(calendarMonth, { weekStartsOn: 1 });
  const weeks = Array.from({ length: 6 }, (_, i) => addWeeks(firstMonday, i));
  const thisMonday = toDayStr(startOfWeek(new Date(), { weekStartsOn: 1 }));

  function choose(monday: Date) {
    setOpen(false);
    const next = toDayStr(monday);
    if (next !== value) onChange(next);
  }

  const arrowClass =
    "rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-600 shadow-sm hover:bg-slate-50 disabled:opacity-50";

  return (
    <div className="flex items-center gap-1.5" data-testid="week-picker">
      {value !== thisMonday && (
        <button
          type="button"
          className="mr-1 text-xs font-semibold text-brand-600 hover:text-brand-800 disabled:opacity-50"
          onClick={() => choose(parseDay(thisMonday))}
          disabled={disabled}
        >
          This week
        </button>
      )}
      <button
        type="button"
        className={arrowClass}
        onClick={() => choose(subWeeks(selected, 1))}
        disabled={disabled}
        aria-label="Previous week"
      >
        ‹
      </button>

      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          disabled={disabled}
          aria-haspopup="dialog"
          aria-expanded={open}
          className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 focus:border-brand-600 focus:outline-none disabled:opacity-50"
        >
          <SvgIcon src="/icons/calendar.svg" className="h-4 w-4 text-slate-500" />
          <span className="whitespace-nowrap">{formatWeekRange(value)}</span>
        </button>

        {open && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
            <div
              role="dialog"
              aria-label="Choose a week"
              className="absolute left-0 md:left-auto md:right-0 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-4 shadow-xl z-20 space-y-3"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <button
                  type="button"
                  className="p-1 hover:bg-slate-100 rounded text-slate-600 transition"
                  onClick={() => setCalendarMonth((m) => subMonths(m, 1))}
                  aria-label="Previous month"
                >
                  &larr;
                </button>
                <span className="text-sm font-bold text-slate-900">
                  {format(calendarMonth, "MMMM yyyy")}
                </span>
                <button
                  type="button"
                  className="p-1 hover:bg-slate-100 rounded text-slate-600 transition"
                  onClick={() => setCalendarMonth((m) => addMonths(m, 1))}
                  aria-label="Next month"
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

                {weeks.map((monday) => {
                  const mondayStr = toDayStr(monday);
                  const isSelected = mondayStr === value;
                  return (
                    <button
                      key={mondayStr}
                      type="button"
                      onClick={() => choose(monday)}
                      aria-label={`Week of ${formatWeekRange(mondayStr)}`}
                      aria-pressed={isSelected}
                      className={`group grid w-full grid-cols-5 rounded-lg py-1.5 text-center text-xs transition duration-150 ${
                        isSelected
                          ? "bg-brand-600 text-white"
                          : "text-slate-700 hover:bg-brand-50 hover:text-brand-700"
                      }`}
                    >
                      {[0, 1, 2, 3, 4].map((dayIdx) => {
                        const day = addDays(monday, dayIdx);
                        return (
                          <span
                            key={dayIdx}
                            className={`font-medium ${
                              isSelected
                                ? "text-white"
                                : isSameMonth(day, calendarMonth)
                                  ? "text-slate-800 group-hover:text-brand-700"
                                  : "text-slate-300"
                            }`}
                          >
                            {format(day, "d")}
                          </span>
                        );
                      })}
                    </button>
                  );
                })}
              </div>

            </div>
          </>
        )}
      </div>

      <button
        type="button"
        className={arrowClass}
        onClick={() => choose(addWeeks(selected, 1))}
        disabled={disabled}
        aria-label="Next week"
      >
        ›
      </button>
    </div>
  );
}
