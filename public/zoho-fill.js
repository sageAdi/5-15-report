/**
 * Zoho People Weekly Log filler (bookmarklet source).
 * On Zoho Weekly Log page, run this (via bookmark). Paste JSON from 5-15 app.
 */
(async function fillZohoWeeklyLog() {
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
        "width:min(720px,100%);background:#fff;border-radius:12px;padding:16px;font:14px/1.4 system-ui,sans-serif;color:#0f172a;";
      panel.innerHTML =
        '<h2 style="margin:0 0 8px;font-size:16px;">Paste 5-15 Zoho JSON</h2>' +
        '<textarea id="five15-zoho-json-input" style="width:100%;height:220px;box-sizing:border-box;font:12px ui-monospace,monospace;padding:8px;border:1px solid #cbd5e1;border-radius:8px;"></textarea>' +
        '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">' +
        '<button type="button" id="five15-zoho-cancel" style="padding:8px 12px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;cursor:pointer;">Cancel</button>' +
        '<button type="button" id="five15-zoho-go" style="padding:8px 12px;border:0;border-radius:8px;background:#0f766e;color:#fff;cursor:pointer;">Fill</button></div>';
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
        if (!raw) return reject(new Error("No JSON pasted"));
        try {
          const parsed = JSON.parse(raw);
          if (!parsed || !Array.isArray(parsed.entries)) return reject(new Error("JSON missing entries[]"));
          resolve(parsed);
        } catch (e) {
          reject(new Error("Invalid JSON"));
        }
      };
    });
  }

  async function readDraft() {
    try {
      const text = await Promise.race([
        navigator.clipboard.readText(),
        sleep(400).then(() => {
          throw new Error("timeout");
        }),
      ]);
      const parsed = JSON.parse(text);
      if (parsed && Array.isArray(parsed.entries)) return parsed;
      return askForJson(text);
    } catch (e) {
      return askForJson("");
    }
  }

  function isTimeValue(value) {
    return /^\d{1,3}:\d{2}$/.test(String(value || "").trim());
  }

  function looksLikeWeeklyGrid() {
    const text = document.body ? document.body.innerText : "";
    return /project name/i.test(text) && /work item/i.test(text) && /add row/i.test(text);
  }

  function findAddRowButton() {
    return (
      [...document.querySelectorAll("button, a, span, div, lyte-button")].find((el) => {
        const t = (el.textContent || "").trim().toLowerCase();
        return t === "add row" || t === "+ add row" || t === "+add row";
      }) || null
    );
  }

  function rowIsEditable(tr) {
    const text = (tr.textContent || "").toLowerCase();
    if (!text.trim() || text.includes("grand total")) return false;
    if (/^\s*total\b/.test(text) && !/00:00/.test(text)) return false;
    const hasNative = tr.querySelectorAll("input, select, textarea, lyte-input, lyte-dropdown").length > 0;
    return hasNative || (text.includes("select") && /00:00|\d:\d{2}/.test(text)) || /00:00/.test(text);
  }

  function findDataRows() {
    let best = [];
    for (const table of document.querySelectorAll("table")) {
      const headerText = (table.querySelector("thead")?.innerText || table.innerText || "").toLowerCase();
      if (!headerText.includes("project") && !headerText.includes("work item")) continue;
      const rows = [...table.querySelectorAll("tbody tr, tr")].filter(rowIsEditable).filter((tr) => {
        const t = (tr.textContent || "").toLowerCase();
        return !(t.includes("project name") && t.includes("job name") && !t.includes("00:00"));
      });
      if (rows.length > best.length) best = rows;
    }
    if (!best.length) {
      for (const table of document.querySelectorAll("table")) {
        const rows = [...table.querySelectorAll("tbody tr, tr")].filter(rowIsEditable);
        if (rows.length > best.length) best = rows;
      }
    }
    return best;
  }

  async function ensureRowCount(needed) {
    let rows = findDataRows();
    let guard = 0;
    while (rows.length < needed && guard < needed + 5) {
      const addBtn = findAddRowButton();
      if (!addBtn) break;
      addBtn.click();
      await sleep(500);
      rows = findDataRows();
      guard += 1;
    }
    return findDataRows();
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
        "lyte-dropdown, [role='combobox'], [aria-haspopup='listbox'], .zdropdown, .zpl_drpdwn, button"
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
    return (
      inputs.find((input) => {
        const type = (input.type || "text").toLowerCase();
        if (type === "time" || type === "hidden") return false;
        return !isTimeValue(input.value || input.placeholder || "");
      }) ||
      inputs[0] ||
      null
    );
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

  try {
    if (!looksLikeWeeklyGrid()) {
      alert("Open Zoho Weekly Log first (Project Name / Job Name / Work Item / Add Row).");
      return;
    }
    const draft = await readDraft();
    const dates = Object.keys(draft.daily_totals || draft.entries[0].time_entries || {}).sort();
    const rows = await ensureRowCount(draft.entries.length);
    if (!rows.length) {
      alert("No editable rows found. Click Add Row once, then run the bookmark again.");
      return;
    }
    if (rows.length < draft.entries.length) {
      alert(
        "Only found " +
          rows.length +
          " rows but need " +
          draft.entries.length +
          ". Add rows, then run again."
      );
    }
    const problems = [];
    for (let i = 0; i < Math.min(draft.entries.length, rows.length); i++) {
      const entry = draft.entries[i];
      const row = rows[i];
      const projectCell = cellByHeader(row, "project") || row.children[1] || row.children[0];
      const jobCell = cellByHeader(row, "job") || row.children[2] || row.children[1];
      if (!(await pickOption(projectCell, entry.project_name))) {
        problems.push("Row " + (i + 1) + ": project");
      }
      await sleep(300);
      if (!(await pickOption(jobCell, entry.job_name))) {
        problems.push("Row " + (i + 1) + ": job");
      }
      await sleep(300);
      const workInput = workItemInput(row);
      if (workInput) setNativeValue(workInput, entry.work_item || "");
      else problems.push("Row " + (i + 1) + ": work item");
      dates.forEach((date) => {
        const cell = cellByHeader(row, dateHeaderPart(date));
        const picked = durationInputInCell(cell);
        if (!picked) {
          problems.push("Row " + (i + 1) + ": time " + date);
          return;
        }
        setDurationValue(picked.input, entry.time_entries[date] || "00:00");
      });
    }
    if (problems.length) {
      console.warn("[five15-zoho-fill]", problems);
      alert("Filled with warnings:\n" + problems.slice(0, 8).join("\n"));
    } else {
      alert("Filled " + draft.entries.length + " rows. Review, then click Save in Zoho.");
    }
  } catch (e) {
    if (String(e && e.message) !== "Cancelled") {
      alert("Fill failed: " + (e && e.message ? e.message : e));
    }
  }
})();
