'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {launch}=require('./imports.cjs');
async function run(){
 const browser=await launch(),errors=[];
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'zh-CN'});
  page.setDefaultTimeout(5000);page.on('pageerror',e=>errors.push(e.message));
  const home=pathToFileURL(path.resolve('web/index.html')).href;
  const action=(a,v,root='')=>page.locator(`${root} [data-do="${a}"]${v==null?'':`[data-v="${v}"]`}`).first();
  const click=(a,v,root='')=>action(a,v,root).click();
  const settle=()=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(ok)))));
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('jd.marks')||'[]'));
  const visible=at=>page.evaluate(at=>{
    const w=document.querySelector(`[data-i="${at}"]`),r=w.getBoundingClientRect(),t=document.querySelector('#track').getBoundingClientRect();
    return r.top<t.bottom&&r.bottom>t.top;
  },at);
  await page.goto(home);await page.waitForSelector('.hero');
  await click('read','river');await settle();
  await page.locator('#track').evaluate(t=>t.scrollTop=650);await settle();
  const at=await page.evaluate(()=>JSON.parse(localStorage.getItem('jd.history')).river.at);
  assert.ok(at>0,'scroll position has a text anchor');
  await click('bookmark');
  let marks=await read();
  assert.equal(marks.length,1);assert.equal('note' in marks[0],false);

  // Add a note from the in-reader contents sheet.
  await click('contents');assert.match(await page.innerText('#sheet'),/本篇书签/);
  await click('noteMark',undefined,'#sheet');await page.waitForSelector('#markNote');
  assert.equal(await page.inputValue('#markNote'),'');
  assert.ok((await page.innerText('#sheet blockquote')).length>10);
  const note='河岸 <b>不是</b> 银行 & 比喻\n第二行也要保留';
  await page.fill('#markNote',note);await click('saveMarkNote');
  assert.equal(await page.isHidden('#sheet'),true);
  marks=await read();assert.equal(marks[0].note,note);
  await click('contents');
  assert.ok((await page.innerText('#sheet')).includes(note));
  assert.match(await page.innerText('#sheet'),/有笔记/);
  assert.ok(await page.locator('#sheet [data-do="noteMark"]').first().evaluate(b=>b.classList.contains('filled')));
  await click('close',undefined,'#sheet');

  // Reload: the note is stored with its bookmark and rendered as plain text.
  await page.reload();await page.waitForSelector('.hero');await click('tab','marks','#nav');
  assert.match(await page.innerText('#shelf'),/1 个书签 · 1 条笔记/);
  assert.equal(await page.locator('#shelf .markNote').innerText(),note);
  assert.equal(await page.locator('#shelf .markNote b').count(),0);
  assert.ok(await page.locator('#shelf [data-do="noteMark"]').evaluate(b=>b.classList.contains('filled')));

  // Edit and clear from the bookmark list.
  await click('noteMark',undefined,'#shelf');
  assert.equal(await page.inputValue('#markNote'),note);
  await page.fill('#markNote','修改后的书签笔记');await click('saveMarkNote');
  assert.equal((await read())[0].note,'修改后的书签笔记');
  assert.match(await page.innerText('#shelf'),/修改后的书签笔记/);
  assert.doesNotMatch(await page.innerText('#shelf'),/第二行也要保留/);
  await click('noteMark',undefined,'#shelf');await page.fill('#markNote','   ');await click('saveMarkNote');
  const cleared=(await read())[0];assert.equal('note' in cleared,false);
  assert.match(await page.innerText('#shelf'),/1 个书签 · 点击原文跳转/);
  assert.equal(await page.locator('#shelf .markNote').count(),0);
  assert.equal(await page.locator('#shelf [data-do="noteMark"].filled').count(),0);

  // A bookmark with a note still jumps back to its original sentence.
  await click('noteMark',undefined,'#shelf');
  await page.fill('#markNote','回到原句时也要能看到');await click('saveMarkNote');
  await click('jump',undefined,'#shelf');await settle();
  assert.equal(await page.isHidden('#reader'),false);assert.ok(await visible(at));
  await click('contents');assert.match(await page.innerText('#sheet'),/回到原句时也要能看到/);await click('close');
  await click('back');

  // Old bookmarks without a note remain compatible; long notes wrap on narrow screens.
  await page.evaluate(()=>{
    const saved=JSON.parse(localStorage.getItem('jd.marks'));
    delete saved[0].note;saved[0].uid='legacy-mark';
    localStorage.setItem('jd.marks',JSON.stringify(saved));
  });
  await page.reload();await page.waitForSelector('.hero');await click('tab','marks','#nav');
  assert.match(await page.innerText('#shelf'),/1 个书签 · 点击原文跳转/);
  assert.equal(await page.locator('#shelf .markNote').count(),0);
  await page.setViewportSize({width:320,height:640});
  await click('noteMark',undefined,'#shelf');
  await page.fill('#markNote','一条比较长的笔记用于确认窄屏下会自动换行而不会撑破页面布局 With English words too');
  await click('saveMarkNote');
  assert.ok(await page.locator('#shelf').evaluate(s=>s.scrollWidth<=s.clientWidth+1));
  assert.match(await page.innerText('#shelf'),/1 条笔记/);
  await click('unmark',undefined,'#shelf');
  assert.equal((await read()).length,0);
  assert.match(await page.innerText('#shelf'),/留住值得再读的句子/);

  // The word panel reflects an existing sentence bookmark instead of offering a duplicate.
  await page.setViewportSize({width:390,height:844});
  await click('tab','home','#nav');await click('read','river');
  const bank=page.locator('w').filter({hasText:/^banks$/}).first();
  await bank.click();await page.waitForSelector('.gloss');
  await click('markWord');
  assert.equal((await read()).length,1);
  await bank.click();await page.waitForSelector('.gloss');
  const markWord=page.locator('#sheet [data-do="markWord"]');
  assert.equal(await markWord.getAttribute('aria-label'),'移除原句书签');
  assert.ok(await markWord.evaluate(b=>b.classList.contains('filled')));
  await click('close',undefined,'#sheet');await click('back');
  assert.deepEqual(errors,[]);
  console.log('PASS bookmark notes: reader contents add, escape, reload persistence, edit, clear, jump, legacy mark, narrow wrap, word panel state');
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
