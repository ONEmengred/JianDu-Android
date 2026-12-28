'use strict';
// Difficulty calibration fixtures: feature vectors → expected star range, and monotonicity.
// Only feature values and expected bands are stored (tests/fixtures/difficulty.json);
// no article text is committed.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const Difficulty = require(path.join(root, 'web/difficulty.js'));

// ---- tier shards -----------------------------------------------------------------
const tctx = { window: {} };
vm.createContext(tctx);
for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
  vm.runInContext(read('web/tiers/' + letter + '.js'), tctx);
}
vm.runInContext(read('web/tiers/info.js'), tctx);
assert.equal(Difficulty.install(tctx.window.TIERS), true, 'tier shards installed');
assert.equal(Difficulty.isReady(), true, 'difficulty ready');
const meta = tctx.window.TIERS.meta;
assert.equal(meta.headwords, 17436);
assert.equal(meta.forms, 20674);
assert.equal(meta.tiers['1'], 5354);
assert.equal(meta.tiers['2'], 1755);
assert.equal(meta.tiers['3'], 306);
assert.equal(meta.tiers['4'], 10021);
assert.equal(meta.academicHeadwords, 1058);

const fixture = JSON.parse(read('tests/fixtures/difficulty.json'));
assert.equal(fixture.cases.length, 25, '25 calibration cases');
for (const c of fixture.cases) {
  assert.equal(c.text, undefined, c.id + ': no raw text in fixture');
  assert.equal(c.html, undefined, c.id + ': no html in fixture');
  assert.ok(c.features && typeof c.features === 'object', c.id + ': features present');
  assert.ok(Array.isArray(c.expected.range) && c.expected.range.length === 2, c.id + ': expected range');
  assert.ok(c.expected.range[0] >= 1 && c.expected.range[1] <= 5, c.id + ': range within 1..5');
}

let passed = 0, total = 0;
function check(name, fn) { total++; fn(); passed++; console.log('PASS ' + name); }

// 1. Feature vector → star range (calibrated regression lock).
check('fixture features map to expected star range and score', () => {
  for (const c of fixture.cases) {
    const r = Difficulty.scoreFeatures(c.features);
    assert.ok(r.level >= c.expected.range[0] && r.level <= c.expected.range[1],
      `${c.id}: level ${r.level} not in ${JSON.stringify(c.expected.range)}`);
    assert.ok(Math.abs(r.score - c.expected.score) <= 0.15,
      `${c.id}: score ${r.score} drifted from ${c.expected.score}`);
  }
});

// 2. Built-in anchors (repo-owned texts, no external corpus) stay in the 2–3 star band.
check('built-in curated and bilingual anchors stay 2–3 stars', () => {
  const sctx = { window: {} }; vm.createContext(sctx);
  vm.runInContext(read('web/stories.js'), sctx);
  const bctx = { window: {} }; vm.createContext(bctx);
  vm.runInContext(read('web/bilingual.js') + '\n;this.__ed=editions;', bctx);
  const anchors = [];
  for (const s of sctx.window.stories) anchors.push({ id: 'story:' + s.id, text: s.text });
  for (const e of bctx.__ed) anchors.push({ id: 'bilingual:' + e.topic, text: e.text });
  assert.equal(anchors.length, 8);
  for (const a of anchors) {
    const r = Difficulty.analyze(a.text);
    assert.ok(r.level >= 2 && r.level <= 3, `${a.id}: level ${r.level} outside 2–3`);
    assert.ok(r.score > 0 && r.score < 100);
  }
});

// 3. Monotonicity: a simplified version (shorter sentences, fewer difficult words,
//    simpler vocabulary, more explicit connectives) must lose at least one star.
function simplify(f) {
  return {
    ...f,
    outTokenRate: f.outTokenRate * 0.35,
    outTypeRate: f.outTypeRate * 0.35,
    tierMean: 1.05 + (f.tierMean - 1.05) * 0.35,
    academicRate: f.academicRate * 0.25,
    academicTypeRate: f.academicTypeRate * 0.25,
    lowFreqRate: f.lowFreqRate * 0.25,
    avgSyllables: 1.35 + (f.avgSyllables - 1.35) * 0.35,
    avgSentenceLength: 8 + (f.avgSentenceLength - 8) * 0.45,
    long25Rate: f.long25Rate * 0.25,
    long40Rate: 0,
    clausePerSentence: f.clausePerSentence * 0.35,
    passivePerSentence: f.passivePerSentence * 0.35,
    nominalPer100: 1.5 + (f.nominalPer100 - 1.5) * 0.4,
    commaPerSentence: 0.2 + (f.commaPerSentence - 0.2) * 0.45,
    insertionPer100: f.insertionPer100 * 0.25,
    properPer100: f.properPer100 * 0.35,
    numberPer100: f.numberPer100 * 0.35,
    avgParagraphWords: 20 + (f.avgParagraphWords - 20) * 0.55,
    connectivePer100: Math.max(f.connectivePer100, 2.0),
  };
}
check('simplified features strictly lower score and star level', () => {
  for (const c of fixture.cases) {
    const orig = Difficulty.scoreFeatures(c.features);
    const simp = Difficulty.scoreFeatures(simplify(c.features));
    assert.ok(simp.score < orig.score, `${c.id}: simplified score ${simp.score} !< ${orig.score}`);
    assert.ok(simp.level < orig.level, `${c.id}: simplified level ${simp.level} !< ${orig.level}`);
  }
});

// 4. Star cut helper and summary estimation.
check('star cut helper and summary estimation', () => {
  assert.deepEqual(Difficulty.cuts, [15, 32, 52, 60]);
  const samples = [[0, 1], [14.9, 1], [15, 2], [31.9, 2], [32, 3], [51.9, 3], [52, 4], [59.9, 4], [60, 5], [100, 5]];
  for (const [score, level] of samples) assert.equal(Difficulty.cut(score), level, `cut(${score})`);
  for (const c of fixture.cases) {
    assert.equal(Difficulty.scoreFeatures(c.features).level, c.expected.level, c.id + ': calibrated level stable');
    const summary = Difficulty.scoreFeatures(c.features, { summary: true, prior: 45 });
    assert.equal(summary.estimated, true, c.id + ': summary flagged estimated');
  }
});

console.log(`difficulty: ${passed}/${total} checks passed`);
