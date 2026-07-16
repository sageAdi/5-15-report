import { formatDateForDisplay } from "./dates";

/** Shared email subject: `5-15 <Name> <MM/DD/YYYY> - <MM/DD/YYYY>` */
export function formatEmailSubject(fullName: string, weekStart: string, weekEnd: string): string {
  const start = formatDateForDisplay(new Date(`${weekStart}T12:00:00`));
  const end = formatDateForDisplay(new Date(`${weekEnd}T12:00:00`));
  return `5-15 ${fullName} ${start} - ${end}`;
}
