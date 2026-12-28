import { GoogleGenAI } from "@google/genai";
import type { DailyEntry } from "@/types";
import {
  assembleTimesheetDraft,
  buildFallbackWorkRows,
  getAllowedJobsForProject,
  getZohoCalendarWeek,
  remainingMinutesByDate,
  type ConstantRowTemplate,
  type WorkRowAllocation,
  type ZohoTimesheetDraft,
} from "@/lib/zoho-timesheet";

interface LlmWorkRow {
  job_name: string;
  work_item: string;
  minutes_by_date: Record<string, number>;
}

function buildSourceMaterial(entries: DailyEntry[]): string {
  return entries
    .map((entry, index) => {
      return [
        `Entry ${index + 1} (id=${entry.id}, date=${entry.entry_date})`,
        `Title: ${entry.short_title}`,
        `Work done: ${entry.work_done}`,
        entry.jira_title ? `Jira: ${entry.jira_title}` : "",
        entry.jira_description ? `Jira details: ${entry.jira_description}` : "",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n\n");
}

function summarizeWorkItem(entries: DailyEntry[]): string {
  const titles = Array.from(
    new Set(entries.map((entry) => entry.short_title.trim()).filter(Boolean))
  );
  if (titles.length === 0) return "Development work";
  if (titles.length === 1) return titles[0];
  if (titles.length <= 3) return titles.join("; ");
  return `${titles.slice(0, 2).join("; ")}; +${titles.length - 2} more`;
}

export async function generateZohoTimesheet(
  entries: DailyEntry[],
  weekStart: string,
  weekEnd: string,
  constantRows: ConstantRowTemplate[]
): Promise<{ draft: ZohoTimesheetDraft; usedLlm: boolean }> {
  const { weekdays } = getZohoCalendarWeek(weekStart, weekEnd);
  const remaining = remainingMinutesByDate(weekdays, constantRows);
  const allowedJobs = getAllowedJobsForProject().filter((job) => job !== "Stand-up");

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || entries.length === 0) {
    const fallback = buildFallbackWorkRows(weekdays, remaining, summarizeWorkItem(entries));
    return { draft: assembleTimesheetDraft(weekStart, weekEnd, fallback, constantRows), usedLlm: false };
  }

  const ai = new GoogleGenAI({ apiKey });
  const remainingText = weekdays
    .map((date) => `${date}: ${remaining[date]} minutes remaining`)
    .join("\n");

  const systemPrompt = `You build Zoho People weekly timesheet WORK rows for a software developer.
Constant rows are already applied elsewhere — do NOT create rows for them:
${constantRows.map((row) => `- ${row.job_name}: ${row.work_item}`).join("\n") || "- (none)"}

Rules:
- Project is always "ABM - AIPD" (do not change project).
- job_name MUST be one of the allowed job names provided.
- Prefer Frontend Development for implementation / UI / migration / coding work.
- Use Core Reviews only for review-focused work. Use Sprint Planning only for planning.
- HARD LIMIT: return at most 2 work rows for the whole week. Prefer exactly 1 row.
- Aggressively consolidate. Different tickets/features/days that are all development work belong in ONE work_item with a broad title (e.g. "Feature development & bug fixes").
- Only use a 2nd row when job_name must differ (e.g. Frontend Development vs Core Reviews). Never split by day or by individual ticket.
- Do NOT invent work that is not in the source material.
- Allocate minutes_by_date ONLY for the weekday dates listed. Values are integers (minutes).
- For each weekday, the SUM of minutes across your rows MUST equal that day's remaining minutes exactly.
- work_item should be concise Zoho-style text (like a task title), not a full paragraph.
- Return JSON only: { "rows": [ { "job_name": string, "work_item": string, "minutes_by_date": { "YYYY-MM-DD": number } } ] }`;

  const userPrompt = `Week (Mon–Fri work days): ${weekStart} to ${weekEnd}

Allowed job names:
${allowedJobs.map((job) => `- ${job}`).join("\n")}

Remaining minutes to allocate per weekday (after constant rows):
${remainingText}

Source daily entries:
${buildSourceMaterial(entries)}`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: userPrompt,
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.2,
        responseMimeType: "application/json",
      },
    });

    const raw = response.text;
    if (!raw) throw new Error("Empty AI response");

    const parsed = JSON.parse(raw) as { rows?: LlmWorkRow[] };
    const rows = Array.isArray(parsed.rows) ? parsed.rows : [];
    const workRows: WorkRowAllocation[] = rows.map((row) => ({
      job_name: String(row.job_name ?? "Frontend Development"),
      work_item: String(row.work_item ?? "Development work"),
      minutes_by_date: Object.fromEntries(
        Object.entries(row.minutes_by_date ?? {}).map(([date, minutes]) => [
          date,
          Number(minutes) || 0,
        ])
      ),
    }));

    return {
      draft: assembleTimesheetDraft(weekStart, weekEnd, workRows, constantRows),
      usedLlm: true,
    };
  } catch {
    const fallback = buildFallbackWorkRows(weekdays, remaining, summarizeWorkItem(entries));
    return { draft: assembleTimesheetDraft(weekStart, weekEnd, fallback, constantRows), usedLlm: false };
  }
}
