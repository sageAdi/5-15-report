import { addDays, format, previousFriday, previousMonday, startOfWeek, subWeeks } from "date-fns";
import { toZonedTime } from "date-fns-tz";

export interface WeekWindow {
  weekStart: Date;
  weekEnd: Date;
  weekStartStr: string;
  weekEndStr: string;
}

export function formatDateForDisplay(date: Date): string {
  return format(date, "MM/dd/yyyy");
}

export function toDateString(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

function toWeekWindow(monday: Date): WeekWindow {
  const friday = addDays(monday, 4);
  return {
    weekStart: monday,
    weekEnd: friday,
    weekStartStr: toDateString(monday),
    weekEndStr: toDateString(friday),
  };
}

/** Mon–Fri work week that contains the given yyyy-MM-dd date. */
export function getWorkWeekContaining(dateStr: string): WeekWindow {
  const date = new Date(`${dateStr}T12:00:00`);
  const monday = startOfWeek(date, { weekStartsOn: 1 });
  return toWeekWindow(monday);
}

/** Previous Mon–Fri work week in the user's timezone (excludes weekends). */
export function getPreviousWorkWeek(timezone: string, reference = new Date()): WeekWindow {
  const zonedNow = toZonedTime(reference, timezone);
  const thisMonday = previousMonday(zonedNow);
  const priorMonday = subWeeks(thisMonday, 1);
  const priorFriday = previousFriday(addDays(priorMonday, 6));

  return {
    weekStart: priorMonday,
    weekEnd: priorFriday,
    weekStartStr: toDateString(priorMonday),
    weekEndStr: toDateString(priorFriday),
  };
}

/** Current Mon–Fri work week in the user's timezone. */
export function getCurrentWorkWeek(timezone: string, reference = new Date()): WeekWindow {
  const zonedNow = toZonedTime(reference, timezone);
  const monday = startOfWeek(zonedNow, { weekStartsOn: 1 });
  return toWeekWindow(monday);
}

export function isWeekday(date: Date): boolean {
  const day = date.getDay();
  return day >= 1 && day <= 5;
}

export function getTodayInTimezone(timezone: string): string {
  return toDateString(toZonedTime(new Date(), timezone));
}

export function getWeekdayDatesInRange(start: string, end: string): string[] {
  const dates: string[] = [];
  let current = new Date(`${start}T12:00:00`);
  const endDate = new Date(`${end}T12:00:00`);

  while (current <= endDate) {
    if (isWeekday(current)) {
      dates.push(toDateString(current));
    }
    current = addDays(current, 1);
  }

  return dates;
}
