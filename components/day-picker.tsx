"use client";

import { useRef } from "react";
import { addDays, format, subDays } from "date-fns";
import { SvgIcon } from "@/components/svg-icon";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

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

  return (
    <div className="flex items-center gap-1.5" data-testid="day-picker">
      {value !== today && (
        <Button variant="link" size="sm" className="px-1" onClick={() => onChange(today)} disabled={disabled}>
          Today
        </Button>
      )}
      <Button
        variant="outline"
        size="icon"
        className="h-8 w-8"
        onClick={() => step(-1)}
        disabled={disabled}
        aria-label="Previous day"
        title="Previous day"
      >
        <SvgIcon src="/icons/chevron-left.svg" className="h-4 w-4" />
      </Button>

      <label
        className={cn(
          buttonVariants({ variant: "outline", size: "sm" }),
          "relative cursor-pointer font-semibold focus-within:ring-1 focus-within:ring-ring"
        )}
      >
        <SvgIcon src="/icons/calendar.svg" className="h-4 w-4 text-muted-foreground" />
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

      <Button
        variant="outline"
        size="icon"
        className="h-8 w-8"
        onClick={() => step(1)}
        disabled={disabled}
        aria-label="Next day"
        title="Next day"
      >
        <SvgIcon src="/icons/chevron-right.svg" className="h-4 w-4" />
      </Button>
    </div>
  );
}
