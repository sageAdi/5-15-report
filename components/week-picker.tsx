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
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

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

  return (
    <div className="flex items-center gap-1.5" data-testid="week-picker">
      {value !== thisMonday && (
        <Button
          variant="link"
          size="sm"
          className="px-1"
          onClick={() => choose(parseDay(thisMonday))}
          disabled={disabled}
        >
          This week
        </Button>
      )}
      <Button
        variant="outline"
        size="icon"
        className="h-8 w-8"
        onClick={() => choose(subWeeks(selected, 1))}
        disabled={disabled}
        aria-label="Previous week"
        title="Previous week"
      >
        <SvgIcon src="/icons/chevron-left.svg" className="h-4 w-4" />
      </Button>

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="font-semibold" disabled={disabled}>
            <SvgIcon src="/icons/calendar.svg" className="h-4 w-4 text-muted-foreground" />
            <span className="whitespace-nowrap">{formatWeekRange(value)}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-64 space-y-3 p-4" aria-label="Choose a week">
          <div className="flex items-center justify-between border-b pb-2">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setCalendarMonth((m) => subMonths(m, 1))}
              aria-label="Previous month"
              title="Previous month"
            >
              <SvgIcon src="/icons/chevron-left.svg" className="h-4 w-4" />
            </Button>
            <span className="text-sm font-bold text-foreground">{format(calendarMonth, "MMMM yyyy")}</span>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setCalendarMonth((m) => addMonths(m, 1))}
              aria-label="Next month"
              title="Next month"
            >
              <SvgIcon src="/icons/chevron-right.svg" className="h-4 w-4" />
            </Button>
          </div>

          <div className="space-y-1">
            <div className="mb-1 grid grid-cols-5 text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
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
                  className={cn(
                    "group grid w-full grid-cols-5 rounded-md py-1.5 text-center text-xs transition",
                    isSelected ? "bg-primary text-primary-foreground" : "hover:bg-accent"
                  )}
                >
                  {[0, 1, 2, 3, 4].map((dayIdx) => {
                    const day = addDays(monday, dayIdx);
                    return (
                      <span
                        key={dayIdx}
                        className={cn(
                          "font-medium",
                          !isSelected && (isSameMonth(day, calendarMonth) ? "text-foreground" : "text-slate-300")
                        )}
                      >
                        {format(day, "d")}
                      </span>
                    );
                  })}
                </button>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>

      <Button
        variant="outline"
        size="icon"
        className="h-8 w-8"
        onClick={() => choose(addWeeks(selected, 1))}
        disabled={disabled}
        aria-label="Next week"
        title="Next week"
      >
        <SvgIcon src="/icons/chevron-right.svg" className="h-4 w-4" />
      </Button>
    </div>
  );
}
