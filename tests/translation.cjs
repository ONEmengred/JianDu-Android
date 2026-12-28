'use strict';
// 笺读 0.5.0 · web/translation.js 翻译质量管线测试（node 直跑，无需浏览器）。
// 用 vm + window / MessagePort mock 驱动真实的 translation.js，覆盖：
// 断行连字符与碎句合并、弯引号与缩写、专名占位保护与还原、长句分段与拼接、
// 术语表后处理（含不误伤小写 wired）、下载意图 / 取消 / 错误码兼容。
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'web', 'translation.js'), 'utf8');
let total = 0, passed = 0;

async function test(name, fn) {
  total++;
  await fn();
  passed++;
  console.log('PASS ' + name);
}

function load() {
  const listeners = new Map();
  const events = [];
  const window = {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatchEvent(event) {
      events.push(event.type);
      for (const fn of listeners.get(event.type) || []) fn(event);
      return true;
    }
  };
  const timers = [];
  const ctx = {
    window,
    Event: class { constructor(type) { this.type = type; } },
    console,
    setTimeout(fn, ms) { const id = timers.length + 1; timers.push({ id, fn, ms, cleared: false }); return id; },
    clearTimeout(id) { const t = timers.find(x => x.id === id); if (t) t.cleared = true; }
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  const Translation = vm.runInContext('Translation', ctx);
  const requests = [];

  function attach(reply) {
    const port = {
      onmessage: null,
      postMessage(raw) {
        const q = JSON.parse(raw);
        requests.push(q);
        queueMicrotask(async () => {
          try {
            const r = await reply(q, requests.length - 1, requests);
            if (r === undefined) return;
            const payload = typeof r === 'string' ? { id: q.id, text: r } : { id: q.id, ...r };
            if (port.onmessage) port.onmessage({ data: JSON.stringify(payload) });
          } catch (e) {
            if (port.onmessage) port.onmessage({ data: JSON.stringify({ id: q.id, error: (e && e.message) || 'failed' }) });
          }
        });
      }
    };
    window.dispatchEvent({ type: 'message', data: 'jiandu-translation', ports: [port] });
    return port;
  }
  return { window, events, timers, Translation, requests, attach };
}

const LONG = Array.from({ length: 48 }, (_, i) =>
  `Day ${i + 1} brought a visitor to the station in the early morning.`).join(' ');

(async () => {
  await test('preprocess: 断行连字符、保留真复合词、合并碎句、保留段落分隔', async () => {
    const env = load();
    env.attach(q => '译：' + q.text);
    const input = 'A well-known environ-\nment matters.\nThe river\nflows east.\n\nSecond para-\ngraph here.';
    const out = await env.Translation.translate(input);
    assert.equal(env.requests.length, 2);
    assert.equal(env.requests[0].text, 'A well-known environment matters. The river flows east.');
    assert.equal(env.requests[1].text, 'Second paragraph here.');
    assert.equal(out, '译：A well-known environment matters. The river flows east.\n\n译：Second paragraph here.');
    assert.equal(env.events.includes('translationmodelready'), true);
    assert.equal(env.Translation.available(), true);
  });

  await test('preprocess: 弯引号规范化，缩写、小数、U.S./e.g. 不被误切', async () => {
    const env = load();
    env.attach(q => '译：' + q.text);
    const input = 'Dr. Smith said, “The U.S. team found 3.5 grams, e.g. in soil.”\nMr. Jones agreed!';
    const out = await env.Translation.translate(input);
    assert.equal(env.requests.length, 1);
    assert.equal(env.requests[0].text,
      'Dr. Smith said, "The U.S. team found 3.5 grams, e.g. in soil." Mr. Jones agreed!');
    assert.equal(out, '译：' + env.requests[0].text);
  });

  await test('proper nouns: 占位符保护专名/缩写，还原术语表译法且 NASA 首次全称', async () => {
    const env = load();
    env.attach(q => '译文：' + q.text);
    const input = 'NASA and MIT work with JSTOR, Calibre and The Economist. NASA again.';
    const out = await env.Translation.translate(input);
    assert.equal(env.requests.length, 1);
    const sent = env.requests[0].text;
    assert.equal(/NASA|MIT|JSTOR|Calibre|Economist/.test(sent), false);
    assert.equal((sent.match(/\[\[\d+\]\]/g) || []).length, 6);
    assert.equal(out, '译文：美国国家航空航天局（NASA） and 麻省理工学院 work with JSTOR, Calibre and 《经济学人》. NASA again.');
  });

  await test('chunking: 长文按句切成 ≤400 字符块，仅首块带 download，拼接不丢文本', async () => {
    const env = load();
    env.attach(() => '译段。');
    const out = await env.Translation.translate(LONG, true);
    const chunks = env.requests.map(r => r.text);
    assert.ok(chunks.length >= 4, 'chunks=' + chunks.length);
    assert.equal(chunks.every(c => c.length <= 400), true);
    assert.equal(chunks.join(' '), LONG);
    assert.equal(env.requests[0].download, true);
    assert.equal(env.requests.slice(1).every(r => r.download === false), true);
    assert.equal(out, '译段。'.repeat(chunks.length));
  });

  await test('chunking: 超长单句按逗号/连接词切分，拼回与原文一致', async () => {
    const env = load();
    env.attach(() => '片段。');
    const clause = 'this clause keeps explaining the same idea with several extra words';
    const sentence = Array.from({ length: 14 }, (_, i) => clause + ' number ' + (i + 1)).join(', ') + '.';
    assert.ok(sentence.length > 400);
    const out = await env.Translation.translate(sentence);
    const chunks = env.requests.map(r => r.text);
    assert.ok(chunks.length >= 2, 'chunks=' + chunks.length);
    assert.equal(chunks.every(c => c.length <= 400), true);
    assert.equal(chunks.join(' '), sentence);
    assert.equal(out, '片段。'.repeat(chunks.length));
  });

  await test('glossary: The Economist 误译纠正、书名号不嵌套、英文残留纠正', async () => {
    // 小写 the economist 不受占位保护，模型译成“经济学家” → 纠正
    let env = load();
    env.attach(() => '经济学家报道了这件事。');
    let out = await env.Translation.translate('the economist reported it.');
    assert.equal(env.requests[0].text, 'the economist reported it.');
    assert.equal(out, '《经济学人》报道了这件事。');

    // 结果里《The Economist》→《经济学人》
    env = load();
    env.attach(() => '《The Economist》报道了这件事。');
    out = await env.Translation.translate('The Economist reported it.');
    assert.equal(out, '《经济学人》报道了这件事。');

    // 嵌套书名号收拢
    env = load();
    env.attach(q => '《《' + q.text + '》》');
    out = await env.Translation.translate('The Economist');
    assert.equal(out, '《经济学人》');

    // 英文残留（小写）整词替换
    env = load();
    env.attach(() => 'the new yorker said so.');
    out = await env.Translation.translate('the new yorker said so.');
    assert.equal(out, '《纽约客》 said so.');

    // 普通词 economists 不受影响
    env = load();
    env.attach(() => '经济学家认为市场会复苏。');
    out = await env.Translation.translate('Most economists think the market will recover.');
    assert.equal(env.requests[0].text, 'Most economists think the market will recover.');
    assert.equal(out, '经济学家认为市场会复苏。');
  });

  await test('glossary: 小写 wired 是普通词，不保护也不替换；大写刊名用法才补书名号', async () => {
    // 小写 wired：请求不保护、结果原样
    let env = load();
    env.attach(() => 'wired 是普通形容词。');
    let out = await env.Translation.translate('The room is wired.');
    assert.equal(env.requests[0].text, 'The room is wired.');
    assert.equal(out, 'wired 是普通形容词。');
    assert.equal(out.includes('《连线》'), false);

    // 句首 Wired 后接普通词：不保护，但译成“连线”按刊名补书名号
    env = load();
    env.attach(() => '连线报道了这件事。');
    out = await env.Translation.translate('Wired reported the story.');
    assert.equal(env.requests[0].text, 'Wired reported the story.');
    assert.equal(out, '《连线》报道了这件事。');

    // 明确刊名用法：占位保护 → 还原《连线》
    env = load();
    env.attach(q => '译文：' + q.text);
    out = await env.Translation.translate('Wired magazine published it.');
    assert.equal(/Wired/.test(env.requests[0].text), false);
    assert.equal(/\[\[\d+\]\]/.test(env.requests[0].text), true);
    assert.equal(out.includes('《连线》'), true);

    // 小写 wired 出现在中文结果里也不替换
    env = load();
    env.attach(() => 'wired 是普通形容词。');
    out = await env.Translation.translate('The room is wired.');
    assert.equal(out.includes('《连线》'), false);
  });

  await test('compat: 空文本 / 无 port / 模型错误 / 取消 / 超时语义保持', async () => {
    // 空文本：无需 port，返回 '' 并广播 ready
    let env = load();
    let out = await env.Translation.translate('');
    assert.equal(out, '');
    assert.equal(env.events.includes('translationmodelready'), true);
    assert.equal(env.Translation.available(), false);

    // 无 port：unavailable
    await assert.rejects(() => env.Translation.translate('hello'), /unavailable/);

    // 模型错误透传
    env = load();
    env.attach(() => ({ error: 'model' }));
    await assert.rejects(() => env.Translation.translate('hello'), /model/);

    // valid() 一开始就取消：不发请求
    env = load();
    env.attach(q => '译：' + q.text);
    await assert.rejects(() => env.Translation.translate('hello', false, () => false), /cancelled/);
    assert.equal(env.requests.length, 0);

    // 第一块发出后取消：不再发后续块
    env = load();
    env.attach(q => '译：' + q.text);
    let calls = 0;
    await assert.rejects(() => env.Translation.translate(LONG, false, () => ++calls <= 2), /cancelled/);
    assert.equal(env.requests.length, 1);

    // 超时：默认 30s，download 首次 180s
    env = load();
    env.attach(() => undefined);
    let p = env.Translation.translate('hello');
    await Promise.resolve();
    let t = env.timers.find(x => !x.cleared);
    assert.equal(t.ms, 30000);
    t.fn();
    await assert.rejects(() => p, /timeout/);

    env = load();
    env.attach(() => undefined);
    p = env.Translation.translate('hello', true);
    await Promise.resolve();
    t = env.timers.find(x => !x.cleared);
    assert.equal(t.ms, 180000);
    t.fn();
    await assert.rejects(() => p, /timeout/);
  });

  console.log(`\n${passed}/${total} PASS`);
  if (passed !== total) process.exit(1);
})().catch(err => {
  console.error('FAIL:', err && err.stack || err);
  process.exit(1);
});
