'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {launch}=require('./imports.cjs');
async function run(){
 const browser=await launch(),errors=[];
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'zh-CN'});
  page.setDefaultTimeout(5000);page.on('pageerror',e=>errors.push(e.message));
  const notice=()=>page.innerText('#notice');
  const bookmark=()=>page.locator('[data-do="bookmark"]').click();
  const failKey=key=>page.evaluate(key=>{
    window.__nativeSetItem=Storage.prototype.setItem;
    window.__failedWrites=0;
    Storage.prototype.setItem=function(name,value){
      if(name===key){window.__failedWrites++;throw new DOMException('quota exceeded','QuotaExceededError')}
      return window.__nativeSetItem.call(this,name,value);
    };
  },key);
  const restore=()=>page.evaluate(()=>{Storage.prototype.setItem=window.__nativeSetItem});
  await page.goto(pathToFileURL(path.resolve('web/index.html')).href);await page.waitForSelector('.hero');
  await page.locator('[data-do="read"][data-v="river"]').click();await page.waitForSelector('#reader:not([hidden])');
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(()=>localStorage.getItem('jd.marks')),null);

  // A failed bookmark save keeps the in-memory change, but its error toast must not be replaced.
  await failKey('jd.marks');
  await bookmark();
  assert.match(await notice(),/本地存储空间不足或不可用，部分更改未能保存/);
  assert.doesNotMatch(await notice(),/已收藏到书签/);
  assert.equal(await page.evaluate(()=>localStorage.getItem('jd.marks')),null);
  assert.ok(await page.locator('[data-do="bookmark"]').evaluate(b=>b.classList.contains('active')),'failed bookmark remains in memory');
  assert.ok(await page.evaluate(()=>window.__failedWrites>0));

  // Once storage recovers, the pending in-memory bookmark can be removed and persisted.
  await restore();
  await page.waitForFunction(()=>document.querySelector('#notice').hidden,{timeout:5500});
  await bookmark();
  assert.match(await notice(),/书签已移除/);
  assert.equal(await page.evaluate(()=>localStorage.getItem('jd.marks')),'[]');
  assert.equal(await page.locator('[data-do="bookmark"]').evaluate(b=>b.classList.contains('active')),false);

  // Study persistence failures use a dedicated warning and keep the previous saved record.
  const studyBefore=await page.evaluate(()=>localStorage.getItem('jd.study'));
  await failKey('jd.study');
  await page.evaluate(()=>window.jianduSave());
  assert.match(await notice(),/学习记录未能保存到本机/);
  assert.equal(await page.evaluate(()=>localStorage.getItem('jd.study')),studyBefore);
  await restore();
  await page.evaluate(()=>window.jianduResume());
  assert.deepEqual(errors,[]);
  console.log('PASS storage failures: error toast priority, in-memory state, recovery, study warning');
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
