import { expect, test } from "playwright/test";
import {
  buildDeveloperTemplate,
  buildReportSystemPrompt,
  parseGeneratedSections,
} from "../lib/ai-report";
import type { User } from "../types";

const user: User = {
  id: "user-1",
  auth_provider_id: "auth-1",
  full_name: "Aditya Maurya",
  work_email: "aditya@example.com",
  role: "developer",
  timezone: "Asia/Kolkata",
  manager_name: "Pradeep Kumar",
  manager_email: "pradeep@example.com",
  cc_list: [],
  github_username: null,
  github_pat: null,
  created_at: "2026-07-01T00:00:00Z",
  updated_at: "2026-07-01T00:00:00Z",
};

test("keeps a balanced, distinct source-backed achievement summary", () => {
  const sections = parseGeneratedSections({
    sections: {
      Achievements: [
        "Implemented asynchronous segmented audio processing with a Dockerized worker, database tracking, and speech detection.",
        "Delivered persistent conversation timer tracking across backend and frontend lifecycle handling.",
        "Restored audio-processing components removed during a non-production merge and documented the timer architecture.",
        "Improved frontend layout and user experience with reusable buttons, lighter loading states, accessibility updates, and error handling.",
        "Configured deterministic Lambda names and an explicit architecture for deployment compatibility.",
      ],
      Challenges: [],
      Opportunities: [],
      Plans: [],
    },
  });

  expect(sections?.Achievements).toHaveLength(5);
  expect(new Set(sections?.Achievements).size).toBe(5);
  expect(sections?.Achievements.join(" ")).toContain("audio");
  expect(sections?.Achievements.join(" ")).toContain("timer");
  expect(sections?.Achievements.join(" ")).toContain("Lambda");
});

test("renders the specified section order and omits unsupported empty sections", () => {
  const body = buildDeveloperTemplate(user, "2026-07-27", "2026-07-31", {
    Achievements: ["Implemented grounded report generation."],
    Challenges: ["Waiting for an explicit API approval."],
    Opportunities: [],
    Plans: ["Review the generated draft with the manager."],
  });

  expect(body).toContain("1. Achievements:");
  expect(body).toContain("2. Challenges:");
  expect(body).toContain("3. Plans:");
  expect(body).not.toContain("Opportunities:");
});

test("rejects malformed model sections so generation can use its safe fallback", () => {
  expect(parseGeneratedSections({ sections: { Achievements: "not an array" } })).toBeNull();
  expect(parseGeneratedSections({ sections: {} })).toBeNull();
  expect(parseGeneratedSections({ sections: { Achievements: ["Valid"], Plans: [42] } })).toBeNull();
});

test("communicates balanced and grounded generation constraints to the model", () => {
  const prompt = buildReportSystemPrompt();
  expect(prompt).toContain("four to six distinct, outcome-focused bullets");
  expect(prompt).toContain("do not silently drop significant work");
  expect(prompt).toContain("Achievements, Challenges, Opportunities, Plans");
  expect(prompt).toContain("Do NOT invent accomplishments, blockers, opportunities, plans, metrics, or impact");
});
