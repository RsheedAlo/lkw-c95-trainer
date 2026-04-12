const DATA_URL = "./data/questions_C.json";
const LS_PROGRESS = "lkwTrainer.progress.v1";
const LS_AR = "lkwTrainer.ar.v1";
const LS_RANDOM_MODE = "lkwTrainer.randomMode.v1";

const MAX_LEVEL = 5;
const DEFAULT_FILTER = "level-0";
const REPEAT_DELAY_STEPS = 2;

const FILTERS = [
  { id: "all", label: "Alle" },
  { id: "level-0", label: "Stufe 0" },
  { id: "level-1", label: "Stufe 1" },
  { id: "level-2", label: "Stufe 2" },
  { id: "level-3", label: "Stufe 3" },
  { id: "level-4", label: "Stufe 4" },
  { id: "level-5", label: "Stufe 5" },
  { id: "level-0-2", label: "Stufe 0-2" },
  { id: "level-3-5", label: "Stufe 3-5" },
  { id: "recent-wrong", label: "Zuletzt falsch" }
];

const topicSelect = document.getElementById("topicSelect");
const resetBtn = document.getElementById("resetBtn");
const statsEl = document.getElementById("stats");
const levelFiltersEl = document.getElementById("levelFilters");
const randomToggleBtn = document.getElementById("randomToggleBtn");
const reshuffleBtn = document.getElementById("reshuffleBtn");

const cardEl = document.getElementById("card");
const emptyEl = document.getElementById("emptyState");
const recentWrongCardEl = document.getElementById("recentWrongCard");
const recentWrongListEl = document.getElementById("recentWrongList");

const metaEl = document.getElementById("meta");
const questionStatusEl = document.getElementById("questionStatus");
const qDeEl = document.getElementById("qDe");
const qArEl = document.getElementById("qAr");
const answersEl = document.getElementById("answers");
const feedbackEl = document.getElementById("feedback");

const toggleArBtn = document.getElementById("toggleArBtn");
const copyPromptBtn = document.getElementById("copyPromptBtn");
const nextBtn = document.getElementById("nextBtn");

let QUESTIONS = [];
let PROGRESS = loadProgress();
let AR_OVERRIDES = loadJson(LS_AR, {});

let activeFilter = DEFAULT_FILTER;
let randomMode = loadJson(LS_RANDOM_MODE, false) === true;
let showArabic = false;
let current = null;
let answered = false;
let sessionStep = 0;
let repeatAtStepById = {};
let lastAnswerContext = null;
let randomRankById = {};

init().catch(err => {
  console.error(err);
  feedbackEl.textContent = "Fehler beim Laden der Fragen. Schau in die Konsole.";
});

async function init() {
  QUESTIONS = await fetch(DATA_URL).then(r => r.json());

  buildTopicSelect();
  wireEvents();
  rebuildRandomOrder();
  renderFilterChips();
  refreshView(true);
}

function buildTopicSelect() {
  const zSet = new Set(QUESTIONS.map(q => q.ziffer));
  const topics = ["Alle", ...Array.from(zSet).sort((a, b) => a.localeCompare(b, "de"))];

  topicSelect.innerHTML = "";
  for (const topic of topics) {
    const opt = document.createElement("option");
    opt.value = topic;
    opt.textContent = topic;
    topicSelect.appendChild(opt);
  }
}

function wireEvents() {
  topicSelect.addEventListener("change", () => {
    rebuildRandomOrder();
    lastAnswerContext = null;
    refreshView(true);
  });

  resetBtn.addEventListener("click", () => {
    if (!confirm("Wirklich nur Lernstaende loeschen?")) return;
    PROGRESS = {};
    repeatAtStepById = {};
    lastAnswerContext = null;
    saveProgress();
    refreshView(true);
  });

  toggleArBtn.addEventListener("click", () => {
    showArabic = !showArabic;
    qArEl.style.display = showArabic && qArEl.textContent.trim() ? "block" : "none";
    toggleArBtn.textContent = showArabic ? "AR ausblenden" : "AR anzeigen";
  });

  copyPromptBtn.addEventListener("click", () => {
    if (!current) return;
    copyToClipboard(buildExplainPrompt(current));
    toast("Prompt kopiert");
  });

  nextBtn.addEventListener("click", () => {
    showNext();
  });

  randomToggleBtn.addEventListener("click", () => {
    randomMode = !randomMode;
    saveJson(LS_RANDOM_MODE, randomMode);
    rebuildRandomOrder();
    lastAnswerContext = null;
    refreshView(true);
  });

  reshuffleBtn.addEventListener("click", () => {
    rebuildRandomOrder();
    lastAnswerContext = null;
    refreshView(true);
  });
}

function renderFilterChips() {
  levelFiltersEl.innerHTML = "";

  for (const filter of FILTERS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `chip ${activeFilter === filter.id ? "active" : ""}`;
    btn.dataset.filter = filter.id;
    btn.innerHTML = `<span>${escapeHtml(filter.label)}</span><b>${countForFilter(filter.id)}</b>`;
    btn.addEventListener("click", () => {
      activeFilter = filter.id;
      rebuildRandomOrder();
      lastAnswerContext = null;
      refreshView(true);
    });
    levelFiltersEl.appendChild(btn);
  }
}

function refreshView(resetQuestion = false) {
  renderRandomControls();
  renderFilterChips();
  renderStats();
  renderRecentWrong();

  const queue = buildQueue();
  const nextQuestion = pickQuestion(queue, resetQuestion);

  if (!nextQuestion) {
    current = null;
    cardEl.classList.add("hidden");
    emptyEl.classList.remove("hidden");
    renderQuestionStatus(null);
    return;
  }

  cardEl.classList.remove("hidden");
  emptyEl.classList.add("hidden");
  showQuestion(nextQuestion);
}

function buildQueue() {
  return getFilteredQuestions()
    .map(q => ({ q, st: getProgress(q.id) }))
    .sort(compareQueueItems)
    .map(item => item.q);
}

function getFilteredQuestions() {
  const topic = topicSelect.value || "Alle";
  return QUESTIONS.filter(q => {
    if (topic !== "Alle" && q.ziffer !== topic) return false;
    return matchesFilter(activeFilter, getProgress(q.id));
  });
}

function matchesFilter(filterId, st) {
  const level = st.level;

  switch (filterId) {
    case "all":
      return true;
    case "level-0":
    case "level-1":
    case "level-2":
    case "level-3":
    case "level-4":
    case "level-5":
      return level === Number(filterId.split("-")[1]);
    case "level-0-2":
      return level >= 0 && level <= 2;
    case "level-3-5":
      return level >= 3 && level <= 5;
    case "recent-wrong":
      return st.lastResult === "wrong";
    default:
      return true;
  }
}

function compareQueueItems(a, b) {
  const pa = getQueuePriority(a.q, a.st);
  const pb = getQueuePriority(b.q, b.st);

  if (pa !== pb) return pa - pb;

  if (randomMode) {
    const ar = getRandomRank(a.q.id);
    const br = getRandomRank(b.q.id);
    if (ar !== br) return ar - br;
  }

  if (a.st.level !== b.st.level) return a.st.level - b.st.level;

  const aNever = a.st.lastAnsweredAt === 0 ? 0 : 1;
  const bNever = b.st.lastAnsweredAt === 0 ? 0 : 1;
  if (aNever !== bNever) return aNever - bNever;

  if (a.st.lastAnsweredAt !== b.st.lastAnsweredAt) {
    if (activeFilter === "recent-wrong") {
      return b.st.lastAnsweredAt - a.st.lastAnsweredAt;
    }
    return a.st.lastAnsweredAt - b.st.lastAnsweredAt;
  }

  return a.q.id - b.q.id;
}

function getQueuePriority(q, st) {
  const repeatAt = repeatAtStepById[q.id];

  if (repeatAt != null && sessionStep >= repeatAt && matchesFilter(activeFilter, st)) {
    return -50;
  }

  if (activeFilter === "recent-wrong") {
    return st.lastResult === "wrong" ? 0 : 999;
  }

  if (st.lastResult === "wrong") return st.level * 10;
  if (st.lastAnsweredAt === 0) return st.level * 10 + 1;
  return st.level * 10 + 2;
}

function pickQuestion(queue, forceFirst) {
  if (!queue.length) return null;
  if (forceFirst || !current) return queue[0];

  if (!answered && queue.some(q => q.id === current.id)) {
    return current;
  }

  const next = queue.find(q => q.id !== current.id);
  return next || queue[0];
}

function showQuestion(q) {
  current = q;
  answered = false;
  feedbackEl.textContent = "Waehle eine Antwort.";
  feedbackEl.className = "feedback";
  answersEl.innerHTML = "";

  const st = getProgress(q.id);
  metaEl.textContent = `Frage ${q.id} • Ziffer ${q.ziffer} • Stufe ${st.level}`;

  qDeEl.textContent = q.frage_de;

  const ar = getArabic(q);
  qArEl.textContent = ar.frage_ar || "";
  qArEl.style.display = showArabic && qArEl.textContent.trim() ? "block" : "none";

  q.answers_de.forEach((answer, idx) => {
    const btn = document.createElement("button");
    btn.className = "answer";
    btn.innerHTML = `<b>${letter(idx)}.</b> ${escapeHtml(answer).replaceAll("\n", "<br>")}`;
    btn.addEventListener("click", () => onAnswer(idx));
    answersEl.appendChild(btn);
  });

  renderQuestionStatus(st);
}

function renderQuestionStatus(st) {
  if (!current || !st) {
    questionStatusEl.textContent = "";
    return;
  }

  if (lastAnswerContext?.id === current.id) {
    questionStatusEl.textContent = `${lastAnswerContext.resultText}. Stufe ${lastAnswerContext.oldLevel} -> ${lastAnswerContext.newLevel}`;
    return;
  }

  const bits = [];
  bits.push(levelLabel(st.level));

  if (st.lastResult === "wrong") bits.push("zuletzt falsch");
  else if (st.lastResult === "correct") bits.push("zuletzt richtig");
  else bits.push("noch nicht beantwortet");

  bits.push(`${st.correctCount}x richtig`);
  bits.push(`${st.wrongCount}x falsch`);
  questionStatusEl.textContent = bits.join(" • ");
}

function onAnswer(selectedIdx) {
  if (!current || answered) return;
  answered = true;
  sessionStep += 1;

  const correct = new Set(current.correct || []);
  const isCorrect = correct.has(selectedIdx);

  [...answersEl.querySelectorAll(".answer")].forEach((btn, idx) => {
    btn.classList.add("disabled");
    if (correct.has(idx)) btn.classList.add("correct");
    if (idx === selectedIdx && !isCorrect) btn.classList.add("wrong");
  });

  const st = getProgress(current.id);
  const oldLevel = st.level;
  const newLevel = isCorrect ? Math.min(oldLevel + 1, MAX_LEVEL) : 0;

  PROGRESS[current.id] = {
    level: newLevel,
    lastAnsweredAt: Date.now(),
    lastResult: isCorrect ? "correct" : "wrong",
    correctCount: st.correctCount + (isCorrect ? 1 : 0),
    wrongCount: st.wrongCount + (isCorrect ? 0 : 1),
    lastLevelChangeAt: oldLevel !== newLevel ? Date.now() : st.lastLevelChangeAt
  };
  saveProgress();

  if (isCorrect) delete repeatAtStepById[current.id];
  else repeatAtStepById[current.id] = sessionStep + REPEAT_DELAY_STEPS;

  const correctLetters = (current.correct_letters || []).join(", ");
  const resultText = isCorrect ? "Richtig" : "Falsch";
  lastAnswerContext = {
    id: current.id,
    resultText,
    oldLevel,
    newLevel
  };

  feedbackEl.className = `feedback ${isCorrect ? "feedback-ok" : "feedback-bad"}`;
  feedbackEl.innerHTML = `${resultText}. Stufe <b>${oldLevel}</b> -> <b>${newLevel}</b>. Richtige Antwort: <b>${escapeHtml(correctLetters)}</b>`;

  renderQuestionStatus(PROGRESS[current.id]);
  renderFilterChips();
  renderStats();
  renderRecentWrong();
}

function showNext() {
  const queue = buildQueue();
  const next = pickQuestion(queue, false);
  if (next) {
    lastAnswerContext = null;
    showQuestion(next);
    return;
  }

  refreshView(true);
}

function renderStats() {
  const pool = getQuestionsForTopic();
  const counts = countLevels(pool);
  const total = pool.length;
  const open = counts[0];
  const building = counts[1] + counts[2] + counts[3];
  const safe = counts[4] + counts[5];

  statsEl.innerHTML = "";
  statsEl.appendChild(statCard("Fragen", `${total}`));
  statsEl.appendChild(statCard("Offen", `${open}`));
  statsEl.appendChild(statCard("Im Aufbau", `${building}`));
  statsEl.appendChild(statCard("Sicher", `${safe}`));

  for (let level = 0; level <= MAX_LEVEL; level += 1) {
    statsEl.appendChild(statCard(`Stufe ${level}`, `${counts[level]}`));
  }
}

function renderRecentWrong() {
  const topic = topicSelect.value || "Alle";
  const items = QUESTIONS
    .filter(q => (topic === "Alle" || q.ziffer === topic) && getProgress(q.id).lastResult === "wrong")
    .sort((a, b) => getProgress(b.id).lastAnsweredAt - getProgress(a.id).lastAnsweredAt)
    .slice(0, 8);

  recentWrongListEl.innerHTML = "";

  if (!items.length) {
    recentWrongCardEl.classList.add("hidden");
    return;
  }

  recentWrongCardEl.classList.remove("hidden");

  for (const q of items) {
    const st = getProgress(q.id);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "recent-item";
    btn.innerHTML = `
      <div class="recent-main">
        <div class="recent-id">Frage ${q.id}</div>
        <div class="recent-text">${escapeHtml(trimText(q.frage_de, 120))}</div>
      </div>
      <div class="recent-side">Stufe ${st.level}</div>
    `;
    btn.addEventListener("click", () => {
      current = q;
      lastAnswerContext = null;
      showQuestion(q);
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    recentWrongListEl.appendChild(btn);
  }
}

function countLevels(pool) {
  const counts = [0, 0, 0, 0, 0, 0];
  for (const q of pool) {
    counts[getProgress(q.id).level] += 1;
  }
  return counts;
}

function countForFilter(filterId) {
  const topic = topicSelect.value || "Alle";
  let count = 0;

  for (const q of QUESTIONS) {
    if (topic !== "Alle" && q.ziffer !== topic) continue;
    if (matchesFilter(filterId, getProgress(q.id))) count += 1;
  }

  return count;
}

function getQuestionsForTopic() {
  const topic = topicSelect.value || "Alle";
  return QUESTIONS.filter(q => topic === "Alle" || q.ziffer === topic);
}

function renderRandomControls() {
  randomToggleBtn.textContent = randomMode ? "Zufall an" : "Zufall aus";
  reshuffleBtn.disabled = !randomMode;
}

function rebuildRandomOrder() {
  randomRankById = {};

  if (!randomMode) return;

  const ids = getFilteredQuestions().map(q => q.id);
  const shuffled = shuffle([...ids]);
  shuffled.forEach((id, idx) => {
    randomRankById[id] = idx;
  });
}

function getRandomRank(id) {
  if (!(id in randomRankById)) {
    randomRankById[id] = Object.keys(randomRankById).length;
  }
  return randomRankById[id];
}

function getProgress(id) {
  if (!PROGRESS[id]) {
    PROGRESS[id] = createDefaultProgress();
  }
  return PROGRESS[id];
}

function createDefaultProgress() {
  return {
    level: 0,
    lastAnsweredAt: 0,
    lastResult: null,
    correctCount: 0,
    wrongCount: 0,
    lastLevelChangeAt: 0
  };
}

function loadProgress() {
  const raw = loadJson(LS_PROGRESS, {});
  const migrated = {};

  for (const [id, value] of Object.entries(raw || {})) {
    migrated[id] = normalizeProgress(value);
  }

  try {
    localStorage.setItem(LS_PROGRESS, JSON.stringify(migrated));
  } catch {}

  return migrated;
}

function normalizeProgress(value) {
  if (!value || typeof value !== "object") {
    return createDefaultProgress();
  }

  if ("level" in value) {
    return {
      level: clampNumber(value.level, 0, MAX_LEVEL),
      lastAnsweredAt: Number(value.lastAnsweredAt) || 0,
      lastResult: normalizeResult(value.lastResult),
      correctCount: Math.max(0, Number(value.correctCount) || 0),
      wrongCount: Math.max(0, Number(value.wrongCount) || 0),
      lastLevelChangeAt: Number(value.lastLevelChangeAt) || 0
    };
  }

  const result = value.lastResult === "ok" ? "correct" : value.lastResult === "bad" ? "wrong" : null;
  const lastAnsweredAt = Number(value.lastAnswered) || 0;

  return {
    level: clampNumber(value.box, 0, MAX_LEVEL),
    lastAnsweredAt,
    lastResult: result,
    correctCount: result === "correct" ? 1 : 0,
    wrongCount: result === "wrong" ? 1 : 0,
    lastLevelChangeAt: lastAnsweredAt
  };
}

function normalizeResult(value) {
  return value === "correct" || value === "wrong" ? value : null;
}

function saveProgress() {
  saveJson(LS_PROGRESS, PROGRESS);
}

function statCard(label, value) {
  const el = document.createElement("div");
  el.className = "stat";
  el.innerHTML = `<div class="k">${escapeHtml(label)}</div><div class="v">${escapeHtml(value)}</div>`;
  return el;
}

function buildExplainPrompt(q) {
  const correct = (q.correct_letters || []).join(", ");
  const correctTexts = (q.correct || []).map(i => `${letter(i)}. ${q.answers_de[i]}`).join(" | ");
  const lines = [];
  lines.push("Du bist Fahrlehrer. Erklaere meinem Vater diese LKW-Theoriefrage SEHR einfach.");
  lines.push("1) Erklaere auf ARABISCH (kurz, klar, Bulletpoints).");
  lines.push("2) Dann eine kurze deutsche Erklaerung.");
  lines.push("3) Sag, warum die richtige Antwort richtig ist, und warum die anderen falsch sind.");
  lines.push("4) Zum Schluss: eine Merkhilfe (1 Satz) auf Arabisch.");
  lines.push("");
  lines.push(`Frage (DE): ${q.frage_de}`);
  const ar = getArabic(q);
  if ((ar.frage_ar || "").trim()) lines.push(`Frage (AR): ${ar.frage_ar}`);
  lines.push("");
  lines.push("Antworten:");
  q.answers_de.forEach((answer, i) => lines.push(`${letter(i)}. ${answer}`));
  if ((ar.answers_ar || []).some(x => (x || "").trim())) {
    lines.push("");
    lines.push("Antworten (AR):");
    (ar.answers_ar || []).forEach((answer, i) => {
      if (answer) lines.push(`${letter(i)}. ${answer}`);
    });
  }
  lines.push("");
  lines.push(`Richtig (DE): ${correctTexts || correct}`);
  return lines.join("\n");
}

function getArabic(q) {
  return AR_OVERRIDES[q.id] || { frage_ar: q.frage_ar || "", answers_ar: q.answers_ar || [] };
}

function levelLabel(level) {
  if (level === 0) return "neu oder unsicher";
  if (level === 1) return "einmal richtig";
  if (level === 2) return "im Aufbau";
  if (level === 3) return "schon recht stabil";
  if (level === 4) return "fast sicher";
  return "sicher";
}

function trimText(text, max) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1)}…`;
}

function clampNumber(value, min, max) {
  return Math.min(max, Math.max(min, Number(value) || 0));
}

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function letter(i) {
  return String.fromCharCode(65 + i);
}

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
}

function toast(msg) {
  const el = document.createElement("div");
  el.textContent = msg;
  el.style.position = "fixed";
  el.style.bottom = "16px";
  el.style.left = "50%";
  el.style.transform = "translateX(-50%)";
  el.style.background = "rgba(0,0,0,.78)";
  el.style.border = "1px solid rgba(255,255,255,.12)";
  el.style.padding = "10px 12px";
  el.style.borderRadius = "12px";
  el.style.color = "white";
  el.style.zIndex = 9999;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1200);
}

function escapeHtml(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
