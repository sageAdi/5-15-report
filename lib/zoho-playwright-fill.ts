import { spawn } from "node:child_process";
import { mkdir, readdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ZohoTimesheetDraft } from "@/lib/zoho-timesheet";

export const ZOHO_FILL_LOCAL_ONLY_MESSAGE =
  "Playwright Zoho fill only works when running this app locally (not on Vercel/cloud). Use Copy JSON + bookmarklet as a fallback.";

export const ZOHO_FILL_STARTED_MESSAGE =
  "Chromium opened. Log into Zoho if needed; fill runs when Weekly Log is visible. Review and Save manually.";

/** True when the app can spawn a local Chromium fill process. */
export function isLocalZohoFillAllowed(
  env: NodeJS.ProcessEnv = process.env
): boolean {
  if (env.VERCEL) return false;
  if (env.AWS_LAMBDA_FUNCTION_NAME) return false;
  if (env.ZOHO_FILL_FORCE_LOCAL === "1") return true;
  // next start / next dev on a developer machine
  return !env.VERCEL_ENV;
}

export function isZohoTimesheetDraft(value: unknown): value is ZohoTimesheetDraft {
  if (!value || typeof value !== "object") return false;
  const draft = value as Partial<ZohoTimesheetDraft>;
  if (!Array.isArray(draft.entries) || draft.entries.length === 0) return false;
  if (!draft.week || typeof draft.week !== "object") return false;
  if (typeof draft.week.start_date !== "string" || typeof draft.week.end_date !== "string") {
    return false;
  }
  return draft.entries.every((entry) => {
    if (!entry || typeof entry !== "object") return false;
    return (
      typeof entry.project_name === "string" &&
      typeof entry.job_name === "string" &&
      typeof entry.work_item === "string" &&
      entry.time_entries != null &&
      typeof entry.time_entries === "object"
    );
  });
}

export function parseZohoFillRequestBody(body: unknown): {
  draft: ZohoTimesheetDraft;
} | { error: string } {
  if (!body || typeof body !== "object") {
    return { error: "Request body must be JSON with a draft" };
  }
  const draft = (body as { draft?: unknown }).draft;
  if (!isZohoTimesheetDraft(draft)) {
    return { error: "Invalid Zoho timesheet draft (need week + entries[])" };
  }
  return { draft };
}

export async function writeZohoDraftTempFile(
  draft: ZohoTimesheetDraft,
  userId: string,
  rootDir = process.cwd()
): Promise<string> {
  const dir = path.join(rootDir, ".local", "zoho-drafts");
  await mkdir(dir, { recursive: true });
  // Remove drafts older than a day; the fill script unlinks its own file after load.
  try {
    const existing = await readdir(dir);
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    await Promise.all(
      existing
        .filter((name) => name.startsWith("draft-") && name.endsWith(".json"))
        .map(async (name) => {
          const match = /draft-.*?-(\d+)\.json$/.exec(name);
          const stamp = match ? Number(match[1]) : 0;
          if (stamp && stamp < cutoff) {
            await unlink(path.join(dir, name)).catch(() => undefined);
          }
        })
    );
  } catch {
    // ignore cleanup failures
  }
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64) || "user";
  const filePath = path.join(dir, `draft-${safeId}-${Date.now()}.json`);
  await writeFile(filePath, JSON.stringify(draft, null, 2), "utf8");
  return filePath;
}

/** Spawn the fill script detached so the HTTP request can return immediately. */
export function spawnZohoFillScript(
  draftPath: string,
  options: { rootDir?: string; nodeBin?: string } = {}
): Promise<{ pid: number | undefined }> {
  const rootDir = options.rootDir ?? process.cwd();
  const scriptPath = path.join(rootDir, "scripts", "zoho-fill.mjs");
  return new Promise((resolve, reject) => {
    let settled = false;
    const child = spawn(options.nodeBin ?? process.execPath, [scriptPath, "--draft", draftPath], {
      cwd: rootDir,
      detached: true,
      stdio: "ignore",
      env: { ...process.env },
    });
    child.once("error", (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    });
    // Detached children can fail synchronously (e.g. missing node/script); settle next tick if not.
    setImmediate(() => {
      if (settled) return;
      settled = true;
      child.unref();
      resolve({ pid: child.pid });
    });
  });
}
