import { GoogleGenAI } from "@google/genai";
import type { DailyEntry, User } from "@/types";
import { formatEmailSubject } from "./email-subject";

// Section order follows the app's developer-report template.
const SECTIONS = ["Achievements", "Challenges", "Opportunities", "Plans"] as const;
export type ReportSection = (typeof SECTIONS)[number];
export type ReportSections = Record<ReportSection, string[]>;

export interface GeneratedReport {
  body: string;
  confidenceFlag: boolean;
}

export function buildSourceMaterial(entries: DailyEntry[]): string {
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

/**
 * Accept only the structured response shape expected from Gemini. Empty sections
 * may be omitted, but any present section must be a string array.
 */
export function parseGeneratedSections(value: unknown): ReportSections | null {
  if (!value || typeof value !== "object" || !("sections" in value)) return null;

  const sections = value.sections;
  if (!sections || typeof sections !== "object" || Array.isArray(sections)) return null;

  const rawSections = sections as Record<string, unknown>;
  const normalized = {} as ReportSections;
  for (const name of SECTIONS) {
    const items = rawSections[name];
    if (items === undefined) {
      normalized[name] = [];
      continue;
    }
    if (!Array.isArray(items) || items.some((item) => typeof item !== "string")) return null;
    normalized[name] = items.map((item) => item.trim()).filter(Boolean);
  }

  return Object.values(normalized).some((items) => items.length > 0) ? normalized : null;
}

function buildFallbackReport(user: User, weekStart: string, weekEnd: string): GeneratedReport {
  // Return a structured stub so the user sees the expected format and knows what to fill in.
  return {
    body: buildDeveloperTemplate(user, weekStart, weekEnd, {
      Achievements: ["[Add your accomplishment here]"],
      Opportunities: ["[Add a learning or growth moment here]"],
      Challenges: ["[Add any blocker or area needing help here]"],
      Plans: ["[Add your intended focus for next week here]"],
    }),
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

  const systemPrompt = buildReportSystemPrompt();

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

    const parsed: unknown = JSON.parse(raw);
    const sections = parseGeneratedSections(parsed);
    if (!sections) throw new Error("Invalid AI report section structure");
    const lowConfidence =
      typeof parsed === "object" && parsed !== null && "lowConfidence" in parsed && parsed.lowConfidence === true;

    return {
      body: buildDeveloperTemplate(user, weekStart, weekEnd, sections),
      confidenceFlag: lowConfidence || entries.length < 2,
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

export function buildReportSystemPrompt(): string {
  return `You write grounded 5-15 weekly reports for software developers at SYMB Technologies.

The 5-15 is a weekly leadership and reflection tool — not a status update.
It takes 5 minutes to read and 15 minutes to write.

## Quality principles (MUST follow all five)
- Honest: Speak plainly about the employee's real situation and roadblocks.
- Concise: Respect the 5-minute reading rule. Use tight bullet prose, not walls of text.
- Forward-looking: Emphasise momentum and what comes next, not just past events.
- Constructive: Frame Challenges as early requests for help or unblocking — not complaints.
- Specific: Avoid vague updates. Give concrete context (numbers, names, outcomes where available).

## Section guidance

### Achievements
What was successfully accomplished this week.
Examples: completed projects or sprints, client/peer appreciation, certifications earned,
learning milestones reached, process improvements discovered.

### Opportunities
Anything that gave the employee a chance to learn, explore, or grow.
IMPORTANT: Opportunities do NOT have to be strictly work-related — include personal growth,
reading, customer interactions, webinars, or any meaningful learning experience.

### Challenges
Anything blocking progress: technical issues, pending approvals, skill gaps, team dependencies.
Frame each item as proactively asking for help before a small problem becomes a big one.
Do NOT frame challenges as general complaints.

### Plans
The employee's anticipated focus for the upcoming week.
Plans are directional intentions — they can be estimate-based or assumption-based.
They do not need to be perfect commitments, just forward-looking.

## Source analysis and drafting method (follow internally; do not include this analysis in the response)
1. Build an inventory of each discrete, verifiable piece of work in the source material.
   Preserve material implementation, recovery, documentation, configuration, accessibility, and user-experience work.
2. Classify each fact. Treat completed fixes, merge recovery, refactors, and configuration work as Achievements — not Challenges.
   Add a Challenge only when the source explicitly describes an unresolved blocker, dependency, or request for help.
   Add an Opportunity only when the source explicitly describes learning, exploration, or growth.
   Add a Plan only when the source explicitly states future work or an intention.
3. Draft a balanced manager-ready summary. Combine only closely related facts into one coherent outcome;
   do not silently drop significant work, and do not repeat the same work across bullets.
   When six or more distinct work areas are present, represent every material area across four to six achievement bullets.
4. Prioritise explicit importance markers, Jira context, concrete delivered artifacts, and stated user or technical outcomes.
   Never claim generic impact such as improved performance, reliability, or usability unless the source states the change or outcome that supports it.

## Hard rules
- Use ONLY facts from the source material. Do NOT invent accomplishments, blockers, opportunities, plans, metrics, or impact.
- Section order must be: Achievements, Challenges, Opportunities, Plans.
- Omit a section entirely if there is nothing to put in it.
- For Achievements, generate four to six distinct, outcome-focused bullets when the source supports that many;
  use fewer only when there are fewer distinct accomplishments.
- Each array item must be plain prose only — do NOT include letter prefixes like "a." or "b." (formatting is applied later).
- If source material is weak or sparse, produce a sparse draft and set lowConfidence to true.

Return JSON exactly in this shape: { "sections": { "Achievements": string[], "Challenges": string[], "Opportunities": string[], "Plans": string[] }, "lowConfidence": boolean }`;
}

function stripBulletPrefix(item: string): string {
  return item.replace(/^[a-z]\.\s+/i, "").trim();
}

export function buildDeveloperTemplate(
  user: User,
  weekStart: string,
  weekEnd: string,
  sections: Partial<Record<ReportSection, string[]>>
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
