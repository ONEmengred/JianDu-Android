'use strict';
/* 笺读 0.5.0 · 单词水平小测试（阶段 C）
   纯端上 3PL IRT 自适应引擎：c=0.25 固定，EAP 估计，Fisher 信息选题。
   状态只写本机 localStorage（jd.wordtest / jd.wordtest.cal），无账号、无云同步。
   暴露 window.WordTest 与 module.exports（供 node 单测）。 */
const WordTest = (() => {
  const STATE_KEY = 'jd.wordtest';
  const CAL_KEY = 'jd.wordtest.cal';
  const C = 0.25;
  const GRID_MIN = -4, GRID_MAX = 4, GRID_STEP = 0.05;
  const MAX_QUESTIONS = 30;
  const SE_STOP = 0.3;
  const MIN_REAL_FOR_EARLY_STOP = 6;
  const PSEUDO_POSITIONS = [4, 10, 17, 24];
  const A_MIN = 0.6, A_MAX = 2.4, B_MIN = -3.5, B_MAX = 3.5;
  const THETA_MIN = -3.5, THETA_MAX = 3.5;
  const LOOKUP_STEP = 0.015, LOOKUP_MIN = -0.3;
  const FEEDBACK_DELTA = { easy: 0.12, just: 0, hard: -0.12 };
  const FEEDBACK_LIMIT = 0.6;
  const STAR_OFFSET_PER_THETA = 0.35, STAR_OFFSET_MAX = 0.7;
  const LEVEL_CUTS = [15, 32, 52, 60];
  const PRIORS = Object.freeze({
    cet4: Object.freeze({ label: '四级', mu: -0.7, sd: 1.0, desc: '大学英语四级' }),
    cet6: Object.freeze({ label: '六级', mu: 0.1, sd: 1.0, desc: '大学英语六级' }),
    kaoyan: Object.freeze({ label: '考研', mu: 0.5, sd: 1.0, desc: '考研英语' })
  });

  const GRID = [];
  for (let x = GRID_MIN; x <= GRID_MAX + 1e-9; x += GRID_STEP) GRID.push(Math.round(x * 100) / 100);

  function clamp(x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; }
  function round(x, n) { const m = Math.pow(10, n == null ? 2 : n); return Math.round(x * m) / m; }
  function sigmoid(x) {
    if (x >= 0) { const e = Math.exp(-x); return 1 / (1 + e); }
    const e = Math.exp(x); return e / (1 + e);
  }
  function prob(theta, a, b, c) {
    const cc = c == null ? C : c;
    return cc + (1 - cc) * sigmoid(a * (theta - b));
  }
  /* 3PL Fisher 信息：a² · ((P-c)/(1-c))² · (1-P)/P */
  function fisher(theta, a, b, c) {
    const cc = c == null ? C : c;
    const P = prob(theta, a, b, cc);
    if (P <= cc + 1e-9 || P >= 1 - 1e-9) return 0;
    const t = (P - cc) / (1 - cc);
    return a * a * t * t * (1 - P) / P;
  }

  /* ---- 本地存储（失败时静默降级，不影响测试流程） ---- */
  function storeGet(key) {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return null;
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function storeSet(key, val) {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return false;
      localStorage.setItem(key, JSON.stringify(val)); return true;
    } catch (e) { return false; }
  }
  function notify() {
    try {
      if (typeof window !== 'undefined' && window.dispatchEvent && typeof Event === 'function') window.dispatchEvent(new Event('wordtestchange'));
    } catch (e) { /* ignore */ }
  }

  /* ---- 题库 ---- */
  let bankCache = null;
  function normalizeBank(raw) {
    if (!raw || typeof raw !== 'object') return null;
    let items = null;
    if (raw.bank && Array.isArray(raw.bank.items)) items = raw.bank.items;
    else if (Array.isArray(raw.items)) items = raw.items;
    else if (Array.isArray(raw)) items = raw;
    if (!items) return null;
    const cleaned = [];
    const real = [], pseudo = [];
    for (const r of items) {
      if (!r || typeof r !== 'object') continue;
      const isPseudo = r.pseudo === true || Number(r.answer) === -1;
      const options = Array.isArray(r.options) ? r.options.map(String) : null;
      if (isPseudo) {
        const o = options && options.length === 4 ? options : ['（无此词）', '（无此词）', '（无此词）', '（无此词）'];
        const it = { id: String(r.id || ('p' + cleaned.length)), word: String(r.word || ''), options: o, answer: -1, pseudo: true, a: 1, b: clamp(Number.isFinite(Number(r.b)) ? Number(r.b) : 0, B_MIN, B_MAX) };
        cleaned.push(it); pseudo.push(it); continue;
      }
      if (!options || options.length !== 4) continue;
      const ans = Number(r.answer);
      if (!Number.isInteger(ans) || ans < 0 || ans > 3) continue;
      const a = Number(r.a), b = Number(r.b);
      if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
      const it = { id: String(r.id || ('w' + cleaned.length)), word: String(r.word || ''), options, answer: ans, a: clamp(a, A_MIN, A_MAX), b: clamp(b, B_MIN, B_MAX), pseudo: false };
      cleaned.push(it); real.push(it);
    }
    return { items: cleaned, real, pseudo };
  }
  function bank() {
    if (bankCache) return bankCache;
    let raw = null;
    if (typeof window !== 'undefined' && window.WORDBANK) {
      const w = window.WORDBANK;
      raw = (w.bank && Array.isArray(w.bank.items)) ? w.bank : (Array.isArray(w.items) ? w : (Array.isArray(w) ? { items: w } : null));
    }
    if (raw) bankCache = normalizeBank(raw);
    return bankCache;
  }
  function installBank(raw) { bankCache = normalizeBank(raw); return bankCache; }
  let bankLoading = null;
  function loadBank() {
    const b = bank();
    if (b && b.items.length) return Promise.resolve(b);
    if (bankLoading) return bankLoading;
    if (typeof document === 'undefined') return Promise.reject(new Error('题库 wordbank.js 尚未加载'));
    bankLoading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'wordbank.js';
      s.onload = () => { const bb = bank(); if (bb && bb.items.length) resolve(bb); else { bankLoading = null; reject(new Error('题库为空或格式不正确')); } };
      s.onerror = () => { bankLoading = null; reject(new Error('题库加载失败')); };
      (document.head || document.documentElement).appendChild(s);
    });
    return bankLoading;
  }

  /* ---- 端上区分度校准：a 从先验出发，按 3PL 对数似然梯度小步更新并带向先验收缩 ---- */
  function readCal() {
    const c = storeGet(CAL_KEY);
    if (!c || typeof c !== 'object' || !c.items || typeof c.items !== 'object') return { items: {} };
    return c;
  }
  function params(item) {
    if (!item) return { a: 1, b: 0 };
    if (item.pseudo) return { a: 1, b: item.b };
    const cal = readCal();
    const e = cal.items[item.id];
    const a = e && Number.isFinite(e.a) ? clamp(e.a, A_MIN, A_MAX) : item.a;
    return { a, b: item.b };
  }
  function calibrate(item, correct, theta, weight) {
    if (!item || item.pseudo) return 0;
    const cal = readCal();
    const cur = cal.items[item.id] || { a: item.a, n: 0 };
    const a0 = clamp(Number.isFinite(cur.a) ? cur.a : item.a, A_MIN, A_MAX);
    const sig = sigmoid(a0 * (theta - item.b));
    const P = C + (1 - C) * sig;
    const dpda = (1 - C) * sig * (1 - sig) * (theta - item.b);
    let g = correct ? dpda / Math.max(P, 1e-6) : -dpda / Math.max(1 - P, 1e-6);
    const n = (Number(cur.n) || 0) + 1;
    const lr = 0.03 / (1 + 0.03 * n);
    let a = a0 + lr * g * weight - 0.01 * (a0 - item.a);
    a = clamp(a, A_MIN, A_MAX);
    cal.items[item.id] = { a: Math.round(a * 1000) / 1000, n };
    const keys = Object.keys(cal.items);
    if (keys.length > 2500) {
      keys.sort((x, y) => (cal.items[y].n || 0) - (cal.items[x].n || 0));
      for (const k of keys.slice(2000)) delete cal.items[k];
    }
    storeSet(CAL_KEY, cal);
    return cal.items[item.id].a;
  }

  /* ---- 反应时权重：只对答对的题加权；≤3000ms 权重 1，≥8000ms 权重 0.55 ---- */
  function rtWeight(ms) {
    const t = Number(ms);
    if (!Number.isFinite(t) || t <= 0) return 1;
    if (t <= 3000) return 1;
    if (t >= 8000) return 0.55;
    return 1 - 0.45 * (t - 3000) / 5000;
  }

  /* ---- 后验（EAP） ---- */
  function eap(logPost, mu, sd) {
    let max = -Infinity;
    for (let i = 0; i < GRID.length; i++) if (logPost[i] > max) max = logPost[i];
    let Z = 0, M = 0, M2 = 0;
    for (let i = 0; i < GRID.length; i++) {
      const w = Math.exp(logPost[i] - max);
      const t = GRID[i];
      Z += w; M += w * t; M2 += w * t * t;
    }
    const mean = M / Z;
    const v = Math.max(1e-9, M2 / Z - mean * mean);
    return { theta: mean, se: Math.sqrt(v) };
  }

  /* ---- 状态读写 ---- */
  function defaultState() {
    return { version: 1, done: false, introSeen: false, prior: null, thetaTest: null, theta: null, se: null, testedAt: 0, real: 0, total: 0, pseudoAsked: 0, pseudoWrong: 0, guess: false, shiftLookup: 0, shiftFeedback: 0, history: [] };
  }
  function state() {
    const s = storeGet(STATE_KEY);
    if (!s || typeof s !== 'object') return defaultState();
    return Object.assign(defaultState(), s);
  }
  function saveState(s) { return storeSet(STATE_KEY, s); }
  function hasResult() { return !!state().done; }

  function levelFor(score) {
    let lv = 1;
    for (const cut of LEVEL_CUTS) if (score >= cut) lv++;
    return lv;
  }
  function starPosition(score) {
    const s = clamp(Number(score) || 0, 0, 100);
    if (s < 15) return 1 + s / 15;
    if (s < 32) return 2 + (s - 15) / 17;
    if (s < 52) return 3 + (s - 32) / 20;
    if (s < 60) return 4 + (s - 52) / 8;
    return 5 + (s - 60) / 40;
  }
  function inverseStar(r) {
    const x = clamp(Number(r) || 1, 1, 6);
    if (x < 2) return (x - 1) * 15;
    if (x < 3) return 15 + (x - 2) * 17;
    if (x < 4) return 32 + (x - 3) * 20;
    if (x < 5) return 52 + (x - 4) * 8;
    return 60 + (x - 5) * 40;
  }
  function currentTheta() {
    const s = state();
    return s.done && Number.isFinite(s.theta) ? s.theta : 0;
  }
  /* 选篇推荐目标星级带：θ 每 +1 → 目标 +0.6 星，夹在 1.5–4.5 星；带 = ±0.7 星 */
  function targetLevel(theta) {
    const th = Number.isFinite(theta) ? theta : currentTheta();
    return round(clamp(3 + 0.6 * th, 1.5, 4.5), 1);
  }
  function recommendBand(theta) {
    const t = targetLevel(theta);
    const band = 0.7;
    return { target: t, band, low: round(Math.max(1, t - band), 1), high: round(Math.min(5, t + band), 1) };
  }
  /* 文章难度偏移：Δ星 = -0.35·θ，夹在 ±0.7 星 */
  function starOffset(theta) {
    const th = Number.isFinite(theta) ? theta : currentTheta();
    return round(clamp(-STAR_OFFSET_PER_THETA * th, -STAR_OFFSET_MAX, STAR_OFFSET_MAX), 2) || 0;
  }
  /* 连续星级 → 分数：用于查询 getDiff / 个性化叠加，然后反解回分数 */
  function personalize(diff) {
    if (!diff || typeof diff !== 'object') return diff;
    const st = state();
    if (!st.done) return diff;
    const base = Number(diff.score);
    if (!Number.isFinite(base)) return diff;
    const th = Number.isFinite(st.theta) ? st.theta : 0;
    const r = starPosition(base) + starOffset(th);
    let score = inverseStar(clamp(r, 1, 6));
    score = Math.round(clamp(score, 0, 100) * 10) / 10;
    return Object.assign({}, diff, { score, level: levelFor(score), baseScore: base, personalized: true });
  }
  /* 给阶段 A 预留的 Difficulty 校准入口：以基准分得到 {offset, weight}，让最终分落在个性化目标分 */
  function difficultyOptions(baseScore) {
    const st = state();
    if (!st.done) return {};
    const base = Number(baseScore);
    if (!Number.isFinite(base)) return {};
    const th = Number.isFinite(st.theta) ? st.theta : 0;
    const sTarget = clamp(inverseStar(clamp(starPosition(base) + starOffset(th), 1, 6)), 0, 100);
    const weight = 0.5;
    const offset = round(clamp((sTarget - base) / weight, -50, 50), 2);
    return { offset, weight };
  }

  function enrich(st) {
    if (!st || !st.done) return null;
    const theta = Number.isFinite(st.theta) ? st.theta : 0;
    const out = Object.assign({}, st);
    out.targetLevel = targetLevel(theta);
    out.offsetStars = starOffset(theta);
    out.band = recommendBand(theta);
    out.theta = theta;
    return out;
  }
  function result() { return enrich(state()); }
  function history() { const s = state(); return Array.isArray(s.history) ? s.history.slice() : []; }

  /* ---- 会话 ---- */
  let session = null;

  function chooseNext() {
    const b = bank();
    if (!b || !session) return null;
    const number = session.asked.length + 1;
    if (number > MAX_QUESTIONS) return null;
    if (PSEUDO_POSITIONS.indexOf(number) >= 0) {
      let best = null, bd = Infinity;
      for (const it of b.pseudo) {
        if (session.used[it.id]) continue;
        const d = Math.abs((Number.isFinite(it.b) ? it.b : 0) - session.theta);
        if (d < bd) { bd = d; best = it; }
      }
      if (best) { session.used[best.id] = true; return { item: best, pseudo: true }; }
    }
    let best = null, bi = -1;
    const th = session.theta;
    for (const it of b.real) {
      if (session.used[it.id]) continue;
      const p = params(it);
      const info = fisher(th, p.a, p.b);
      if (info > bi) { bi = info; best = it; }
    }
    if (best) { session.used[best.id] = true; return { item: best, pseudo: false }; }
    for (const it of b.pseudo) {
      if (session.used[it.id]) continue;
      session.used[it.id] = true;
      return { item: it, pseudo: true };
    }
    return null;
  }

  function question() {
    if (!session || session.done || !session.current) return null;
    const cur = session.current;
    return {
      number: session.asked.length + 1,
      total: MAX_QUESTIONS,
      answered: session.asked.length,
      word: cur.item.word,
      options: cur.item.options.slice(),
      pseudo: !!cur.pseudo,
      prior: PRIORS[session.prior],
      theta: round(session.theta, 3),
      se: round(session.se, 3)
    };
  }
  function current() { return question(); }
  function progress() {
    if (!session) return null;
    return {
      answered: session.asked.length,
      total: MAX_QUESTIONS,
      number: session.asked.length + 1,
      theta: round(session.theta, 3),
      se: round(session.se, 3),
      prior: session.prior,
      real: session.realCount,
      pseudoAsked: session.pseudoAsked,
      pseudoWrong: session.pseudoWrong,
      done: !!session.done
    };
  }

  function finish() {
    const s = session;
    if (!s) return result();
    let theta = s.theta, se = s.se;
    const guess = s.pseudoAsked >= 2 && s.pseudoWrong / Math.max(1, s.pseudoAsked) >= 0.5;
    if (guess) {
      theta = s.mu + (theta - s.mu) * 0.5;
      se = Math.min(1.5, se + 0.3);
    }
    theta = round(clamp(theta, THETA_MIN, THETA_MAX), 3);
    se = round(Math.max(0.1, se), 3);
    const st = state();
    const prevHist = Array.isArray(st.history) ? st.history.slice() : [];
    const rec = {
      version: 1, done: true, introSeen: true,
      prior: s.prior,
      thetaTest: theta, theta: theta, se: se,
      testedAt: Date.now(),
      real: s.realCount, total: s.asked.length,
      pseudoAsked: s.pseudoAsked, pseudoWrong: s.pseudoWrong, guess: guess,
      shiftLookup: 0, shiftFeedback: 0
    };
    const entry = { at: rec.testedAt, prior: rec.prior, theta: rec.thetaTest, se: rec.se, real: rec.real, total: rec.total, guess: rec.guess };
    rec.history = [entry].concat(prevHist).slice(0, 10);
    saveState(rec);
    s.done = true; s.result = enrich(rec);
    notify();
    return s.result;
  }

  function start(priorKey) {
    const key = PRIORS[priorKey] ? priorKey : 'cet6';
    const b = bank();
    if (!b || !b.items.length) throw new Error('题库尚未加载');
    const prior = PRIORS[key];
    const logPost = GRID.map(t => -0.5 * Math.pow((t - prior.mu) / prior.sd, 2));
    session = {
      prior: key, mu: prior.mu, sd: prior.sd, logPost: logPost,
      asked: [], used: {}, realCount: 0, pseudoAsked: 0, pseudoWrong: 0,
      theta: prior.mu, se: prior.sd, current: null, done: false, result: null, startedAt: Date.now()
    };
    session.current = chooseNext();
    if (!session.current) return { done: true, result: finish() };
    return { done: false, question: question() };
  }

  function answer(choice, elapsedMs) {
    if (!session) return { done: true, result: result() };
    if (session.done) return { done: true, result: session.result || result() };
    const cur = session.current;
    if (!cur) { finish(); return { done: true, result: session.result || result() }; }
    const rtBits = Number(elapsedMs);
    const rt = Number.isFinite(rtBits) ? Math.max(0, rtBits) : 0;
    if (cur.pseudo) {
      session.pseudoAsked += 1;
      const honest = Number(choice) < 0;
      if (!honest) session.pseudoWrong += 1;
      session.asked.push({ id: cur.item.id, pseudo: true, correct: honest, rt: rt, weight: 0 });
    } else {
      const idx = Number(choice);
      const guessIdx = (idx === 0 || idx === 1 || idx === 2 || idx === 3) ? idx : -1;
      const correct = guessIdx === cur.item.answer;
      const weight = correct ? rtWeight(rt) : 1;
      const p = params(cur.item);
      for (let i = 0; i < GRID.length; i++) {
        const pr = prob(GRID[i], p.a, p.b);
        const v = correct ? pr : 1 - pr;
        session.logPost[i] += weight * Math.log(Math.max(v, 1e-12));
      }
      const est = eap(session.logPost);
      session.theta = est.theta;
      session.se = est.se;
      session.realCount += 1;
      calibrate(cur.item, correct, session.theta, weight);
      session.asked.push({ id: cur.item.id, pseudo: false, correct: correct, rt: rt, weight: weight });
    }
    const asked = session.asked.length;
    const shouldStop = asked >= MAX_QUESTIONS || (session.realCount >= MIN_REAL_FOR_EARLY_STOP && session.se < SE_STOP);
    if (shouldStop) { finish(); return { done: true, result: session.result || result() }; }
    session.current = chooseNext();
    if (!session.current) { finish(); return { done: true, result: session.result || result() }; }
    return { done: false, question: question() };
  }

  /* ---- 测试结果只存端上；查词/读后反馈在基础上做微调 ---- */
  function applyShift(st) {
    if (!st.done) return st;
    const base = clamp(Number.isFinite(Number(st.thetaTest)) ? Number(st.thetaTest) : 0, THETA_MIN, THETA_MAX);
    const sl = clamp(Number.isFinite(Number(st.shiftLookup)) ? Number(st.shiftLookup) : 0, LOOKUP_MIN, 0);
    const sf = clamp(Number.isFinite(Number(st.shiftFeedback)) ? Number(st.shiftFeedback) : 0, -FEEDBACK_LIMIT, FEEDBACK_LIMIT);
    st.shiftLookup = round(sl, 3);
    st.shiftFeedback = round(sf, 3);
    st.theta = round(clamp(base + sl + sf, THETA_MIN, THETA_MAX), 3);
    return st;
  }
  function recordLookup(word) {
    const st = state();
    if (!st.done) return false;
    const w = String(word == null ? '' : word).trim();
    if (!w) return false;
    st.shiftLookup = clamp((Number(st.shiftLookup) || 0) - LOOKUP_STEP, LOOKUP_MIN, 0);
    applyShift(st);
    saveState(st);
    notify();
    return true;
  }
  function recordFeedback(kind) {
    const st = state();
    if (!st.done) return false;
    if (!Object.prototype.hasOwnProperty.call(FEEDBACK_DELTA, kind)) return false;
    st.shiftFeedback = clamp((Number(st.shiftFeedback) || 0) + FEEDBACK_DELTA[kind], -FEEDBACK_LIMIT, FEEDBACK_LIMIT);
    applyShift(st);
    saveState(st);
    notify();
    return true;
  }

  function introSeen() { return !!state().introSeen; }
  function markIntroSeen() {
    const st = state();
    if (!st.introSeen) { st.introSeen = true; saveState(st); }
    return true;
  }
  function forget() {
    session = null;
    try { if (typeof localStorage !== 'undefined' && localStorage) { localStorage.removeItem(STATE_KEY); localStorage.removeItem(CAL_KEY); } } catch (e) { /* ignore */ }
  }

  return {
    STATE_KEY: STATE_KEY, CAL_KEY: CAL_KEY,
    PRIORS: PRIORS, CUTS: LEVEL_CUTS,
    MAX_QUESTIONS: MAX_QUESTIONS, SE_STOP: SE_STOP, PSEUDO_POSITIONS: PSEUDO_POSITIONS,
    GRID: GRID, A_MIN: A_MIN, A_MAX: A_MAX, B_MIN: B_MIN, B_MAX: B_MAX,
    LOOKUP_STEP: LOOKUP_STEP, LOOKUP_MIN: LOOKUP_MIN, FEEDBACK_LIMIT: FEEDBACK_LIMIT,
    STAR_OFFSET_MAX: STAR_OFFSET_MAX,
    prob: prob, fisher: fisher, eap: eap, rtWeight: rtWeight,
    params: params, readCal: readCal,
    bank: bank, loadBank: loadBank, installBank: installBank,
    start: start, answer: answer, current: current, question: question, progress: progress,
    state: state, result: result, hasResult: hasResult, history: history, forget: forget,
    targetLevel: targetLevel, recommendBand: recommendBand, starOffset: starOffset,
    starPosition: starPosition, inverseStar: inverseStar, personalize: personalize,
    difficultyOptions: difficultyOptions, levelFor: levelFor,
    recordLookup: recordLookup, recordFeedback: recordFeedback,
    introSeen: introSeen, markIntroSeen: markIntroSeen
  };
})();
if (typeof window !== 'undefined') window.WordTest = WordTest;
if (typeof module !== 'undefined' && module.exports) module.exports = WordTest;
