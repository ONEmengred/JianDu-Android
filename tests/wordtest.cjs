'use strict';
// 笺读 0.5.x · 单词水平小测（wordtest.js）、个性化难度与题库（web/wordbank.js）单测。
// 引擎部分是纯 Node 测试（含 0.5.x 难度调优的典型四级用户模拟、进度保留 API）；UI 流程用 Chromium 打开 web/index.html 验证。
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const { launch } = require('./imports.cjs');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

function fakeStorage() {
  const map = new Map();
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k),
    clear: () => map.clear(),
    _map: map
  };
}

let total = 0, passed = 0;
async function test(name, fn) {
  total++;
  try { await fn(); passed++; console.log('PASS ' + name); }
  catch (e) { console.error('FAIL ' + name + ': ' + (e && e.stack || e)); throw e; }
}

function loadBankFile() {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(read('web/wordbank.js'), ctx);
  return ctx.window.WORDBANK || ctx.WORDBANK;
}

async function run() {
  // ---- 引擎（Node）----
  global.localStorage = fakeStorage();
  const W = require(path.join(root, 'web/wordtest.js'));
  const rawBank = loadBankFile();
  assert.ok(rawBank, 'wordbank.js 暴露 WORDBANK');

  await test('bank: >=480 real items, pseudo items, 4 distinct options, calibrated a/b within bounds', () => {
    const b = W.installBank(rawBank);
    assert.ok(b && b.items.length, 'bank normalized');
    assert.equal(b.real.length, 480, `real items ${b.real.length} != 480`);
    assert.equal(b.pseudo.length, 60, `pseudo items ${b.pseudo.length} != 60`);
    const realWords = new Set();
    for (const it of b.real) {
      assert.equal(it.options.length, 4, it.id + ' 4 options');
      assert.equal(new Set(it.options).size, 4, it.id + ' options distinct');
      assert.ok(Number.isInteger(it.answer) && it.answer >= 0 && it.answer <= 3, it.id + ' answer 0..3');
      assert.ok(it.word && it.word.length >= 2, it.id + ' word');
      assert.ok(it.a >= W.A_MIN && it.a <= W.A_MAX, it.id + ' a within bounds');
      assert.ok(it.b >= W.B_MIN && it.b <= W.B_MAX, it.id + ' b within bounds');
      assert.ok(!realWords.has(it.word), 'duplicate real word ' + it.word);
      realWords.add(it.word);
      assert.ok(it.options[it.answer] && it.options[it.answer] !== '（无此词）', it.id + ' answer text');
    }
    for (const it of b.pseudo) {
      assert.equal(it.pseudo, true, 'pseudo flag');
      assert.equal(it.answer, -1, 'pseudo answer is -1');
      assert.equal(it.options.length, 4, 'pseudo 4 options');
    }
    // b 参数按难度铺开，不是一档常数
    const bs = b.real.map(x => x.b);
    assert.ok(Math.max(...bs) - Math.min(...bs) > 3, 'b spread across difficulty');
    assert.ok(b.real.some(x => x.b < -1) && b.real.some(x => x.b > 1), 'b covers low & high');
  });

  const BANK = W.bank();
  const byWord = new Map(BANK.real.map(x => [x.word, x]));

  function play(prior, correct, opts) {
    opts = opts || {};
    W.forget();
    W.installBank(rawBank);
    let r = W.start(prior);
    assert.equal(r.done, false, 'start returns first question');
    let q = r.question, asked = [], pseudoNumbers = [];
    for (let step = 0; step < 40 && !r.done; step++) {
      q = r.question;
      assert.ok(q.number >= 1 && q.number <= W.MAX_QUESTIONS, 'question number within max');
      asked.push(q.word);
      if (q.pseudo) pseudoNumbers.push(q.number);
      let choice;
      if (q.pseudo) choice = correct ? -1 : 0;
      else {
        const it = byWord.get(q.word);
        assert.ok(it, 'question word is in bank: ' + q.word);
        choice = correct ? it.answer : (it.answer + 1) % 4;
      }
      r = W.answer(choice, 2000);
      if (!r.done) assert.ok(r.question && r.question.word, 'next question present');
    }
    assert.equal(r.done, true, 'session finishes within 30 questions');
    assert.ok(asked.length <= W.MAX_QUESTIONS, 'asked ' + asked.length + ' <= MAX_QUESTIONS');
    assert.equal(new Set(asked).size, asked.length, 'no repeated question in one session');
    const res = W.result();
    assert.ok(res && res.done, 'result saved');
    assert.equal(res.total, asked.length, 'result total equals asked count');
    return { res, asked, pseudoNumbers, firstWord: asked[0] };
  }

  await test('adaptive flow: all-correct run yields a high-ability result within bounds', () => {
    const { res, pseudoNumbers } = play('cet6', true);
    assert.ok(res.real >= 6, 'at least 6 real items asked');
    assert.ok(res.theta >= -3.5 && res.theta <= 3.5, 'theta bounded');
    assert.ok(res.se >= 0.1, 'se positive');
    assert.ok(res.targetLevel >= 1.5 && res.targetLevel <= 4.5, 'target level band');
    assert.ok(Math.abs(res.offsetStars) <= 0.7 + 1e-9, 'offset bounded');
    assert.ok(res.band && res.band.low >= 1 && res.band.high <= 5 && res.band.low <= res.targetLevel && res.targetLevel <= res.band.high, 'band');
    assert.ok(res.theta >= 0, 'all correct theta >= 0, got ' + res.theta);
    for (const n of pseudoNumbers) assert.ok(W.PSEUDO_POSITIONS.includes(n), 'pseudo only at fixed positions: ' + n);
    assert.equal(W.hasResult(), true, 'hasResult after finish');
  });

  await test('adaptive flow: all-wrong run is lower than all-correct run', () => {
    const hi = play('cet6', true).res;
    const lo = play('cet6', false).res;
    assert.ok(lo.theta < hi.theta, `low theta ${lo.theta} < high theta ${hi.theta}`);
    assert.ok(lo.targetLevel <= hi.targetLevel, 'low target <= high target');
    assert.ok(lo.offsetStars >= hi.offsetStars, 'low offset (easier) >= high offset');
    assert.ok(lo.pseudoAsked >= 1 && lo.pseudoWrong === lo.pseudoAsked, 'dishonest run answers every pseudo as "known" (wrong)');
  });

  await test('adaptive flow: pseudo positions fixed and dishonest answers flagged as guessing', () => {
    const { res, pseudoNumbers } = play('cet4', false);
    assert.ok(pseudoNumbers.length >= 1, 'pseudo items asked');
    assert.deepEqual(pseudoNumbers, W.PSEUDO_POSITIONS.filter(n => n <= res.total), 'pseudo positions');
    assert.equal(res.pseudoAsked, pseudoNumbers.length, 'pseudoAsked count');
    assert.equal(res.pseudoWrong, pseudoNumbers.length, 'all pseudo answered as "known" => wrong');
    assert.equal(res.guess, res.pseudoAsked >= 2 && res.pseudoWrong / Math.max(1, res.pseudoAsked) >= 0.5, 'guess flag follows pseudo rule');
  });

  await test('prior affects first question and low/high priors order theta consistently', () => {
    const a = play('cet4', false);
    const k = play('kaoyan', false);
    assert.ok(a.res.theta <= k.res.theta, `cet4 theta ${a.res.theta} <= kaoyan theta ${k.res.theta}`);
    const a2 = play('cet4', true);
    const k2 = play('kaoyan', true);
    assert.ok(a2.res.theta <= k2.res.theta, 'high prior stays >= with correct answers');
    // 不同先验在同一答题策略下的结果不应完全相等
    assert.notEqual(a.res.theta, k.res.theta, 'priors produce different estimates');
  });

  await test('target band, star offset and personalize formulas with clamps', () => {
    assert.equal(W.targetLevel(0), 3, 'theta 0 => 3 stars');
    assert.equal(W.targetLevel(9), 4.5, 'upper clamp');
    assert.equal(W.targetLevel(-9), 1.5, 'lower clamp');
    assert.equal(W.targetLevel(1), 3.6, 'theta 1 => 3.6');
    assert.deepEqual(W.recommendBand(0), { target: 3, band: 0.7, low: 2.3, high: 3.7 });
    assert.equal(W.starOffset(0), 0, 'no offset at theta 0');
    assert.equal(W.starOffset(2), -0.7, 'easy at theta 2 (clamped)');
    assert.equal(W.starOffset(-2), 0.7, 'harder at theta -2 (clamped)');
    assert.equal(W.starOffset(1), -0.35, 'theta 1 => -0.35 star');
    for (let th = -5; th <= 5; th += 0.25) {
      assert.ok(Math.abs(W.starOffset(th)) <= 0.7 + 1e-9, 'offset bound at theta ' + th);
      const tl = W.targetLevel(th);
      assert.ok(tl >= 1.5 && tl <= 4.5, 'target bound at theta ' + th);
    }
    // starPosition / inverseStar round-trip
    for (const s of [0, 10, 15, 24, 32, 40, 52, 56, 60, 75, 100]) {
      assert.ok(Math.abs(W.inverseStar(W.starPosition(s)) - s) < 1e-6, 'roundtrip score ' + s);
    }
    assert.equal(W.levelFor(0), 1); assert.equal(W.levelFor(15), 2); assert.equal(W.levelFor(32), 3);
    assert.equal(W.levelFor(52), 4); assert.equal(W.levelFor(60), 5); assert.equal(W.levelFor(100), 5);
  });

  await test('personalize: no result => unchanged; high theta lowers difficulty, low theta raises it, bounded', () => {
    const diff = { score: 50, level: 3, estimated: false, dims: { vocab: 40, syntax: 55, discourse: 45 } };
    W.forget();
    assert.deepEqual(W.personalize(diff), diff, 'without result unchanged');
    const store = global.localStorage;
    // theta=2 => -0.7 star
    store.setItem('jd.wordtest', JSON.stringify({ version: 1, done: true, theta: 2, thetaTest: 2, se: 0.4, shiftLookup: 0, shiftFeedback: 0 }));
    const easy = W.personalize(diff);
    assert.equal(easy.personalized, true, 'marked personalized');
    assert.equal(easy.baseScore, 50, 'baseScore kept');
    assert.ok(easy.score < 50, `high theta lowers score (${easy.score} < 50)`);
    assert.ok(easy.level <= 3, 'level does not increase for easy reader');
    // theta=-2 => +0.7 star
    store.setItem('jd.wordtest', JSON.stringify({ version: 1, done: true, theta: -2, thetaTest: -2, se: 0.4, shiftLookup: 0, shiftFeedback: 0 }));
    const hard = W.personalize(diff);
    assert.ok(hard.score > 50, `low theta raises score (${hard.score} > 50)`);
    assert.ok(hard.level >= 3, 'level does not decrease for hard reader');
    // bounded for extreme theta
    for (const th of [-3.5, 3.5]) {
      store.setItem('jd.wordtest', JSON.stringify({ version: 1, done: true, theta: th, se: 0.4, shiftLookup: 0, shiftFeedback: 0 }));
      const p = W.personalize(diff);
      const changed = Math.abs(p.score - 50);
      // ±0.7 星在 32–52 分（20 分/星）这一段恰好是 ±14 分
      assert.ok(changed <= 14 + 1e-9, `bounded shift at theta ${th}: ${changed}`);
    }
    // invalid input passthrough
    store.setItem('jd.wordtest', JSON.stringify({ version: 1, done: true, theta: 1, se: 0.4 }));
    assert.equal(W.personalize(null), null);
    assert.deepEqual(W.personalize({ level: 3 }), { level: 3 }, 'no numeric score => unchanged');
    W.forget();
  });

  await test('recordLookup / recordFeedback: require a result, shift theta in bounded directions', () => {
    W.forget();
    assert.equal(W.recordLookup('bank'), false, 'lookup ignored before test');
    assert.equal(W.recordFeedback('easy'), false, 'feedback ignored before test');
    global.localStorage.setItem('jd.wordtest', JSON.stringify({ version: 1, done: true, theta: 0, thetaTest: 0, se: 0.5, shiftLookup: 0, shiftFeedback: 0 }));
    assert.equal(W.recordLookup('bank'), true);
    let st = W.state();
    assert.ok(st.shiftLookup < 0 && st.shiftLookup >= -0.3, 'lookup shift negative, bounded');
    assert.ok(st.theta < 0, 'theta lowered by lookup');
    const before = st.theta;
    for (let i = 0; i < 100; i++) W.recordLookup('w' + i);
    st = W.state();
    assert.ok(st.shiftLookup >= -0.3 - 1e-9, 'lookup shift floor at -0.3');
    assert.equal(st.shiftLookup, -0.3, 'clamped at floor');
    assert.ok(st.theta < before, 'lookup shifts accumulate');
    // feedback: easy raises theta, hard lowers it
    const t0 = W.state().theta;
    assert.equal(W.recordFeedback('easy'), true);
    const t1 = W.state().theta;
    assert.ok(t1 > t0, 'easy raises theta');
    assert.equal(W.recordFeedback('just'), true);
    assert.equal(W.state().theta, t1, 'just keeps theta');
    assert.equal(W.recordFeedback('hard'), true);
    assert.ok(W.state().theta < t1, 'hard lowers theta');
    for (let i = 0; i < 50; i++) W.recordFeedback('easy');
    st = W.state();
    assert.ok(st.shiftFeedback <= 0.6 + 1e-9, 'feedback shift capped at +0.6');
    assert.equal(st.shiftFeedback, 0.6, 'clamped at +0.6');
    for (let i = 0; i < 100; i++) W.recordFeedback('hard');
    st = W.state();
    assert.ok(st.shiftFeedback >= -0.6 - 1e-9, 'feedback shift floor at -0.6');
    assert.equal(st.shiftFeedback, -0.6, 'clamped at -0.6');
    assert.equal(W.recordFeedback('bogus'), false, 'unknown feedback kind ignored');
    // lookup word substring / empty rejects
    global.localStorage.setItem('jd.wordtest', JSON.stringify({ version: 1, done: true, theta: 0, thetaTest: 0, se: 0.5, shiftLookup: 0, shiftFeedback: 0 }));
    assert.equal(W.recordLookup(''), false, 'empty word ignored');
    // theta stays within THETA bounds after both shifts
    for (const kind of ['hard', 'easy']) for (let i = 0; i < 50; i++) W.recordFeedback(kind);
    st = W.state();
    assert.ok(st.theta >= -3.5 && st.theta <= 3.5, 'theta bounded after feedback: ' + st.theta);
    W.forget();
  });

  await test('forget clears both local records; introSeen/markIntroSeen persists', () => {
    global.localStorage.setItem('jd.wordtest', JSON.stringify({ version: 1, done: true, theta: 1, thetaTest: 1, se: 0.4 }));
    global.localStorage.setItem('jd.wordtest.cal', JSON.stringify({ items: { w1: { a: 1.2, n: 3 } } }));
    W.forget();
    assert.equal(global.localStorage.getItem('jd.wordtest'), null, 'state removed');
    assert.equal(global.localStorage.getItem('jd.wordtest.cal'), null, 'cal removed');
    assert.equal(W.hasResult(), false, 'no result after forget');
    assert.equal(W.introSeen(), false, 'introSeen reset after forget');
    W.markIntroSeen();
    assert.equal(W.introSeen(), true, 'introSeen persisted');
  });

  await test('engine is offline only: no fetch/XHR/WebSocket in wordtest.js or wordbank.js', () => {
    for (const f of ['web/wordtest.js', 'web/wordbank.js']) {
      const src = read(f);
      assert.ok(!/\bfetch\s*\(/.test(src), f + ': no fetch');
      assert.ok(!/XMLHttpRequest/.test(src), f + ': no XMLHttpRequest');
      assert.ok(!/WebSocket/.test(src), f + ': no WebSocket');
      // 只检查可执行代码：源码/许可署名的整行 `//` 注释与块注释里的链接不算远程字面量
      const code = src.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
      assert.ok(!/https?:\/\//.test(code), f + ': no remote URL literals');
    }
  });

  await test('engine writes only local keys jd.wordtest / jd.wordtest.cal / jd.wordtest.progress', () => {
    const st = fakeStorage();
    global.localStorage = st;
    W.forget();
    W.installBank(rawBank);
    let r = W.start('cet6');
    assert.equal(st.getItem('jd.wordtest.progress'), null, 'no progress before the first answer');
    let guard = 0, sawProgress = false;
    while (!r.done && guard++ < 40) {
      r = W.answer(0, 1500);
      if (!r.done) {
        assert.ok(st.getItem('jd.wordtest.progress'), 'progress saved after each answer');
        sawProgress = true;
      }
    }
    assert.equal(sawProgress, true, 'session had at least one intermediate question');
    const keys = [...st._map.keys()].sort();
    for (const k of keys) assert.ok(['jd.wordtest', 'jd.wordtest.cal', 'jd.wordtest.progress'].includes(k), 'unexpected stored key ' + k);
    assert.ok(keys.includes('jd.wordtest'), 'jd.wordtest stored');
    assert.equal(st.getItem('jd.wordtest.progress'), null, 'progress cleared when the last answer finishes the session');
    W.forget();
    global.localStorage = fakeStorage();
  });

  // ---- 0.5.x 难度调优 ----
  await test('difficulty tuning: conservative priors, easy start band, stronger wrong-answer shift, fewer pseudo items', () => {
    const p4 = W.PRIORS.cet4, p6 = W.PRIORS.cet6, pk = W.PRIORS.kaoyan;
    assert.ok(p4.mu <= -1.5 && p4.mu >= -1.9, 'cet4 prior mu lowered into -1.5..-1.9, got ' + p4.mu);
    assert.ok(p6.mu < -0.5 && pk.mu < 0, 'cet6/kaoyan priors lowered: ' + p6.mu + ' / ' + pk.mu);
    assert.ok(p4.mu < p6.mu && p6.mu < pk.mu, 'prior order kept');
    for (const k of Object.keys(W.PRIORS)) assert.ok(W.PRIORS[k].sd >= 0.9 && W.PRIORS[k].sd <= 1.05, k + ' sd around 1: ' + W.PRIORS[k].sd);
    assert.ok(W.WRONG_WEIGHT > 1, 'wrong answers weighted more than right ones');
    assert.ok(W.WRONG_WEIGHT <= 1.5, 'wrong weight capped so one miss cannot crash theta');
    assert.ok(W.START_EASE_COUNT >= 2 && W.START_EASE_COUNT <= 3, 'first 2-3 questions are easy start items');
    assert.ok(W.START_EASE_OFFSET >= 1.0 && W.START_EASE_OFFSET <= 1.3, 'start band offset 1.0-1.3');
    assert.ok(W.PSEUDO_POSITIONS.length <= 3, 'at most 3 pseudo positions: ' + W.PSEUDO_POSITIONS.length);
    assert.ok(W.PSEUDO_POSITIONS.every(n => n >= 1 && n <= W.MAX_QUESTIONS), 'pseudo positions in range');
    assert.ok(W.PSEUDO_POSITIONS[0] >= 8, 'first pseudo item not before question 8');
    assert.ok(W.PSEUDO_POSITIONS.every((n, i) => i === 0 || n > W.PSEUDO_POSITIONS[i - 1]), 'pseudo positions ascending & distinct');
  });

  await test('start band: first real questions are the easy items for a typical CET-4 user (expected accuracy)', () => {
    const thetaUser = -1.2;
    const accAt = it => 1 / (1 + Math.exp(-it.a * (thetaUser - it.b))); /* 无猜测 2PL 真实作答 */
    W.forget(); W.installBank(rawBank);
    let r = W.start('cet4');
    assert.equal(r.question.number, 1);
    assert.equal(r.question.pseudo, false, 'first question is a real word');
    const expected = [];
    let guard = 0;
    while (!r.done && expected.length < 3 && guard++ < 5) {
      const q = r.question;
      if (!q.pseudo) {
        const it = byWord.get(q.word);
        expected.push(accAt(it));
        const correct = accAt(it) >= 0.5;
        r = W.answer(correct ? it.answer : (it.answer + 1) % 4, 2500);
      } else {
        r = W.answer(-1, 2500);
      }
    }
    assert.equal(expected.length, 3, 'first 3 questions are real words');
    assert.ok(expected[0] >= 0.7, 'question 1 expected accuracy >= 0.7, got ' + expected[0].toFixed(3));
    assert.ok((expected[0] + expected[1]) / 2 >= 0.7, 'first-2 expected accuracy >= 0.7, got ' + ((expected[0] + expected[1]) / 2).toFixed(3));
    assert.ok((expected[0] + expected[1] + expected[2]) / 3 >= 0.6, 'first-3 expected accuracy >= 0.6, got ' + ((expected[0] + expected[1] + expected[2]) / 3).toFixed(3));
    W.forget();
  });

  await test('typical CET-4 user simulation: easy first questions, reasonable final estimate, <= 3 pseudo items', () => {
    const thetaUser = -1.2, runs = 300;
    let seed = 20261228 >>> 0;
    const rng = () => {
      seed = (seed + 0x6D2B79F5) >>> 0;
      let t = seed;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    let nFirst2 = 0, hitFirst2 = 0, nFirst3 = 0, hitFirst3 = 0, nReal = 0, hitReal = 0;
    let maxPseudo = 0, sumPseudo = 0, sumTarget = 0, sumTheta = 0, minTheta = 9, maxTheta = -9, sumTotal = 0;
    for (let run = 0; run < runs; run++) {
      W.forget(); W.installBank(rawBank);
      let r = W.start('cet4');
      let realIdx = 0, guard = 0;
      while (!r.done && guard++ < 40) {
        const q = r.question;
        let choice;
        if (q.pseudo) choice = -1; /* 诚实选“不认识” */
        else {
          const it = byWord.get(q.word);
          const p = 1 / (1 + Math.exp(-it.a * (thetaUser - it.b)));
          const correct = rng() < p;
          realIdx++; nReal++;
          if (correct) hitReal++;
          if (realIdx <= 2) { nFirst2++; if (correct) hitFirst2++; }
          if (realIdx <= 3) { nFirst3++; if (correct) hitFirst3++; }
          choice = correct ? it.answer : (it.answer + 1) % 4;
        }
        r = W.answer(choice, 2500);
      }
      assert.equal(r.done, true, 'run ' + run + ' finished');
      const res = W.result();
      assert.ok(res && res.done, 'result saved');
      assert.ok(res.targetLevel >= 1.5 && res.targetLevel <= 4.5, 'target level within band: ' + res.targetLevel);
      assert.ok(res.pseudoAsked <= 3, 'pseudo count <= 3: ' + res.pseudoAsked);
      assert.ok(res.real >= 6, 'at least 6 real items');
      assert.ok(res.theta >= -3.5 && res.theta <= 3.5, 'theta bounded');
      assert.ok(Math.abs(res.offsetStars) <= 0.7 + 1e-9, 'offset bounded');
      maxPseudo = Math.max(maxPseudo, res.pseudoAsked); sumPseudo += res.pseudoAsked;
      sumTarget += res.targetLevel; sumTheta += res.theta; sumTotal += res.total;
      minTheta = Math.min(minTheta, res.theta); maxTheta = Math.max(maxTheta, res.theta);
    }
    const first2 = hitFirst2 / nFirst2, first3 = hitFirst3 / nFirst3, realAcc = hitReal / nReal;
    const avgTarget = sumTarget / runs, avgTheta = sumTheta / runs, avgTotal = sumTotal / runs;
    console.log(`  [sim] ${runs} runs thetaUser=${thetaUser}: first2=${first2.toFixed(3)} first3=${first3.toFixed(3)} realAcc=${realAcc.toFixed(3)} avgTotal=${avgTotal.toFixed(1)} avgPseudo=${(sumPseudo / runs).toFixed(2)} maxPseudo=${maxPseudo} avgTheta=${avgTheta.toFixed(2)} avgTarget=${avgTarget.toFixed(2)} thetaRange=[${minTheta},${maxTheta}]`);
    assert.ok(first2 >= 0.7, 'first-2 expected accuracy >= 0.7, got ' + first2.toFixed(3));
    assert.ok(first3 >= 0.6, 'first-3 real accuracy >= 0.6, got ' + first3.toFixed(3));
    assert.ok(realAcc >= 0.55 && realAcc <= 0.75, 'overall real accuracy in 0.55-0.75, got ' + realAcc.toFixed(3));
    assert.ok(maxPseudo <= 3, 'pseudo items <= 3 per session');
    assert.ok(avgTarget >= 1.5 && avgTarget <= 2.6, 'avg target level reasonable: ' + avgTarget.toFixed(2));
    assert.ok(avgTheta >= -2.5 && avgTheta <= -1.0, 'avg theta reasonable: ' + avgTheta.toFixed(2));
    W.forget();
  });

  await test('one wrong answer lowers theta noticeably but never crashes to the floor', () => {
    W.forget(); W.installBank(rawBank);
    let r = W.start('cet4');
    const q1 = r.question;
    const before = q1.theta;
    const it = byWord.get(q1.word);
    r = W.answer((it.answer + 1) % 4, 2500);
    assert.equal(r.done, false, 'test continues after a wrong first answer');
    const after = r.question.theta;
    assert.ok(after < before - 0.3, `wrong answer shifts theta down (${before} -> ${after})`);
    assert.ok(after > -3.0, `theta stays above floor after one miss (${after})`);
    assert.ok(r.question.se > 0 && r.question.se < 1.5, 'se stays reasonable: ' + r.question.se);
    // 全错（伪词诚实）也不至于贴死下限，仍能完成并给出估计
    let rr = W.start('cet4'), guard = 0;
    while (!rr.done && guard++ < 40) {
      const q = rr.question;
      if (q.pseudo) rr = W.answer(-1, 2500);
      else { const w = byWord.get(q.word); rr = W.answer((w.answer + 1) % 4, 2500); }
    }
    assert.equal(rr.done, true, 'all-wrong run finishes');
    assert.ok(rr.result.theta >= -3.5 && rr.result.theta < W.PRIORS.cet4.mu, 'all-wrong theta stays within bounds and below the prior: ' + rr.result.theta);
    assert.ok(rr.result.targetLevel >= 1.5, 'all-wrong target clamped to >= 1.5');
    assert.ok(rr.result.se > 0 && rr.result.se <= 1.5, 'all-wrong se bounded');
    W.forget();
  });

  // ---- 0.5.x 进度保留 API ----
  await test('progress: saved after each answer, survives module reload, resume continues the same question, finish clears it', () => {
    const st = fakeStorage();
    global.localStorage = st;
    W.forget(); W.installBank(rawBank);
    assert.equal(W.hasProgress(), false, 'no progress before start');
    assert.equal(W.progress(), null, 'progress() null before start');
    assert.equal(W.currentEstimate(), null, 'currentEstimate() null before start');
    assert.equal(W.resume(), null, 'resume() returns null without progress');
    let r = W.start('cet4');
    assert.equal(W.hasProgress(), false, 'nothing answered yet => no progress');
    assert.equal(st.getItem('jd.wordtest.progress'), null, 'no progress stored before the first answer');
    const q1 = r.question;
    r = W.answer(0, 1800);
    assert.equal(r.done, false);
    assert.equal(W.hasProgress(), true, 'progress after first answer');
    const p = W.progress();
    assert.equal(p.answered, 1); assert.equal(p.total, W.MAX_QUESTIONS); assert.equal(p.number, 2);
    assert.equal(p.prior, 'cet4'); assert.equal(p.done, false);
    const raw = st.getItem('jd.wordtest.progress');
    assert.ok(raw, 'stored under jd.wordtest.progress');
    const saved = JSON.parse(raw);
    assert.equal(saved.asked.length, 1, 'answered items saved');
    assert.equal(saved.asked[0].id, byWord.get(q1.word).id, 'answered item id saved');
    assert.equal(saved.current.id, byWord.get(r.question.word).id, 'next question saved');
    assert.ok(Array.isArray(saved.logPost) && saved.logPost.length === W.GRID.length, 'posterior grid saved');
    assert.equal(typeof saved.startedAt, 'number', 'start time saved');
    const estP = W.currentEstimate();
    assert.equal(estP.source, 'progress'); assert.equal(estP.done, false); assert.equal(estP.answered, 1);
    assert.ok(Math.abs(estP.theta - r.question.theta) < 1e-9, 'currentEstimate theta matches progress theta');
    // 模拟刷新页面：重新 require 模块（清掉内存会话），仅靠 localStorage 恢复
    delete require.cache[require.resolve(path.join(root, 'web/wordtest.js'))];
    const W2 = require(path.join(root, 'web/wordtest.js'));
    assert.equal(W2.hasProgress(), true, 'hasProgress survives module reload');
    assert.equal(W2.resume(), null, 'resume() returns null until the bank is loaded');
    W2.installBank(rawBank);
    assert.equal(W2.progress().answered, 1, 'progress() reads saved state after reload');
    const r2 = W2.resume();
    assert.ok(r2 && r2.done === false, 'resume returns { done:false, question }');
    assert.equal(r2.question.word, r.question.word, 'resume returns the same next question');
    assert.equal(r2.question.number, 2, 'resumes at question 2');
    assert.equal(r2.question.theta, r.question.theta, 'theta restored');
    assert.equal(r2.question.se, r.question.se, 'se restored');
    assert.equal(r2.question.prior.label, '四级', 'prior restored');
    assert.equal(W2.hasProgress(), true);
    // 继续答完
    let rr = r2, guard = 0;
    while (!rr.done && guard++ < 40) rr = W2.answer(0, 1500);
    assert.equal(rr.done, true, 'resumed session finishes');
    assert.equal(W2.hasProgress(), false, 'progress cleared on finish');
    assert.equal(W2.progress(), null);
    assert.equal(st.getItem('jd.wordtest.progress'), null, 'progress key removed on finish');
    const estR = W2.currentEstimate();
    assert.equal(estR.source, 'result'); assert.equal(estR.done, true);
    assert.equal(estR.answered, rr.result.total);
    assert.equal(estR.theta, rr.result.theta);
    assert.equal(W2.resume(), null, 'nothing to resume after finish');
    W.clearProgress();
    W2.forget();
    global.localStorage = fakeStorage();
  });

  await test('progress: start() discards old progress, clearProgress() keeps a finished result, forget() clears everything', () => {
    const st = fakeStorage();
    global.localStorage = st;
    W.forget(); W.installBank(rawBank);
    let r = W.start('cet4');
    r = W.answer(0, 1500);
    assert.equal(W.hasProgress(), true, 'progress present');
    W.start('cet6');
    assert.equal(st.getItem('jd.wordtest.progress'), null, 'start() clears old progress');
    assert.equal(W.hasProgress(), false, 'fresh start has no progress');
    assert.equal(W.progress(), null);
    let r2 = W.answer(0, 1500);
    assert.equal(r2.done, false);
    assert.equal(W.hasProgress(), true);
    assert.equal(W.clearProgress(), true);
    assert.equal(W.hasProgress(), false, 'clearProgress drops in-memory session');
    assert.equal(W.progress(), null);
    assert.equal(st.getItem('jd.wordtest.progress'), null, 'clearProgress removes stored progress');
    // 已完成结果不受 clearProgress 影响
    let rr = W.start('cet6'), guard = 0;
    while (!rr.done && guard++ < 40) rr = W.answer(0, 1500);
    assert.equal(W.hasResult(), true, 'result saved');
    W.clearProgress();
    assert.equal(W.hasResult(), true, 'clearProgress keeps finished result');
    assert.equal(W.result().done, true);
    // forget() 同时清 STATE_KEY、CAL_KEY、进度
    let r3 = W.start('cet4');
    r3 = W.answer(0, 1500);
    assert.ok(st.getItem('jd.wordtest.progress'), 'progress exists before forget');
    W.forget();
    assert.equal(st.getItem('jd.wordtest'), null, 'STATE_KEY cleared');
    assert.equal(st.getItem('jd.wordtest.cal'), null, 'CAL_KEY cleared');
    assert.equal(st.getItem('jd.wordtest.progress'), null, 'progress cleared by forget');
    assert.equal(W.hasProgress(), false);
    assert.equal(W.currentEstimate(), null, 'no estimate after forget');
    global.localStorage = fakeStorage();
  });

  // ---- UI（Chromium file://）----
  const browser = await launch();
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'zh-CN' });
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => errors.push(e.message));
  const settle = () => page.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => ok()))));
  const action = (a, v, rootSel = '') => page.locator(`${rootSel} [data-do="${a}"]${v == null ? '' : `[data-v="${v}"]`}`).first();
  const click = (...args) => action(...args).click();

  try {
    await page.addInitScript(() => { window.testNow = +new Date(2026, 6, 20, 10); Date.now = () => window.testNow; });
    await page.goto(pathToFileURL(path.resolve('web/index.html')).href);
    await page.waitForSelector('.hero');

    await test('UI: home shows a 2-minute word test invite when no result; skip hides it persistently', async () => {
      assert.equal(await page.locator('.levelCard').count(), 1, 'invite shown on home');
      assert.match(await page.innerText('.levelCard'), /2 分钟单词小测/);
      assert.equal(await action('wordTestIntro').isVisible(), true, 'start button');
      await click('wordTestSkip'); await settle();
      assert.equal(await page.locator('.levelCard').count(), 0, 'invite hidden after skip');
      assert.equal(await page.evaluate(() => WordTest.introSeen()), true, 'skip persisted');
      await page.reload(); await page.waitForSelector('.hero');
      assert.equal(await page.locator('.levelCard').count(), 0, 'skip survives reload');
    });

    await test('UI: intro lists 3 prior levels, questions advance to result and persist', async () => {
      // 设置入口在阅读页工具栏（书架页没有 data-do="settings"）
      await click('read', 'river');
      await page.waitForSelector('.pages .paraNumber, [data-do="finish"]');
      await click('settings');
      await click('wordTest');
      await page.waitForSelector('#sheet [data-do="wordTestStart"]');
      const labels = await page.locator('#sheet [data-do="wordTestStart"]').allTextContents();
      assert.equal(labels.length, 3, 'three priors');
      assert.ok(labels.some(t => /四级/.test(t)) && labels.some(t => /六级/.test(t)) && labels.some(t => /考研/.test(t)), 'prior labels');
      await click('wordTestStart', 'cet6');
      await page.waitForSelector('.wordBig');
      assert.match(await page.innerText('#sheet'), /第 1 \/ 30 题/);
      const first = await page.innerText('.wordBig');
      let steps = 0;
      while (steps < 40 && (await page.locator('.wordResult').count()) === 0) {
        const count = await page.locator('#sheet [data-do="wordAnswer"]').count();
        assert.equal(count, 5, 'four options + "not sure" per question');
        await page.locator('#sheet [data-do="wordAnswer"]').first().click();
        await settle();
        steps++;
      }
      assert.ok(steps >= 1 && steps <= 30, 'answered within 30 questions: ' + steps);
      assert.equal(await page.locator('.wordResult').count(), 1, 'result sheet shown');
      const resultText = await page.innerText('#sheet');
      assert.match(resultText, /单词水平小测结果/);
      assert.match(resultText, /约 [\d.]+ 星/);
      assert.match(resultText, /建议选篇目标星级带：[\d.]+–[\d.]+ 星/);
      assert.match(resultText, /上限 ±0.7 星/);
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('jd.wordtest')));
      assert.equal(saved.done, true, 'result persisted in localStorage');
      assert.ok(saved.total >= 1 && saved.total <= 30, 'saved total');
      assert.ok(saved.total === steps, 'saved total equals answered count');
      assert.ok(first && first.length > 0, 'first word shown');
      await click('close'); await settle();
    });

    await test('UI: settings shows current level & retest entry', async () => {
      await click('settings');
      const txt = await page.innerText('#sheet');
      assert.match(txt, /当前单词水平约 [\d.]+ 星/);
      assert.match(txt, /阅读难度偏移 [+-]?[\d.]+ 星/);
      assert.match(txt, /单词水平小测 · 重测/);
      await click('close');
    });

    await test('UI: finish prompts reading feedback; "just" records without errors', async () => {
      await page.waitForSelector('.pages .paraNumber, [data-do="finish"]');
      await click('finish'); await settle();
      await page.waitForSelector('#sheet [data-do="wordFeedback"]');
      assert.match(await page.innerText('#sheet'), /这篇读起来怎么样？/);
      await click('wordFeedback', 'just'); await settle();
      assert.equal(await page.locator('#sheet [data-do="wordFeedback"]').count(), 0, 'feedback prompt closed');
      assert.equal(await page.locator('#scrim').isHidden(), true, 'sheet hidden after feedback');
    });

    await test('UI: shelf stars use personalized difficulty', async () => {
      // finish 已退出阅读页并重绘书架；hero 为最近读过的 river
      const check = await page.evaluate(() => {
        const s = stories.find(x => x.id === 'river');
        const base = Difficulty.analyze(s.text), p = WordTest.personalize(base);
        const el = document.querySelector('.hero[data-v="river"] .stars') || document.querySelector('#shelf [data-do="read"][data-v="river"] .stars');
        return { base: base.score, pers: p.score, personalized: !!p.personalized, baseLevel: base.level, persLevel: p.level, offset: WordTest.starOffset(), stars: el ? el.textContent : null };
      });
      assert.ok(check.stars, 'river shelf card has difficulty stars');
      assert.equal(check.personalized, true, 'river difficulty personalized');
      assert.equal(check.stars, '★'.repeat(check.persLevel) + '☆'.repeat(5 - check.persLevel), 'shelf stars use personalized level');
      if (check.offset !== 0) assert.notEqual(check.pers, check.base, 'personalized score differs from base');
    });

    await test('UI: forget flow clears record, restores raw difficulty and shows the invite again', async () => {
      await page.reload(); await page.waitForSelector('.hero');
      assert.equal(await page.locator('.levelCard').count(), 0, 'no invite while result exists');
      await click('read', 'river');
      await page.waitForSelector('.pages .paraNumber, [data-do="finish"]');
      await click('settings'); await click('wordTest');
      await page.waitForSelector('#sheet [data-do="wordTestForget"]');
      await click('wordTestForget'); await settle();
      assert.match(await page.innerText('#sheet'), /清除单词小测记录？/);
      await click('wordTestForgetDo'); await settle();
      assert.equal(await page.evaluate(() => localStorage.getItem('jd.wordtest')), null, 'record cleared');
      assert.equal(await page.evaluate(() => WordTest.hasResult()), false, 'no result');
      assert.equal(await page.locator('.levelCard').count(), 1, 'invite shown again after clearing');
      const raw = await page.evaluate(() => {
        const s = stories.find(x => x.id === 'river');
        const base = Difficulty.analyze(s.text);
        const el = document.querySelector('.hero[data-v="river"] .stars') || document.querySelector('#shelf [data-do="read"][data-v="river"] .stars');
        return { baseLevel: base.level, stars: el ? el.textContent : null };
      });
      assert.equal(raw.stars, '★'.repeat(raw.baseLevel) + '☆'.repeat(5 - raw.baseLevel), 'raw difficulty restored');
    });

    await test('UI: quiz quit keeps progress without saving a result, and says so', async () => {
      await page.evaluate(() => { localStorage.removeItem('jd.wordtest'); localStorage.removeItem('jd.wordtest.progress'); });
      await page.reload(); await page.waitForSelector('.hero');
      await click('wordTestIntro');
      await page.waitForSelector('#sheet [data-do="wordTestStart"]');
      await click('wordTestStart', 'cet4');
      await page.waitForSelector('.wordBig');
      assert.match(await page.innerText('#sheet'), /退出会保留进度/);
      await page.locator('#sheet [data-do="wordAnswer"]').first().click();
      await settle();
      assert.equal(await page.locator('.wordBig').count(), 1, 'second question shown');
      assert.match(await page.innerText('#sheet'), /第 2 \/ 30 题/);
      await click('wordTestQuit'); await settle();
      assert.equal(await page.locator('.wordBig').count(), 0, 'quiz closed');
      assert.equal(await page.evaluate(() => WordTest.hasResult()), false, 'no result saved on quit');
      assert.equal(await page.evaluate(() => WordTest.introSeen()), true, 'intro seen marked');
      assert.equal(await page.evaluate(() => WordTest.hasProgress()), true, 'progress kept after quit');
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('jd.wordtest.progress')).asked.length), 1, 'one answered question saved');
    });

    await test('UI: kept progress shows on home overview & settings, survives reload and resumes at question 2', async () => {
      assert.equal(await page.locator('#wordEntry').count(), 1, 'overview word entry present');
      assert.match(await page.innerText('#wordEntry'), /单词水平测试 · 进行中/);
      assert.match(await page.innerText('#wordEntry'), /已答 1 \/ 30 题/);
      assert.equal(await page.locator('.levelCard').count(), 0, 'one-time invite card stays hidden once intro seen');
      await page.reload(); await page.waitForSelector('.hero');
      assert.match(await page.innerText('#wordEntry'), /单词水平测试 · 进行中/, 'progress survives reload');
      assert.match(await page.innerText('#wordEntry'), /已答 1 \/ 30 题/);
      await click('wordTestResume', null, '#wordEntry');
      await page.waitForSelector('.wordBig');
      assert.match(await page.innerText('#sheet'), /第 2 \/ 30 题/, 'home entry resumes at question 2');
      await click('wordTestQuit'); await settle();
      // 设置页入口同样显示进度并可继续
      await click('read', 'river');
      await page.waitForSelector('.pages .paraNumber, [data-do="finish"]');
      await click('settings');
      const txt = await page.innerText('#sheet');
      assert.match(txt, /单词水平测试进行中：已答 1 \/ 30 题，进度已保留。/);
      assert.equal(await page.locator('#sheet [data-do="wordTestResume"]').count(), 1, 'settings resume button');
      await click('wordTestResume', null, '#sheet');
      await page.waitForSelector('.wordBig');
      assert.match(await page.innerText('#sheet'), /第 2 \/ 30 题/, 'settings entry resumes at question 2');
      // 继续答完：进度清除、保存结果、入口切换为“当前估计 + 重测”
      let steps = 0;
      while (steps < 40 && (await page.locator('.wordResult').count()) === 0) {
        const count = await page.locator('#sheet [data-do="wordAnswer"]').count();
        assert.equal(count, 5, 'four options + "not sure" per question');
        await page.locator('#sheet [data-do="wordAnswer"]').first().click();
        await settle();
        steps++;
      }
      assert.equal(await page.locator('.wordResult').count(), 1, 'resumed session reaches the result');
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('jd.wordtest')));
      assert.equal(saved.done, true, 'result saved after resuming');
      assert.equal(saved.total, steps + 1, 'resumed total = 1 answered before quit + answered after resume');
      assert.equal(await page.evaluate(() => WordTest.hasProgress()), false, 'progress cleared when resumed session finishes');
      assert.equal(await page.evaluate(() => localStorage.getItem('jd.wordtest.progress')), null, 'progress key removed');
      await page.reload(); await page.waitForSelector('.hero');
      const entry = await page.innerText('#wordEntry');
      assert.match(entry, /当前估计约 [\d.]+ 星/, 'home entry shows current estimate after finishing');
      assert.equal(await page.locator('#wordEntry [data-do="wordTestIntro"]').count(), 1, 'home entry offers retest');
    });
  } finally {
    await browser.close();
  }

  await test('UI: no page errors during the word test flows', async () => {
    assert.deepEqual(errors, [], 'page errors: ' + errors.join(' | '));
  });

  console.log(`wordtest: ${passed}/${total} checks passed`);
}

run().catch(e => { console.error(`FAIL wordtest: ${passed}/${total} checks passed before failure`); process.exit(1); });
