/**
 * Shared building blocks for the Daily Entry and Weekly Entry tabs, so both tabs look the same:
 * an EntryCard holding one or more EntryRows (date badge | title | what was done).
 */
import { format, isToday } from "date-fns";

export type FormMessage = { kind: "ok" | "error"; text: string } | null;

const gridCols = "md:grid md:grid-cols-[6rem_minmax(0,18rem)_minmax(0,1fr)] md:gap-4";

export function EntryCard({
  title,
  subtitle,
  actions,
  message,
  footerActions,
  children,
}: {
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  message?: FormMessage;
  footerActions: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          {subtitle && <div className="mt-0.5 text-xs text-slate-500">{subtitle}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>

      <div>{children}</div>

      <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3">
        {message && (
          <p
            role="status"
            className={`mr-auto text-sm ${message.kind === "error" ? "text-red-600" : "text-emerald-700"}`}
          >
            {message.text}
          </p>
        )}
        {footerActions}
      </footer>
    </section>
  );
}

/** Column labels above the rows; hidden on small screens where rows stack. */
export function EntryColumnLabels() {
  return (
    <div
      className={`hidden ${gridCols} border-b border-slate-100 px-5 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400`}
    >
      <span>Date</span>
      <span>Short title</span>
      <span>What was done</span>
    </div>
  );
}

export function DateBadge({ date }: { date: string }) {
  const day = new Date(date + "T12:00:00");
  const today = isToday(day);
  return (
    <div
      className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl border ${
        today ? "border-brand-200 bg-brand-50 text-brand-700" : "border-slate-200 bg-slate-50 text-slate-700"
      }`}
      title={format(day, "EEEE, MMM d, yyyy")}
    >
      <span className="text-[10px] font-semibold uppercase tracking-wider">{format(day, "EEE")}</span>
      <span className="text-lg font-bold leading-none">{format(day, "d")}</span>
    </div>
  );
}

/** One entry: date badge (optional, for grouped rows) | short title | what was done. */
export function EntryRow({
  date,
  showDate = true,
  dateExtra,
  title,
  details,
  onTitleChange,
  onDetailsChange,
  dirty,
  testIds,
  autoFocus,
}: {
  date: string;
  showDate?: boolean;
  dateExtra?: React.ReactNode;
  title: string;
  details: string;
  onTitleChange: (value: string) => void;
  onDetailsChange: (value: string) => void;
  dirty?: boolean;
  testIds?: { title?: string; details?: string };
  autoFocus?: boolean;
}) {
  return (
    <div
      className={`relative px-5 py-4 ${gridCols} ${dirty ? "bg-amber-50/50" : ""}`}
      data-dirty={dirty ? "true" : undefined}
    >
      {dirty && <span aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-amber-400" />}
      <div
        className={`mb-3 flex items-center gap-3 md:mb-0 md:flex-col md:items-start ${
          !showDate && !dateExtra ? "hidden md:flex" : ""
        }`}
      >
        {showDate && <DateBadge date={date} />}
        {dateExtra}
      </div>
      <input
        aria-label={`Short title for ${date}`}
        data-testid={testIds?.title}
        className="input mb-3 self-start md:mb-0"
        placeholder="Short title"
        value={title}
        onChange={(e) => onTitleChange(e.target.value)}
        autoFocus={autoFocus}
      />
      <textarea
        aria-label={`What was done on ${date}`}
        data-testid={testIds?.details}
        className="input min-h-20 resize-y"
        placeholder="What was done"
        value={details}
        onChange={(e) => onDetailsChange(e.target.value)}
      />
    </div>
  );
}

export const pillButton =
  "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50";
export const pillIdle = "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900";
export const pillActive = "border-brand-600 bg-brand-50 text-brand-700";
