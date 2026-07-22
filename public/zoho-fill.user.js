// ==UserScript==
// @name         Fill Zoho Weekly Log (5-15)
// @namespace    five-fifteen-report
// @version      1.5.0
// @description  Fills Zoho People Weekly Log from 5-15 app JSON (clipboard or paste)
// @match        https://people.zoho.com/*
// @match        https://people.zoho.in/*
// @match        https://*.zoho.com/*
// @match        https://*.zoho.in/*
// @run-at       document-start
// @inject-into  page
// @grant        none
// ==/UserScript==

(function () {
  "use strict";

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const log = (...args) => console.info("[five15-zoho-fill]", ...args);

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

  function askForJson(prefill) {
    const existing = document.getElementById("five15-zoho-json-modal");
    if (existing) existing.remove();

    return new Promise((resolve, reject) => {
      const overlay = document.createElement("div");
      overlay.id = "five15-zoho-json-modal";
      overlay.style.cssText =
        "position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px;";

      const panel = document.createElement("div");
      panel.style.cssText =
        "width:min(720px,100%);background:#fff;border-radius:12px;padding:16px;box-shadow:0 12px 40px rgba(0,0,0,.25);font:14px/1.4 system-ui,sans-serif;color:#0f172a;";

      panel.innerHTML = `
        <h2 style="margin:0 0 8px;font-size:16px;">Paste 5-15 Zoho JSON</h2>
        <p style="margin:0 0 10px;color:#475569;">Copy JSON from Weekly Review, paste here, then Fill.</p>
        <textarea id="five15-zoho-json-input" style="width:100%;height:220px;box-sizing:border-box;font:12px/1.4 ui-monospace,monospace;padding:8px;border:1px solid #cbd5e1;border-radius:8px;"></textarea>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">
          <button type="button" id="five15-zoho-cancel" style="padding:8px 12px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;cursor:pointer;">Cancel</button>
          <button type="button" id="five15-zoho-go" style="padding:8px 12px;border:0;border-radius:8px;background:#0f766e;color:#fff;cursor:pointer;">Fill</button>
        </div>
      `;

      overlay.appendChild(panel);
      document.documentElement.appendChild(overlay);

      const input = panel.querySelector("#five15-zoho-json-input");
      if (prefill) input.value = prefill;
      input.focus();

      const cleanup = () => overlay.remove();

      panel.querySelector("#five15-zoho-cancel").onclick = () => {
        cleanup();
        reject(new Error("Cancelled"));
      };
      panel.querySelector("#five15-zoho-go").onclick = () => {
        const raw = input.value.trim();
        cleanup();
        if (!raw) {
          reject(new Error("No JSON pasted"));
          return;
        }
        try {
          const parsed = JSON.parse(raw);
          if (!parsed?.entries || !Array.isArray(parsed.entries)) {
            reject(new Error("JSON missing entries[]"));
            return;
          }
          resolve(parsed);
        } catch (e) {
          reject(new Error("Invalid JSON: " + (e.message || e)));
        }
      };
    });
  }

  async function readDraft() {
    try {
      const text = await Promise.race([
        navigator.clipboard.readText(),
        sleep(400).then(() => {
          throw new Error("clipboard-timeout");
        }),
      ]);
      const parsed = JSON.parse(text);
      if (parsed?.entries && Array.isArray(parsed.entries)) return parsed;
      return askForJson(text);
    } catch {
      return askForJson("");
    }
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
    const hasNative = tr.querySelectorAll("input, select, textarea, lyte-input, lyte-dropdown").length > 0;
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

  async function pickOption(root, container, label) {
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
    const inputs = [
      ...scope.querySelectorAll("input, textarea, lyte-input input, lyte-input"),
    ];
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
        return { input, score, type, sample };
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

  async function fillZoho() {
    log("fill clicked", location.href);

    if (!looksLikeWeeklyGrid(document)) {
      throw new Error(
        "Weekly Log grid not detected.\n\n" +
          "Use the top-right dropdown and choose Weekly Log.\n" +
          "You should see Project Name, Job Name, Work Item, day columns, and Add Row."
      );
    }

    const draft = await readDraft();
    log("draft rows", draft.entries.length);

    const root = document;
    const rows = await ensureRowCount(root, draft.entries.length);
    log("ui rows", rows.length);

    if (!rows.length) {
      throw new Error(
        "Found Weekly Log but no editable rows.\nClick Add Row once, then try Fill again."
      );
    }

    if (rows.length < draft.entries.length) {
      alert(
        `Only found ${rows.length} editable rows but need ${draft.entries.length}. Click Add Row until you have enough, then run Fill again.`
      );
    }

    const dates = Object.keys(draft.daily_totals || draft.entries[0]?.time_entries || {}).sort();
    const problems = [];

    for (let i = 0; i < Math.min(draft.entries.length, rows.length); i += 1) {
      const entry = draft.entries[i];
      const row = rows[i];
      log("filling row", i + 1, entry.work_item);

      const projectCell = cellByHeader(row, "project") || row.children[1] || row.children[0];
      const jobCell = cellByHeader(row, "job") || row.children[2] || row.children[1];

      if (!(await pickOption(root, projectCell, entry.project_name))) {
        problems.push(`Row ${i + 1}: could not select project "${entry.project_name}"`);
      }
      await sleep(300);

      if (!(await pickOption(root, jobCell, entry.job_name))) {
        problems.push(`Row ${i + 1}: could not select job "${entry.job_name}"`);
      }
      await sleep(300);

      const workInput = workItemInput(row);
      if (workInput) setNativeValue(workInput, entry.work_item || "");
      else problems.push(`Row ${i + 1}: could not find work item input`);

      dates.forEach((date) => {
        const cell = cellByHeader(row, dateHeaderPart(date));
        const picked = durationInputInCell(cell);
        const value = entry.time_entries?.[date] || "00:00";
        if (!picked) {
          problems.push(`Row ${i + 1}: missing time input for ${date}`);
          return;
        }
        setDurationValue(picked.input, value);
      });
    }

    if (problems.length) {
      console.warn("[five15-zoho-fill]", problems);
      alert(
        `Filled with ${problems.length} warning(s). Check console (F12).\n\n` +
          problems.slice(0, 8).join("\n")
      );
    } else {
      alert(`Filled ${draft.entries.length} Zoho rows. Review, then click Save in Zoho.`);
    }
  }

  async function onFillClick(hostBtn) {
    if (hostBtn) {
      hostBtn.disabled = true;
      hostBtn.textContent = "Filling...";
    }
    try {
      await fillZoho();
    } catch (error) {
      console.error("[five15-zoho-fill]", error);
      if (String(error?.message || error) !== "Cancelled") {
        alert("Fill failed: " + (error?.message || error));
      }
    } finally {
      if (hostBtn) {
        hostBtn.disabled = false;
        hostBtn.textContent = "Fill from 5-15";
      }
    }
  }

  function addButton() {
    const root = document.documentElement || document.body;
    if (!root) return;

    if (!document.getElementById("five15-zoho-banner")) {
      const banner = document.createElement("div");
      banner.id = "five15-zoho-banner";
      banner.style.cssText = [
        "position:fixed",
        "top:0",
        "left:0",
        "right:0",
        "z-index:2147483647",
        "display:flex",
        "gap:12px",
        "align-items:center",
        "justify-content:center",
        "padding:10px 12px",
        "background:#0f766e",
        "color:#fff",
        "font:600 14px/1.3 system-ui,sans-serif",
        "box-shadow:0 2px 10px rgba(0,0,0,.25)",
      ].join(";");
      banner.innerHTML =
        '<span>5-15 Zoho filler is active</span>' +
        '<button type="button" id="five15-zoho-banner-btn" style="padding:8px 12px;border:0;border-radius:8px;background:#fff;color:#0f766e;font:700 13px system-ui;cursor:pointer;">Fill from 5-15</button>' +
        '<button type="button" id="five15-zoho-banner-hide" style="padding:6px 10px;border:1px solid rgba(255,255,255,.7);border-radius:8px;background:transparent;color:#fff;font:600 12px system-ui;cursor:pointer;">Hide</button>';
      root.appendChild(banner);

      banner.querySelector("#five15-zoho-banner-btn").addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        onFillClick(event.currentTarget);
      });
      banner.querySelector("#five15-zoho-banner-hide").addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        banner.style.display = "none";
      });
      log("banner ready v1.5.0");
    }

    if (!document.getElementById("five15-zoho-fill-btn")) {
      const btn = document.createElement("button");
      btn.id = "five15-zoho-fill-btn";
      btn.type = "button";
      btn.textContent = "Fill from 5-15";
      btn.style.cssText = [
        "position:fixed",
        "right:16px",
        "bottom:16px",
        "z-index:2147483646",
        "padding:12px 16px",
        "border:0",
        "border-radius:10px",
        "background:#0f766e",
        "color:#fff",
        "font:700 14px/1.2 system-ui,sans-serif",
        "cursor:pointer",
        "box-shadow:0 6px 18px rgba(0,0,0,.25)",
      ].join(";");
      btn.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        onFillClick(btn);
      });
      root.appendChild(btn);
      log("floating button ready v1.5.0");
    }
  }

  function boot() {
    try {
      addButton();
    } catch (error) {
      console.error("[five15-zoho-fill] boot failed", error);
    }
  }

  boot();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  }
  window.addEventListener("load", boot);
  setInterval(boot, 1500);
})();
