'use strict';
// 笺读 0.5.1 · UI 回归：单词测试入口可见/进度保留，以及下载原刊与拆分单篇的删除入口（批量 + 单条 + 解耦）。
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { launch } = require('./imports.cjs');
const root = path.resolve(__dirname, '..');

let total = 0, passed = 0;
async function test(name, fn) {
  total++;
  try { await fn(); passed++; console.log('PASS ' + name); }
  catch (e) { console.error('FAIL ' + name + ': ' + (e && e.stack || e)); throw e; }
}

async function run() {
  const browser = await launch();
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'zh-CN' });
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => errors.push(e.message));
  const settle = () => page.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => ok()))));
  const action = (a, v, rootSel = '') => page.locator(`${rootSel} [data-do="${a}"]${v == null ? '' : `[data-v="${v}"]`}`).first();
  const click = (...args) => action(...args).click();
  const url = pathToFileURL(path.resolve(root, 'web/index.html')).href;
  const idb = (name, stores) => page.evaluate(async ({ name, stores }) => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => { for (const s of stores) { if (!r.result.objectStoreNames.contains(s)) { const st = r.result.createObjectStore(s, { keyPath: 'id' }); if (s === 'articles') st.createIndex('issueId', 'issueId'); } } }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    window.__db = db; return true;
  }, { name, stores });
  const getIssue = (id) => page.evaluate(async (id) => { const db = window.__db || await new Promise((res, rej) => { const r = indexedDB.open('jiandu-split', 1); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); return await new Promise((res, rej) => { const tx = db.transaction('issues', 'readonly'); const q = tx.objectStore('issues').get(id); tx.oncomplete = () => res(q.result || null); tx.onerror = () => rej(tx.error); }); }, id);

  // 构造一份 0.5.0 结构的“原刊 + 两篇拆分单篇”数据（等价于已下载并选了 2 篇）。
  async function seed() {
    await page.evaluate(async () => {
      localStorage.removeItem('jd.splitDocs');
      const lib = await new Promise((res, rej) => { const r = indexedDB.open('jiandu-library', 1); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('docs')) r.result.createObjectStore('docs', { keyPath: 'id' }); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      const bytes = new Uint8Array(4000); bytes.fill(65);
      await Intake.saveSource('ui-issue', { bytes, name: 'ui-issue.epub', format: 'epub' });
      await Intake.putBook({ id: 'ui-issue', title: 'UI 测试原刊', format: 'epub', selected: [0, 1], recommended: [], previews: [{ index: 0, href: 'a.xhtml', title: '第一篇', selected: true }, { index: 1, href: 'b.xhtml', title: '第二篇', selected: true }] });
      const doc = { id: 'ui-issue', kind: '下载', title: 'UI 测试原刊', topic: '科技', source: '测试来源', url: '', zh: '', intro: '', text: '', full: false, added: 1000, intake: { bookId: 'ui-issue', count: 2, size: 4000 }, ebook: { pub: 'economist', path: 'te_2026.01.03/TheEconomist.2026.01.03.epub', format: 'epub', size: 4000 } };
      await new Promise((res, rej) => { const tx = lib.transaction('docs', 'readwrite'); const s = tx.objectStore('docs'); s.clear(); s.put(doc); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); });
      const split = await new Promise((res, rej) => { const r = indexedDB.open('jiandu-split', 1); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('issues')) r.result.createObjectStore('issues', { keyPath: 'id' }); if (!r.result.objectStoreNames.contains('articles')) { const st = r.result.createObjectStore('articles', { keyPath: 'id' }); st.createIndex('issueId', 'issueId'); } }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      const para = 'Reading English articles every day helps students build vocabulary and understand the world. Teachers ask them to discuss ideas with classmates after class.';
      await new Promise((res, rej) => { const tx = split.transaction(['issues', 'articles'], 'readwrite'); const iss = tx.objectStore('issues'), art = tx.objectStore('articles'); iss.clear(); art.clear();
        iss.put({ id: 'ui-issue', title: 'UI 测试原刊', pub: 'economist', updated: 1000, count: 2, articles: [{ index: 0, title: '第一篇', section: 'News', chars: 2200, words: 360, images: 0, diff: { level: 2, score: 30, estimated: false, dims: { vocabulary: 2, syntax: 2, discourse: 2 } } }, { index: 1, title: '第二篇', section: 'Tech', chars: 3000, words: 500, images: 1, diff: { level: 3, score: 45, estimated: false, dims: { vocabulary: 3, syntax: 3, discourse: 3 } } }] });
        art.put({ id: 'ui-issue:0', issueId: 'ui-issue', index: 0, title: '第一篇', section: 'News', html: `<p>${para}</p>`, css: '', text: para, assets: [] });
        art.put({ id: 'ui-issue:1', issueId: 'ui-issue', index: 1, title: '第二篇', section: 'Tech', html: `<p>${para}</p>`, css: '', text: para, assets: [] });
        tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); });
    });
    await page.reload(); await page.waitForSelector('.hero'); await settle();
  }

  try {
    await page.goto(url);
    await page.waitForSelector('.hero');
    await idb('jiandu-split', ['issues', 'articles']);
    await idb('jiandu-library', ['docs']);

    await test('UI: 单词水平测试入口在学习概览显眼位置，首次跳过仍保留入口', async () => {
      assert.equal(await page.locator('#wordEntry').count(), 1, 'home overview shows word test entry');
      assert.match(await page.innerText('#wordEntry'), /单词水平测试/);
      assert.equal(await action('wordTestIntro').isVisible(), true, 'start button visible');
      await click('wordTestSkip'); await settle();
      assert.equal(await page.locator('#wordEntry').count(), 1, 'skip keeps the entry visible');
      assert.equal(await page.evaluate(() => WordTest.introSeen()), true, 'skip persisted');
    });

    await test('UI: 中途退出保留进度，首页与设置页都能继续', async () => {
      await click('wordTestIntro');
      await page.waitForSelector('#sheet [data-do="wordTestStart"]');
      await click('wordTestStart', 'cet4');
      await page.waitForSelector('.wordBig');
      await page.locator('#sheet [data-do="wordAnswer"]').first().click(); await settle();
      await click('wordTestQuit'); await settle();
      assert.match(await page.innerText('#notice'), /进度已保留/);
      assert.equal(await page.locator('#wordEntry [data-do="wordTestResume"]').count(), 1, 'home entry shows continue');
      assert.match(await page.innerText('#wordEntry'), /进行中/);
      await page.reload(); await page.waitForSelector('.hero'); await settle();
      assert.equal(await page.locator('#wordEntry [data-do="wordTestResume"]').count(), 1, 'progress survives reload');
      await click('wordTestResume'); await page.waitForSelector('.wordBig');
      assert.match(await page.innerText('#sheet'), /第 2 \/ 30 题/);
      await click('wordTestQuit'); await settle();
      await click('read', 'river');
      await page.waitForSelector('[data-do="settings"]');
      await click('settings'); await settle();
      const txt = await page.innerText('#sheet');
      assert.match(txt, /单词水平测试进行中/);
      assert.match(txt, /继续单词水平测试/);
    });

    await test('UI: 管理模式可多选拆分单篇并显示预计释放空间，批量删除后原刊计数同步', async () => {
      await seed();
      assert.equal(await page.locator('#shelf [data-do="read"][data-v="ui-issue:0"]').count(), 1, 'split card 0 shown');
      assert.equal(await page.locator('#shelf [data-do="read"][data-v="ui-issue:1"]').count(), 1, 'split card 1 shown');
      await click('manageToggle'); await settle();
      await click('managePick', 'ui-issue:0'); await settle();
      await click('managePick', 'ui-issue:1'); await settle();
      assert.match(await page.innerText('#shelf'), /已选 2 篇/);
      assert.match(await page.innerText('#shelf'), /预计释放约/);
      await click('manageDelete'); await settle();
      const dlg = await page.innerText('#sheet');
      assert.match(dlg, /删除所选文章？/);
      assert.match(dlg, /预计释放约/);
      await click('manageDeleteConfirm'); await settle();
      assert.equal(await page.locator('#shelf [data-do="read"][data-v="ui-issue:0"]').count(), 0, 'split card 0 removed');
      assert.equal(await page.locator('#shelf [data-do="read"][data-v="ui-issue:1"]').count(), 0, 'split card 1 removed');
      const state = await page.evaluate(async () => {
        const sd = JSON.parse(localStorage.getItem('jd.splitDocs') || '{}');
        const book = await Intake.getBook('ui-issue');
        return { keys: Object.keys(sd), selected: book && book.selected };
      });
      assert.deepEqual(state.keys, [], 'splitDocs cleared');
      assert.deepEqual(state.selected, [], 'intake selection cleared');
      const meta = await getIssue('ui-issue');
      assert.equal(meta, null, 'issue removed when no articles remain');
    });

    await test('UI: 拆分单篇有单条删除入口，确认框显示释放空间，删除只影响该篇', async () => {
      await seed();
      await click('manage', 'ui-issue:0'); await settle();
      assert.equal(await action('confirmDelete', 'ui-issue:0').isVisible(), true, 'split article has delete entry');
      await click('confirmDelete', 'ui-issue:0'); await settle();
      const dlg = await page.innerText('#sheet');
      assert.match(dlg, /移除这一篇？/);
      assert.match(dlg, /预计释放约/);
      await click('delete', 'ui-issue:0'); await settle();
      assert.equal(await page.locator('#shelf [data-do="read"][data-v="ui-issue:0"]').count(), 0, 'deleted split gone');
      assert.equal(await page.locator('#shelf [data-do="read"][data-v="ui-issue:1"]').count(), 1, 'other split remains');
      assert.equal(await page.locator('#shelf [data-do="read"][data-v="ui-issue"]').count(), 1, 'parent book remains');
      const meta = await getIssue('ui-issue');
      assert.equal(meta.articles.length, 1, 'meta keeps one article');
      assert.equal(meta.articles[0].index, 1);
      assert.equal(meta.count, 1, 'meta count synced');
      const book = await page.evaluate(() => Intake.getBook('ui-issue'));
      assert.deepEqual(book.selected, [1], 'intake selection keeps remaining index');
      assert.equal(await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('jd.splitDocs')); return d['ui-issue:0'] ? 1 : 0; }), 0, 'splitDocs entry dropped');
    });

    await test('UI: 原刊移除入口显示释放空间，删除后已选单篇仍保留且来源文件清除', async () => {
      await seed();
      await click('manage', 'ui-issue'); await settle();
      assert.equal(await action('confirmDelete', 'ui-issue').isVisible(), true, 'intake book has delete entry');
      await click('confirmDelete', 'ui-issue'); await settle();
      const dlg = await page.innerText('#sheet');
      assert.match(dlg, /移除原刊？/);
      assert.match(dlg, /预计释放约/);
      assert.match(dlg, /已加入书架的 2 篇仍会保留/);
      await click('delete', 'ui-issue'); await settle();
      assert.equal(await page.locator('#shelf [data-do="read"][data-v="ui-issue"]').count(), 0, 'parent removed from shelf');
      assert.equal(await page.locator('#shelf [data-do="read"][data-v="ui-issue:0"]').count(), 1, 'selected article 0 kept');
      assert.equal(await page.locator('#shelf [data-do="read"][data-v="ui-issue:1"]').count(), 1, 'selected article 1 kept');
      const state = await page.evaluate(async () => ({ book: await Intake.getBook('ui-issue'), src: await Intake.getSource('ui-issue') }));
      assert.ok(!state.book, 'intake book deleted');
      assert.ok(!state.src, 'source bytes deleted');
      const meta = await getIssue('ui-issue');
      assert.equal(meta.articles.length, 2, 'split meta untouched by parent removal');
      assert.equal(await page.locator('#shelf [data-do="read"][data-v="ui-issue:0"]').count(), 1, 'orphan split stays after reload');
      await page.reload(); await page.waitForSelector('.hero'); await settle();
      assert.equal(await page.locator('#shelf [data-do="read"][data-v="ui-issue:0"]').count(), 1, 'split article 0 still on shelf after reload');
      assert.equal(await page.locator('#shelf [data-do="read"][data-v="ui-issue:1"]').count(), 1, 'split article 1 still on shelf after reload');
    });
  } finally {
    await browser.close();
  }

  await test('UI: no page errors during 0.5.1 flows', async () => {
    assert.deepEqual(errors, [], 'page errors: ' + errors.join(' | '));
  });

  console.log(`ui051: ${passed}/${total} checks passed`);
}

run().catch(e => { console.error(`FAIL ui051: ${passed}/${total} checks passed before failure`); process.exit(1); });
