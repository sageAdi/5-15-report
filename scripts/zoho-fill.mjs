#!/usr/bin/env node
/**
 * Headed Playwright fill for Zoho People Weekly Log.
 * Never clicks Save — leaves the browser open for manual review.
 *
 * Usage:
 *   node scripts/zoho-fill.mjs --draft .local/zoho-drafts/draft.json
 *   cat draft.json | node scripts/zoho-fill.mjs
 *
 * Env:
 *   ZOHO_PEOPLE_URL — start URL (default https://people.zoho.com)
 *   ZOHO_FILL_PROFILE_DIR — Chromium user data dir (default .local/zoho-browser-profile)
 *   ZOHO_FILL_TIMEOUT_MS — wait for Weekly Log (default 600000 = 10 min)
 */

import { mkdir, readFile, unlink } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function log(...args) {
  console.info("[zoho-fill]", ...args);
}

function parseArgs(argv) {
  const out = { draftPath: null };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--draft" && argv[i + 1]) {
      out.draftPath = argv[++i];
    }
  }
  return out;
}

async function readStdinJson() {
  if (process.stdin.isTTY) return null;
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return null;
  return JSON.parse(raw);
}

async function loadDraft(draftPath) {
  if (draftPath) {
    const abs = path.isAbsolute(draftPath) ? draftPath : path.join(ROOT, draftPath);
    const raw = await readFile(abs, "utf8");
    const draft = JSON.parse(raw);
    // Best-effort cleanup of the temp payload after load.
    if (abs.includes(`${path.sep}.local${path.sep}zoho-drafts${path.sep}`)) {
      await unlink(abs).catch(() => undefined);
    }
    return draft;
  }
  const fromStdin = await readStdinJson();
  if (fromStdin) return fromStdin;
  throw new Error("Provide --draft <path> or pipe JSON on stdin");
}

function assertDraft(draft) {
  if (!draft?.entries || !Array.isArray(draft.entries) || draft.entries.length === 0) {
    throw new Error("Draft missing entries[]");
  }
  if (!draft.week?.start_date || !draft.week?.end_date) {
    throw new Error("Draft missing week.start_date / week.end_date");
  }
}

/** DOM fill logic injected into the Zoho page (Playwright evaluates this). */
async function fillWeeklyLogInPage(draft) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function setNativeValue(el, value) {
    if (!el) return;
    const proto =
      el instanceof HTMLTextAreaElement
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    if (setter) setter.call(el, value);
    else el.value = value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true }));
    el.dispatchEvent(new Event("blur", { bubbles: true }));
  }

  function looksLikeWeeklyGrid(root) {
    const text = (root.body && root.body.innerText) || "";
    return /project name/i.test(text) && /work item/i.test(text) && /add row/i.test(text);
  }

  function isTimeValue(value) {
    return /^\d{1,3}:\d{2}$/.test(String(value || "").trim());
  }

  function findAddRowButton(root) {
    const candidates = [...root.querySelectorAll("button, a, span, div, lyte-button")];
    return (
      candidates.find((el) => {
        const t = (el.textContent || "").trim().toLowerCase();
        return t === "add row" || t === "+ add row" || t === "+add row";
      }) || null
    );
  }

  function rowIsEditable(tr) {
    const text = (tr.textContent || "").toLowerCase();
    if (!text.trim()) return false;
    if (/^\s*total\b/.test(text) || text.includes("grand total")) return false;
    const hasSelectLabel = text.includes("select");
    const hasTime = /00:00|\d:\d{2}/.test(text);
    const hasNative =
      tr.querySelectorAll("input, select, textarea, lyte-input, lyte-dropdown").length > 0;
    return hasNative || (hasSelectLabel && hasTime) || hasTime;
  }

  function findDataRows(root) {
    const tables = [...root.querySelectorAll("table")];
    let best = [];
    for (const table of tables) {
      const headerText = (table.querySelector("thead")?.innerText || table.innerText || "").toLowerCase();
      if (!headerText.includes("project") && !headerText.includes("work item")) continue;

      const rows = [...table.querySelectorAll("tbody tr, tr")].filter(rowIsEditable);
      const filtered = rows.filter((tr) => {
        const t = (tr.textContent || "").toLowerCase();
        return !(t.includes("project name") && t.includes("job name") && !t.includes("00:00"));
      });
      if (filtered.length > best.length) best = filtered;
    }

    if (!best.length) {
      for (const table of tables) {
        const rows = [...table.querySelectorAll("tbody tr, tr")].filter(rowIsEditable);
        if (rows.length > best.length) best = rows;
      }
    }
    return best;
  }

  async function ensureRowCount(root, needed) {
    let rows = findDataRows(root);
    let guard = 0;
    while (rows.length < needed && guard < needed + 5) {
      const addBtn = findAddRowButton(root);
      if (!addBtn) break;
      addBtn.click();
      await sleep(500);
      rows = findDataRows(root);
      guard += 1;
    }
    return findDataRows(root);
  }

  function cellByHeader(row, headerPart) {
    const table = row.closest("table");
    if (!table) return null;
    const headers = [...table.querySelectorAll("th, thead td")].map((th) =>
      (th.textContent || "").trim().toLowerCase()
    );
    const idx = headers.findIndex((h) => h.includes(headerPart));
    if (idx < 0) return null;
    return row.children[idx] || null;
  }

  function isVisible(el) {
    if (!el || !el.getBoundingClientRect) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function queryDeepAll(selector, root) {
    const out = [];
    const visit = (node) => {
      if (!node || !node.querySelectorAll) return;
      out.push(...node.querySelectorAll(selector));
      node.querySelectorAll("*").forEach((el) => {
        if (el.shadowRoot) visit(el.shadowRoot);
      });
    };
    visit(root || document);
    return out;
  }

  function forceClick(el) {
    if (!el) return;
    for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) {
      el.dispatchEvent(
        new MouseEvent(type, { bubbles: true, cancelable: true, view: window, buttons: 1 })
      );
    }
    if (typeof el.click === "function") el.click();
  }

  function collectOptionNodes() {
    const selectors = [
      "lyte-drop-item",
      "[role='option']",
      ".lyteDropdownSelection",
      ".select2-results__option",
      ".zdropdown li",
      ".chosen-results li",
      "[class*='drop'] li",
      "[class*='option']",
      "li",
    ];
    const nodes = [];
    for (const sel of selectors) {
      nodes.push(...queryDeepAll(sel, document));
    }
    return nodes.filter((el) => {
      const t = (el.textContent || "").trim();
      return t.length > 0 && t.length < 160 && isVisible(el);
    });
  }

  function findMatchOption(wanted) {
    const optionNodes = collectOptionNodes();
    return (
      optionNodes.find((el) => el.textContent.trim().toLowerCase() === wanted) ||
      optionNodes.find((el) => el.textContent.trim().toLowerCase().includes(wanted)) ||
      null
    );
  }

  async function typeIntoSearch(label) {
    const candidates = [
      ...queryDeepAll("input:not([type='hidden']):not([type='checkbox']):not([type='radio'])", document),
      ...queryDeepAll("textarea", document),
    ].filter(isVisible);
    const search =
      candidates.find((el) => {
        const ph = (el.placeholder || "").toLowerCase();
        const aria = (el.getAttribute("aria-label") || "").toLowerCase();
        return /search|filter|project|job|type|select/.test(ph + " " + aria);
      }) ||
      candidates.find((el) => el === document.activeElement) ||
      null;
    if (!search) return false;
    const type = (search.type || "text").toLowerCase();
    if (type === "time") return false;
    search.focus();
    setNativeValue(search, label);
    search.dispatchEvent(new Event("input", { bubbles: true }));
    await sleep(350);
    return true;
  }

  async function pickOption(container, label) {
    if (!container || !label) return false;
    const wanted = label.trim().toLowerCase();
    const beforeText = (container.textContent || "").trim();

    const select = container.querySelector("select");
    if (select) {
      const options = [...select.options];
      const match =
        options.find((o) => o.text.trim().toLowerCase() === wanted) ||
        options.find((o) => o.text.trim().toLowerCase().includes(wanted));
      if (match) {
        select.value = match.value;
        select.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      }
    }

    const triggers = [
      container.querySelector(
        "lyte-dropdown, .lyteDropdown, [role='combobox'], [aria-haspopup='listbox'], .zdropdown, .zpl_drpdwn, .chosen-single, button, .dropDown"
      ),
      ...[...container.querySelectorAll("div, span, a")].filter((el) =>
        /select/i.test((el.textContent || "").trim())
      ),
      container.querySelector("input"),
      container,
    ].filter(Boolean);

    for (const trigger of triggers.slice(0, 3)) {
      forceClick(trigger);
      await sleep(250);
      const typed = await typeIntoSearch(label);

      let match = null;
      for (let attempt = 0; attempt < 8 && !match; attempt += 1) {
        match = findMatchOption(wanted);
        if (!match) await sleep(200);
      }

      if (match) {
        forceClick(match);
        await sleep(300);
        const afterText = (container.textContent || "").trim().toLowerCase();
        if (afterText.includes(wanted) || afterText !== beforeText.toLowerCase()) return true;
      }
      if (!typed) {
        const active = document.activeElement;
        if (active && /input|textarea/i.test(active.tagName)) {
          setNativeValue(active, label);
          await sleep(350);
          match = findMatchOption(wanted);
          if (match) {
            forceClick(match);
            await sleep(300);
            return true;
          }
        }
      }
    }

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    return false;
  }

  function workItemInput(row) {
    const cell = cellByHeader(row, "work item") || cellByHeader(row, "workitem");
    const scope = cell || row;
    const inputs = [...scope.querySelectorAll("input, textarea, lyte-input input, lyte-input")];
    const preferred = inputs.find((input) => {
      const type = (input.type || "text").toLowerCase();
      if (type === "time" || type === "hidden") return false;
      const sample = input.value || input.getAttribute("value") || input.placeholder || "";
      return !isTimeValue(sample);
    });
    return preferred || inputs[0] || null;
  }

  function dateHeaderPart(isoDate) {
    const d = new Date(`${isoDate}T12:00:00`);
    const mon = d.toLocaleString("en-US", { month: "short" }).toLowerCase();
    return `${mon} ${d.getDate()}`;
  }

  function durationInputInCell(cell) {
    if (!cell) return null;
    const inputs = [...cell.querySelectorAll("input, textarea, lyte-input input")];
    const scored = inputs
      .map((input) => {
        const type = (input.type || "text").toLowerCase();
        const sample = (input.value || input.placeholder || "").trim();
        let score = 0;
        if (type === "time" || type === "hidden") score -= 100;
        if (type === "text" || type === "") score += 5;
        if (sample === "00:00" || isTimeValue(sample)) score += 10;
        if (isVisible(input)) score += 3;
        return { input, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);
    return scored[0] || null;
  }

  function setDurationValue(el, value) {
    if (!el) return;
    el.focus();
    setNativeValue(el, value);
    el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    el.blur();
  }

  function showBanner(message) {
    const existing = document.getElementById("five15-zoho-pw-banner");
    if (existing) existing.remove();
    const banner = document.createElement("div");
    banner.id = "five15-zoho-pw-banner";
    banner.style.cssText = [
      "position:fixed",
      "top:0",
      "left:0",
      "right:0",
      "z-index:2147483647",
      "padding:12px 16px",
      "background:#0f766e",
      "color:#fff",
      "font:600 14px/1.4 system-ui,sans-serif",
      "text-align:center",
      "box-shadow:0 2px 10px rgba(0,0,0,.25)",
    ].join(";");
    banner.textContent = message;
    document.documentElement.appendChild(banner);
  }

  if (!looksLikeWeeklyGrid(document)) {
    return {
      ok: false,
      error:
        "Weekly Log grid not detected. Open Time Tracker → Weekly Log (Project Name / Work Item / Add Row).",
    };
  }

  const root = document;
  const rows = await ensureRowCount(root, draft.entries.length);
  if (!rows.length) {
    return {
      ok: false,
      error: "Found Weekly Log but no editable rows. Click Add Row once, then retry.",
    };
  }

  const dates = Object.keys(draft.daily_totals || draft.entries[0]?.time_entries || {}).sort();
  const problems = [];
  const fillCount = Math.min(draft.entries.length, rows.length);

  for (let i = 0; i < fillCount; i += 1) {
    const entry = draft.entries[i];
    const row = rows[i];

    const projectCell = cellByHeader(row, "project") || row.children[1] || row.children[0];
    const jobCell = cellByHeader(row, "job") || row.children[2] || row.children[1];

    if (!(await pickOption(projectCell, entry.project_name))) {
      problems.push(`Row ${i + 1}: could not select project "${entry.project_name}"`);
    }
    await sleep(300);

    if (!(await pickOption(jobCell, entry.job_name))) {
      problems.push(`Row ${i + 1}: could not select job "${entry.job_name}"`);
    }
    await sleep(300);

    const workInput = workItemInput(row);
    if (workInput) setNativeValue(workInput, entry.work_item || "");
    else problems.push(`Row ${i + 1}: could not find work item input`);

    for (const date of dates) {
      const cell = cellByHeader(row, dateHeaderPart(date));
      const picked = durationInputInCell(cell);
      const value = entry.time_entries?.[date] || "00:00";
      if (!picked) {
        problems.push(`Row ${i + 1}: missing time input for ${date}`);
        continue;
      }
      setDurationValue(picked.input, value);
    }
  }

  if (rows.length < draft.entries.length) {
    problems.push(
      `Only found ${rows.length} editable rows but need ${draft.entries.length}. Add rows and retry.`
    );
  }

  showBanner(
    problems.length
      ? `Filled from 5-15 with ${problems.length} warning(s) — review, then Save in Zoho.`
      : "Filled from 5-15 — review, then Save in Zoho."
  );

  return {
    ok: true,
    filled: fillCount,
    problems,
  };
}

async function waitForWeeklyLog(page, timeoutMs) {
  log("Waiting for Weekly Log grid (log in / open Weekly Log if needed)...");
  await page.waitForFunction(
    () => {
      const text = document.body?.innerText || "";
      return /project name/i.test(text) && /work item/i.test(text) && /add row/i.test(text);
    },
    { timeout: timeoutMs }
  );
  log("Weekly Log detected");
}

async function waitUntilBrowserClosed(context) {
  log("Fill done. Leave the window open to review; close it when finished.");
  await new Promise((resolve) => {
    context.on("close", resolve);
  });
}

async function main() {
  const { draftPath } = parseArgs(process.argv.slice(2));
  const draft = await loadDraft(draftPath);
  assertDraft(draft);

  const profileDir =
    process.env.ZOHO_FILL_PROFILE_DIR || path.join(ROOT, ".local", "zoho-browser-profile");
  const startUrl = process.env.ZOHO_PEOPLE_URL || "https://people.zoho.com";
  const timeoutMs = Number(process.env.ZOHO_FILL_TIMEOUT_MS || 600_000);

  await mkdir(profileDir, { recursive: true });
  log("Launching Chromium with profile", profileDir);

  const context = await chromium.launchPersistentContext(profileDir, {
    headless: false,
    viewport: { width: 1400, height: 900 },
    args: ["--disable-blink-features=AutomationControlled"],
  });

  const page = context.pages()[0] || (await context.newPage());
  await page.goto(startUrl, { waitUntil: "domcontentloaded", timeout: 120_000 });

  try {
    await waitForWeeklyLog(page, timeoutMs);
  } catch {
    log(
      "Timed out waiting for Weekly Log. Keep the window open, navigate to Weekly Log, then re-run fill."
    );
    await waitUntilBrowserClosed(context);
    process.exitCode = 1;
    return;
  }

  const result = await page.evaluate(fillWeeklyLogInPage, draft);
  if (!result?.ok) {
    log("Fill failed:", result?.error || "unknown");
    await page.evaluate((message) => {
      const existing = document.getElementById("five15-zoho-pw-banner");
      if (existing) existing.remove();
      const banner = document.createElement("div");
      banner.id = "five15-zoho-pw-banner";
      banner.style.cssText =
        "position:fixed;top:0;left:0;right:0;z-index:2147483647;padding:12px 16px;background:#b91c1c;color:#fff;font:600 14px/1.4 system-ui,sans-serif;text-align:center;";
      banner.textContent = message;
      document.documentElement.appendChild(banner);
    }, result?.error || "Fill failed");
  } else {
    log(`Filled ${result.filled} row(s)`);
    if (result.problems?.length) {
      log("Warnings:");
      for (const p of result.problems) log(" -", p);
    }
  }

  // Never click Save — keep browser open for manual review.
  await waitUntilBrowserClosed(context);
}

main().catch((error) => {
  console.error("[zoho-fill] fatal:", error);
  process.exitCode = 1;
  // Keep process briefly so detached spawn doesn't vanish before logs flush
  setTimeout(() => process.exit(1), 100);
});
