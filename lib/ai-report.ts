import { GoogleGenAI } from "@google/genai";
import type { DailyEntry, User } from "@/types";
import { formatEmailSubject } from "./email-subject";

const SECTIONS = ["Achievements", "Challenges", "Opportunities", "Plans"] as const;

export interface GeneratedReport {
  body: string;
  confidenceFlag: boolean;
}

function buildSourceMaterial(entries: DailyEntry[]): string {
  return entries
    .map((entry, index) => {
      const section = entry.section_override ? `Section hint: ${entry.section_override}` : "";
      const importance = entry.importance ? `Importance: ${entry.importance}` : "";
      return [
        `Entry ${index + 1} (${entry.entry_date})`,
        `Title: ${entry.short_title}`,
        `Work done: ${entry.work_done}`,
        entry.jira_title ? `Jira: ${entry.jira_title}` : "",
        entry.jira_description ? `Jira details: ${entry.jira_description}` : "",
        section,
        importance,
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n\n");
}

function buildFallbackReport(user: User, weekStart: string, weekEnd: string): GeneratedReport {
  const managerFirst = user.manager_name?.split(" ")[0] ?? "Manager";

  const body = `Hi ${managerFirst},
Please find below my 5-15 report for the week

Thanks,
${user.full_name}`;

  return {
    body,
    confidenceFlag: true,
  };
}

export async function generateWeeklyReport(
  user: User,
  entries: DailyEntry[],
  weekStart: string,
  weekEnd: string
): Promise<GeneratedReport> {
  if (entries.length === 0) {
    return buildFallbackReport(user, weekStart, weekEnd);
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      body: buildDeveloperTemplate(user, weekStart, weekEnd, {
        Achievements: entries.map((e) => e.short_title),
        Challenges: [],
        Opportunities: [],
        Plans: [],
      }),
      confidenceFlag: true,
    };
  }

  const ai = new GoogleGenAI({ apiKey });
  const sourceMaterial = buildSourceMaterial(entries);
  const managerFirst = user.manager_name?.split(" ")[0] ?? "Manager";

  const systemPrompt = `You write grounded 5-15 weekly reports for software developers.
Rules:
- Use ONLY facts from the source material.
- Do NOT invent accomplishments, blockers, or plans.
- Classify items into: Achievements, Challenges, Opportunities, Plans.
- Omit empty sections entirely.
- Each array item must be plain prose only — do NOT include letter prefixes like "a." or "b." (formatting is applied later).
- Keep language concise and manager-ready.
- If source material is weak or sparse, produce a sparse draft and note low confidence.
Return JSON: { "sections": { "Achievements": string[], "Challenges": string[], "Opportunities": string[], "Plans": string[] }, "lowConfidence": boolean }`;

  const userPrompt = `Manager first name: ${managerFirst}
Employee name: ${user.full_name}
Week: ${weekStart} to ${weekEnd}

Source material:
${sourceMaterial}`;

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

    const parsed = JSON.parse(raw) as {
      sections: Record<(typeof SECTIONS)[number], string[]>;
      lowConfidence?: boolean;
    };

    return {
      body: buildDeveloperTemplate(user, weekStart, weekEnd, parsed.sections),
      confidenceFlag: Boolean(parsed.lowConfidence) || entries.length < 2,
    };
  } catch {
    // Keep real entry content visible even when Gemini fails.
    return {
      body: buildDeveloperTemplate(user, weekStart, weekEnd, {
        Achievements: entries.map((e) => e.short_title),
        Challenges: [],
        Opportunities: [],
        Plans: [],
      }),
      confidenceFlag: true,
    };
  }
}

function stripBulletPrefix(item: string): string {
  return item.replace(/^[a-z]\.\s+/i, "").trim();
}

export function buildDeveloperTemplate(
  user: User,
  weekStart: string,
  weekEnd: string,
  sections: Partial<Record<(typeof SECTIONS)[number], string[]>>
): string {
  const managerFirst = user.manager_name?.split(" ")[0] ?? "Manager";
  const lines: string[] = [
    `Hi ${managerFirst},`,
    "Please find below my 5-15 report for the week",
    "",
  ];

  let sectionNumber = 1;
  for (const name of SECTIONS) {
    const items = (sections[name] ?? []).map(stripBulletPrefix).filter(Boolean);
    if (items.length === 0) continue;

    lines.push(`${sectionNumber}. ${name}:`);
    items.forEach((item, index) => {
      lines.push(`${String.fromCharCode(97 + index)}. ${item}`);
    });
    lines.push("");
    sectionNumber += 1;
  }

  lines.push("Thanks,");
  lines.push(user.full_name);

  return lines.join("\n");
}

export function buildEmailSubject(user: User, weekStart: string, weekEnd: string): string {
  return formatEmailSubject(user.full_name, weekStart, weekEnd);
}
