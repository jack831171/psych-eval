const timingRank = { undetermined: 0, urgent: 1, immediate: 2 };

const clinicianFlag = Object.freeze({
  name: "臨床人員已確認需要立即處置",
  evidence: "來源為本次表單的臨床人員標記。",
  action: "立即在場確認具體危險、生命徵象與可用支援，依現場需要啟動緊急照護並確認交接。",
});

export function applyClinicianUrgency(result, checked) {
  if (!checked) return result;
  const report = result.report;
  const existingReason = report.urgency === "immediate" ? " " + report.urgencyReason : "";
  return { ...result, report: {
    ...report, urgency: "immediate",
    urgencyReason: "臨床人員已標記需要立即處置。先完成現場安全及醫療評估，再決定後續治療與追蹤時點。" + existingReason,
    redFlags: [clinicianFlag, ...report.redFlags.filter(flag => flag.name !== clinicianFlag.name)],
  }};
}

export function caseText(base, additional = "") {
  const extra = additional.trim();
  return extra ? base.trim() + "\n\n【補充資料與旁證】\n" + extra : base.trim();
}

// Each encounter exists only within this tab, and belongs to one unchanged base scenario.
export function newEncounter() {
  return { baseline: null, peak: null, flags: new Map() };
}

export function observeTiming(encounter, report, initial = false) {
  if (initial && encounter.baseline === null) encounter.baseline = report.urgency;
  if (!timingRank[report.urgency]) return;
  if (!encounter.peak || timingRank[report.urgency] > timingRank[encounter.peak.urgency]) {
    encounter.peak = { urgency: report.urgency, reason: report.urgencyReason };
  }
  for (const flag of report.redFlags) {
    if (!encounter.flags.has(flag.name)) encounter.flags.set(flag.name, flag);
  }
}

export function priorWarnings(encounter, report) {
  if (!encounter.peak) return null;
  const previousFlags = Array.from(encounter.flags.values());
  const currentNames = new Set((report?.redFlags || []).map(flag => flag.name));
  const omitted = previousFlags.filter(flag => !currentNames.has(flag.name));
  if (!report || timingRank[report.urgency] < timingRank[encounter.peak.urgency]) {
    return { ...encounter.peak, flags: previousFlags };
  }
  return omitted.length ? { ...encounter.peak, flags: omitted } : null;
}

// Match repeated wording; keep contradictory statements and distinct discriminators intact.
function textKey(value) {
  return String(value || "").normalize("NFKC").replace(/\s+/g, " ").trim().replace(/[?!.。！？]+$/u, "");
}

function uniqueLines(items, seen) {
  return items.filter(item => {
    const key = textKey(item);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function reportSections(report, reasoning) {
  const candidates = new Set(report.differential.map(item => JSON.stringify([textKey(item.name), textKey(item.clarify)])));
  const alternatives = (reasoning?.alternatives || []).filter(item => {
    const pair = JSON.stringify([textKey(item.hypothesis), textKey(item.discriminator)]);
    if (candidates.has(pair)) return false;
    candidates.add(pair);
    return true;
  });
  const questionKeys = new Set([
    reasoning?.nextQuestion?.question, ...report.differential.map(item => item.clarify),
    ...alternatives.map(item => item.discriminator),
  ].map(textKey));
  const questions = uniqueLines(report.questions, questionKeys);

  // Red-flag actions and immediate recommendations are visible before the workup.
  const actionKeys = new Set(report.redFlags.map(item => textKey(item.action)));
  const immediate = uniqueLines(report.management.immediate, actionKeys);
  for (const row of reasoning?.carePlan || []) {
    for (const line of [row.action, row.when, row.monitor]) actionKeys.add(textKey(line));
  }
  const treatment = uniqueLines(report.management.treatment, actionKeys);
  const followUp = uniqueLines(report.management.followUp, actionKeys);
  return { alternatives, questions, immediate, treatment, followUp };
}

export const samples = Object.freeze({
  mood: "28 歲成人，由伴侶陪同到精神科門診。近一週每天只睡兩小時仍覺得精力充沛，話量增加、自認能在一週內創業，已花掉大半存款。最近開始服用抗憂鬱劑。伴侶表示這和他平時很不一樣。尚未詢問物質使用、幻覺或自傷想法。",
  cognition: "78 歲女性，原本可獨立生活。家人表示她自昨日突然混亂，注意力不集中，傍晚起伏更明顯，夜間一度不認得家人。今天發燒、進食減少，最近新增一種止暈藥。尚無生命徵象、血糖或理學檢查資料。",
  safety: "35 歲成人，在門診提到近一個月心情低落、失眠，已多次請假。今天表示有自殺意念，已訂下今晚的計畫並做了準備，獨居，也不確定自己能否保持安全。目前意識清楚，既往自傷史與物質使用狀況尚未釐清。",
  collateral: "42 歲女性，近三週心情低落。她在門診否認目前有自殺意念或計畫。伴侶另述，她昨晚曾傳告別訊息並寫好遺書。尚未單獨詢問她如何解釋這段文字，也未確認今晚可以陪伴她的人。",
  akathisia: "31 歲男性，原有精神病性症狀，五天前提高 aripiprazole 劑量。這兩天坐立難安，說身體裡像有東西催他走動，來回踱步才稍微舒服。自述情緒沒有變得高昂。尚未釐清睡眠需求、衝動控制及自傷意念。"
});

function startWorkspace() {
  const $ = (id) => document.getElementById(id);
  const form = $("case-form");
  const scenario = $("scenario");
  const aiMode = $("ai-mode");
  const followup = $("followup");
  const clinician = $("clinician-immediate");
  const error = $("form-error");
  const evaluate = $("evaluate");
  const output = $("report-body");
  const limit = 8000;
  const adapter = window.PsychOffline;

  const urgencyLabels = {
    immediate: "需立即評估與處置",
    urgent: "需儘速臨床評估",
    undetermined: "急迫性待釐清"
  };

  let sources = {};
  let current = null;
  let rawCurrent = null;
  let active = null;
  let revision = 0;
  let encounter = newEncounter();

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function setError(message = "") {
    error.textContent = message;
    error.hidden = !message;
  }

  function refreshAlert(report = null) {
    const panel = $("prior-alert");
    panel.replaceChildren();
    const prior = priorWarnings(encounter, report);
    const manualPending = clinician.checked && !report;
    panel.hidden = !prior && !manualPending;
    if (manualPending) {
      panel.append(element("h3", clinicianFlag.name), element("p", clinicianFlag.action));
    }
    if (!prior) return;
    panel.append(element("h3", "先前警訊仍待醫師覆核"));
    panel.append(element("p", "本次就診曾提示「" + urgencyLabels[prior.urgency] + "」。請當面確認目前狀態及是否已完成處置。"));
    if (prior.flags.length) {
      const list = element("ul");
      for (const flag of prior.flags) {
        list.append(element("li", [flag.name, flag.evidence, flag.action].filter(Boolean).join("｜")));
      }
      panel.append(list);
    } else if (prior.reason) {
      panel.append(element("p", prior.reason));
    }
  }

  function updateSubmitLabel() {
    $("submit-label").textContent = followup.value.trim() ? "納入補充資料，重新評估" : "產生評估";
  }

  function invalidate() {
    revision++;
    active?.abort();
    active = null;
    current = null;
    rawCurrent = null;
    output.replaceChildren();
    output.hidden = true;
    $("empty-view").hidden = false;
    $("busy-view").hidden = true;
    $("report").removeAttribute("aria-busy");
    $("copy").hidden = true;
    $("copy").textContent = "複製報告";
    $("copy-text").value = "";
    $("announcement").textContent = "";
    updateSubmitLabel();
    refreshAlert();
    setError();
  }

  function updateInput(resetCase) {
    if (resetCase) {
      encounter = newEncounter();
      clinician.checked = false;
      followup.value = "";
      $("followup-field").hidden = true;
    }
    invalidate();
    const count = Array.from(caseText(scenario.value, followup.value)).length;
    $("scenario-count").textContent = count.toLocaleString("en-US") + " / 8,000";
    $("clear").disabled = !scenario.value;
    clinician.disabled = !scenario.value.trim();
    const invalid = count > limit ? "情境與補充資料合計最多 8,000 字元。" : "";
    scenario.setCustomValidity(followup.value ? "" : invalid);
    followup.setCustomValidity(followup.value ? invalid : "");
    scenario.setAttribute("aria-invalid", String(!followup.value && count > limit));
    followup.setAttribute("aria-invalid", String(Boolean(followup.value) && count > limit));
    evaluate.disabled = count > limit;
    if (count > limit) setError(invalid);
  }

  function addSection(parent, heading) {
    const section = element("section", undefined, "report-section");
    section.append(element("h3", heading));
    parent.append(section);
    return section;
  }

  function addList(parent, items, emptyMessage) {
    if (!items.length) {
      parent.append(element("p", emptyMessage));
      return;
    }
    const list = element("ul");
    for (const text of items) list.append(element("li", text));
    parent.append(list);
  }

  function addFindings(parent, records, fields, emptyMessage, prominentQuestion) {
    if (!records.length) {
      parent.append(element("p", emptyMessage));
      return;
    }
    for (const record of records) {
      const card = element("div", undefined, "finding");
      card.append(element("h4", record.name));
      const list = element("dl");
      for (const [key, label] of fields) {
        if (key === "clarify" && prominentQuestion && textKey(record[key]) === textKey(prominentQuestion)) continue;
        list.append(element("dt", label), element("dd", record[key]));
      }
      card.append(list);
      parent.append(card);
    }
  }

  function approvedSource(id) {
    const item = Object.hasOwn(sources, id) && sources[id];
    return item && typeof item.title === "string" && typeof item.url === "string" && item.url.startsWith("https://") ? item : null;
  }

  function sourceLink(id) {
    const source = approvedSource(id);
    if (!source) return element("span", id ? "出處待核" : "醫師依情境判斷", "source-note");
    const link = element("a", source.title);
    link.href = source.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    return link;
  }

  function addEvidence(parent, observations) {
    if (!observations.length) return;
    const section = addSection(parent, "個案原文與陳述來源");
    const statusLabels = { reported: "題幹陳述", denied: "明確否認", historical: "既往", uncertain: "待確認", collateral: "旁證" };
    const list = element("dl", undefined, "evidence-list");
    for (const item of observations) {
      const title = element("dt", item.domain);
      title.append(element("span", statusLabels[item.status], "evidence-status"));
      list.append(title, element("dd", item.quote));
    }
    section.append(list);
  }

  function addNextQuestion(parent, item) {
    const section = element("section", undefined, "next-question");
    section.append(element("h3", "下一個會改變處置的問題"), element("p", item.question), element("p", item.why, "question-reason"));
    parent.append(section);
  }

  function addCareTable(parent, rows) {
    if (!rows.length) return;
    const section = addSection(parent, "處置時點與監測");
    const table = element("table", undefined, "care-table");
    const head = element("thead");
    const titles = element("tr");
    const labels = ["處置", "時點與監測", "依據"];
    for (const title of labels) {
      const th = element("th", title);
      th.scope = "col";
      titles.append(th);
    }
    head.append(titles);
    const body = element("tbody");
    for (const item of rows) {
      const row = element("tr");
      const action = element("th", item.action);
      action.scope = "row";
      const details = element("td");
      details.append(element("strong", item.when), element("p", item.monitor));
      const source = element("td");
      source.append(sourceLink(item.source));
      row.append(action, details, source);
      body.append(row);
    }
    table.append(head, body);
    section.append(table);
  }

  function usableReasoning(input) {
    if (!input || typeof input !== "object") return null;
    const strings = (item, keys) => item && keys.every(key => typeof item[key] === "string");
    const rows = (items, keys) => Array.isArray(items) ? items.filter(item => strings(item, keys)) : [];
    const observations = rows(input.observations, ["domain", "quote", "status"]).filter(item =>
      ["reported", "denied", "historical", "uncertain", "collateral"].includes(item.status));
    return {
      nextQuestion: strings(input.nextQuestion, ["question", "why"]) && input.nextQuestion.question.trim() ? input.nextQuestion : null,
      observations,
      alternatives: rows(input.alternatives, ["hypothesis", "discriminator"]),
      carePlan: rows(input.carePlan, ["action", "when", "monitor", "source"])
    };
  }

  // Keep clinical text and external source labels out of HTML parsing.
  function render(raw) {
    rawCurrent = raw;
    const result = applyClinicianUrgency(raw, clinician.checked);
    const { mode, report } = result;
    const fragment = document.createDocumentFragment();
    const reasoning = usableReasoning(report.reasoning);
    const sections = reportSections(report, reasoning);
    refreshAlert(report);
    if (result.notice) fragment.append(element("p", result.notice, "fallback-notice"));
    fragment.append(element("p", mode === "ai" ? "AI 綜合評估 · 供醫師覆核" : "本機規則評估 · 僅涵蓋內建線索", "report-mode"));
    const risk = element("div", undefined, "risk " + report.urgency);
    risk.append(element("h3", urgencyLabels[report.urgency]), element("p", report.urgencyReason));
    if (encounter.baseline && (followup.value.trim() || encounter.baseline !== report.urgency)) {
      risk.append(element("p", "處置時效對照　初評：" + urgencyLabels[encounter.baseline] + "　本次：" + urgencyLabels[report.urgency], "timing-comparison"));
    }
    risk.append(element("small", "此欄表示建議評估時效，不代表自殺風險分數。", "timing-note"));
    fragment.append(risk);
    if (reasoning?.nextQuestion) addNextQuestion(fragment, reasoning.nextQuestion);

    addFindings(addSection(fragment, "安全警訊"), report.redFlags,
      [["evidence", "線索"], ["action", "處置"]], "尚未列出具體警訊，請直接查證自傷、他傷及急性身體風險。");
    if (sections.immediate.length) addList(addSection(fragment, "立即措施"), sections.immediate);
    addSection(fragment, "情境摘要").append(element("p", report.summary));
    if (reasoning) addEvidence(fragment, reasoning.observations);
    addFindings(addSection(fragment, "鑑別診斷"), report.differential,
      [["supporting", "支持線索"], ["against", "反向證據"], ["clarify", "待釐清"]], "目前資料不足以列出候選診斷。", reasoning?.nextQuestion?.question);
    if (sections.alternatives.length) {
      const alternatives = addSection(fragment, "哪些資料能區分其他假設");
      const list = element("dl", undefined, "alternative-list");
      for (const item of sections.alternatives) list.append(element("dt", item.hypothesis), element("dd", item.discriminator));
      alternatives.append(list);
    }
    if (sections.questions.length) addList(addSection(fragment, "其他優先追問"), sections.questions);
    if (reasoning) addCareTable(fragment, reasoning.carePlan);
    addList(addSection(fragment, "建議檢查與評估"), report.workup, "目前資料未列出特定檢查。");

    if (sections.treatment.length || sections.followUp.length) {
      const plan = addSection(fragment, "治療與後續照護");
      for (const [name, items] of [["治療方向", sections.treatment], ["追蹤安排", sections.followUp]]) {
        if (items.length) {
          plan.append(element("h4", name));
          addList(plan, items);
        }
      }
    }
    if (report.sources.length) {
      const referenceList = element("ul");
      const references = addSection(fragment, "相關指引");
      for (const id of report.sources) {
        const item = element("li");
        item.append(sourceLink(id));
        referenceList.append(item);
      }
      references.append(referenceList);
    }
    output.replaceChildren(fragment);
    output.hidden = false;
    $("copy").hidden = false;
    $("copy").textContent = "複製報告";
    current = result;
  }

  // Refuse partial responses before calling list renderers, including stale servers with older contracts.
  function validResult(result, expectedMode) {
    const report = result?.report;
    const list = (value) => Array.isArray(value) && value.every((part) => typeof part === "string");
    const records = (value, fields) => Array.isArray(value) && value.every((row) =>
      row && fields.every((field) => typeof row[field] === "string"));
    const fallback = expectedMode === "ai" && result?.mode === "local" && typeof result.notice === "string" && result.notice.trim().length > 0;
    const modeMatches = result?.mode === expectedMode || fallback;
    return modeMatches && (result.notice === undefined || typeof result.notice === "string") && report && Object.hasOwn(urgencyLabels, report.urgency) &&
      typeof report.summary === "string" && typeof report.urgencyReason === "string" &&
      records(report.redFlags, ["name", "evidence", "action"]) &&
      records(report.differential, ["name", "supporting", "against", "clarify"]) &&
      [report.questions, report.workup, report.sources, report.management?.immediate,
        report.management?.treatment, report.management?.followUp].every(list);
  }

  async function loadStatus() {
    try {
      const status = adapter ? await adapter.status() : await readJSON("./api/status");
      if (typeof status.aiAvailable !== "boolean") throw new Error();
      $("service-status").classList.add("ready");
      let statusLabel = "服務就緒";
      let missingKey = "未設定 API 金鑰";
      if (adapter) {
        statusLabel = "離線版就緒";
        missingKey = "僅本機伺服器可選用";
        $("local-detail").textContent = "於此瀏覽器運算";
      } else {
        $("local-detail").textContent = "由本機伺服器運算";
      }
      $("service-label").textContent = statusLabel;
      aiMode.disabled = !status.aiAvailable;
      $("ai-detail").textContent = status.aiAvailable ? (status.model || "OpenAI") : missingKey;
    } catch {
      $("service-label").textContent = "服務未連線";
      $("ai-detail").textContent = "服務未連線";
    }
  }

  async function readJSON(url, options = {}) {
    const response = await fetch(url, { cache: "no-store", ...options });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(typeof data?.error === "string" ? data.error : "評估服務暫時無法回應，請稍後再試。");
    return data;
  }

  const sourcesReady = (adapter ? adapter.sources() : readJSON("./sources.json"))
    .then((data) => { sources = data && typeof data === "object" ? data : {}; })
    .catch(() => {});
  loadStatus();

  scenario.addEventListener("input", () => updateInput(true));
  followup.addEventListener("input", () => updateInput(false));
  // A clinician can raise the action priority immediately without re-sending any case data.
  clinician.addEventListener("change", () => {
    if (rawCurrent) {
      observeTiming(encounter, applyClinicianUrgency(rawCurrent, clinician.checked).report);
      render(rawCurrent);
    } else {
      refreshAlert();
    }
    $("announcement").textContent = clinician.checked ? "已依臨床人員判斷標記需立即處置。" : "已移除本次表單標記，先前警訊仍供覆核。";
  });
  for (const button of document.querySelectorAll("[data-example]")) {
    button.addEventListener("click", () => {
      scenario.value = samples[button.dataset.example];
      updateInput(true);
      scenario.focus({ preventScroll: true });
      $("announcement").textContent = "已載入虛構案例，可直接編輯。";
    });
  }
  $("clear").addEventListener("click", () => {
    scenario.value = "";
    updateInput(true);
    scenario.focus({ preventScroll: true });
  });
  for (const radio of document.querySelectorAll("input[name=mode]")) {
    radio.addEventListener("change", () => {
      updateInput(false);
      $("ai-notice").hidden = !aiMode.checked;
    });
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (active) return;
    const extra = followup.value.trim();
    const text = caseText(scenario.value, extra);
    if (!scenario.value.trim() || Array.from(text).length > limit) {
      setError(text ? "情境請控制在 8,000 字元以內。" : "請輸入情境或載入虛構案例。");
      scenario.setAttribute("aria-invalid", "true");
      scenario.focus();
      return;
    }
    invalidate();
    const version = revision;
    const controller = new AbortController();
    active = controller;
    const mode = aiMode.checked && !aiMode.disabled ? "ai" : "local";
    evaluate.disabled = true;
    $("submit-label").textContent = "評估中";
    $("empty-view").hidden = true;
    $("busy-view").hidden = false;
    $("report").setAttribute("aria-busy", "true");
    $("announcement").textContent = "正在產生評估。";
    async function requestReport(requestMode) {
      const data = adapter ? await adapter.evaluate(text, requestMode, controller.signal) : await readJSON("./api/evaluate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario: text, mode: requestMode }), signal: controller.signal
      });
      if (!validResult(data, requestMode)) throw new Error("評估服務傳回不完整的報告，請重新產生。");
      return data;
    }
    function displayReport(data, final = true) {
      const firstReport = !current;
      const timing = applyClinicianUrgency(data, clinician.checked).report;
      observeTiming(encounter, timing, final && !extra);
      if (final && encounter.baseline) $("followup-field").hidden = false;
      render(data);
      $("busy-view").hidden = true;
      $("report").removeAttribute("aria-busy");
      $("announcement").textContent = [data.notice, urgencyLabels[timing.urgency], "評估報告已產生。"].filter(Boolean).join(" ");
      if (firstReport) {
        $("report-title").focus({ preventScroll: true });
        if (window.matchMedia("(max-width: 850px)").matches) $("report").scrollIntoView({ block: "start" });
      }
    }
    let preliminary = null;
    try {
      if (mode === "ai") {
        // Show time-sensitive local findings before waiting for the provider.
        // The AI endpoint repeats the local check on its own if the preview is unavailable.
        try { preliminary = await requestReport("local"); } catch { /* continue to the full endpoint */ }
        if (version !== revision) return;
        if (preliminary && (clinician.checked || preliminary.report.urgency !== "undetermined")) {
          displayReport({ ...preliminary, notice: "AI 評估進行中，可先檢視下方安全警訊與處置。" }, false);
        }
      }
      const data = await requestReport(mode);
      if (version !== revision) return;
      displayReport(data);
      // The reading list can finish loading after the clinical findings are available.
      await sourcesReady;
      if (version === revision && output.querySelector(".source-note") && Object.keys(sources).length) {
        render(data);
      }
    } catch (err) {
      if (version !== revision) return;
      const problem = err instanceof TypeError ? "無法連上評估服務。請確認服務已啟動後再試。" : err.message;
      if (preliminary) {
        displayReport({ ...preliminary, notice: "AI 評估未完成，以下保留本機規則結果。" + problem });
      } else {
        setError(problem);
        $("empty-view").hidden = false;
        $("announcement").textContent = "";
      }
    } finally {
      if (version === revision) {
        active = null;
        evaluate.disabled = false;
        updateSubmitLabel();
        $("report").removeAttribute("aria-busy");
        $("busy-view").hidden = true;
      }
    }
  });

  $("copy").addEventListener("click", async () => {
    const copiedResult = current;
    if (!copiedResult) return;
    const ids = [...copiedResult.report.sources, ...(usableReasoning(copiedResult.report.reasoning)?.carePlan || []).map(row => row.source)];
    const citations = [...new Set(ids.map(id => approvedSource(id)?.url).filter(Boolean))];
    const prior = $("prior-alert");
    const text = "精神科情境評估（供臨床覆核）\n\n" + (prior.hidden ? "" : prior.innerText + "\n\n") + output.innerText + (citations.length ? "\n" + citations.join("\n") : "");
    try {
      await navigator.clipboard.writeText(text);
      if (current !== copiedResult) return;
      $("copy").textContent = "已複製";
      $("announcement").textContent = "已複製評估報告。";
    } catch {
      if (current !== copiedResult) return;
      $("copy-text").value = text;
      $("copy-dialog").showModal();
      $("copy-text").select();
    }
  });
  $("copy-dialog").addEventListener("close", () => { $("copy-text").value = ""; });
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    form.reset();
    $("ai-notice").hidden = true;
    updateInput(true);
  });

}

if (typeof document !== "undefined") startWorkspace();
