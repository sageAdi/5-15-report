"use client";

import { useRef } from "react";
import { addDays, format, subDays } from "date-fns";
import { SvgIcon } from "@/components/svg-icon";

interface DayPickerProps {
  /** Selected day as "yyyy-MM-dd". */
  value: string;
  onChange: (day: string) => void;
  disabled?: boolean;
}

function parseDay(value: string) {
  return new Date(value + "T12:00:00");
}

/** Single-day selector with the same look as WeekPicker: ‹ › to step a day, button opens the native date picker. */
export function DayPicker({ value, onChange, disabled }: DayPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const today = format(new Date(), "yyyy-MM-dd");

  function step(days: number) {
    const d = parseDay(value);
    onChange(format(days > 0 ? addDays(d, days) : subDays(d, -days), "yyyy-MM-dd"));
  }

  const arrowClass =
    "rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-600 shadow-sm hover:bg-slate-50 disabled:opacity-50";

  return (
    <div className="flex items-center gap-1.5" data-testid="day-picker">
      {value !== today && (
        <button
          type="button"
          className="mr-1 text-xs font-semibold text-brand-600 hover:text-brand-800 disabled:opacity-50"
          onClick={() => onChange(today)}
          disabled={disabled}
        >
          Today
        </button>
      )}
      <button type="button" className={arrowClass} onClick={() => step(-1)} disabled={disabled} aria-label="Previous day">
        ‹
      </button>

      <label className="relative flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 focus-within:border-brand-600">
        <SvgIcon src="/icons/calendar.svg" className="h-4 w-4 text-slate-500" />
        <span className="whitespace-nowrap">{format(parseDay(value), "EEE, MMM d, yyyy")}</span>
        <input
          ref={inputRef}
          type="date"
          data-testid="entry-date"
          aria-label="Entry date"
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          value={value}
          disabled={disabled}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          onClick={() => {
            try {
              inputRef.current?.showPicker();
            } catch {}
          }}
        />
      </label>

      <button type="button" className={arrowClass} onClick={() => step(1)} disabled={disabled} aria-label="Next day">
        ›
      </button>
    </div>
  );
}
