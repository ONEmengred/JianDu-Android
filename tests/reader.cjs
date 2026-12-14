'use strict';
const {launch}=require('./imports.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const src=path.resolve('web'),dir=path.resolve('previews');
fs.mkdirSync(dir,{recursive:true});
async function run(){
 const browser=await launch();
 const errors=[];const mobile={width:390,height:844},tablet={width:1100,height:810};
 const page=await browser.newPage({viewport:mobile,hasTouch:true,isMobile:true,deviceScaleFactor:2,locale:'zh-CN'});
 page.setDefaultTimeout(4500);
 page.on('pageerror',e=>{console.log('PAGE ERROR',e);errors.push(e.message)});
 page.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text())});
 const screen=async name=>{await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:path.join(dir,name+'.png')})};
 const click=async (a,v)=>await page.locator(`[data-do="${a}"]${v==null?'':`[data-v="${v}"]`}`).first().click();
 const settle=()=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok())))));
 const readProgress=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('jd.history')).river);
 const visible=async i=>page.evaluate(i=>{const w=document.querySelector(`[data-i="${i}"]`),r=w.getBoundingClientRect(),t=document.querySelector('#track').getBoundingClientRect();return r.top<t.bottom&&r.bottom>t.top&&r.left<t.right&&r.right>t.left},i);
 const noOverflow=async()=>assert.equal(await page.evaluate(()=>{const el=document.querySelector('#library').hidden?document.querySelector('#reader'):document.querySelector('#shelf');return el.scrollWidth<=el.clientWidth+1}),true);
 try{
  await page.goto(pathToFileURL(path.join(src,'index.html')).href);await page.waitForSelector('.hero');await noOverflow();await screen('home');
  await page.setViewportSize(tablet);await settle();await noOverflow();await screen('tablet');await page.setViewportSize(mobile);await settle();
  await click('read','river');await settle();await screen('reader');
  // Back can run before the scroll event or the next animation frame.
  for(const [fraction,via] of [[.5,'button'],[1,'android'],[.237,'android'],[.999,'button'],[.01,'android'],[0,'button']]){
   const {top,max,saved}=await page.evaluate(({fraction,via})=>{
    const t=document.querySelector('#track'),max=t.scrollHeight-t.clientHeight;
    t.scrollTop=Math.round(max*fraction);
    const top=t.scrollTop;
    if(via==='android')window.jianduBack();else document.querySelector('[data-do="back"]').click();
    if(!document.querySelector('#reader').hidden)throw new Error('reader did not close');
    const saved=JSON.parse(localStorage.getItem('jd.history')).river;
    document.querySelector('[data-do="read"][data-v="river"]').click();
    return {top,max,saved};
   },{fraction,via});
   await settle();
   const restored=await page.locator('#track').evaluate(t=>t.scrollTop);
   assert.ok(max>0&&Math.abs(restored-top)<=1,JSON.stringify({via,top,max,saved,restored}));
   assert.equal(saved.done,top===max);assert.equal(saved.pct,top===max?100:Math.min(99,Math.round(100*top/max)));
   console.log('PASS immediate return',via,top,'->',restored,'of',max);
  }
  // Reopen and move again before even the first frame of the restored article.
  const rapid=await page.evaluate(()=>{
   const t=document.querySelector('#track'),read=()=>document.querySelector('[data-do="read"][data-v="river"]').click();
   t.scrollTop=t.scrollHeight;window.jianduBack();read();
   t.scrollTop=731;window.jianduBack();read();
   return t.scrollTop;
  });
  await settle();assert.equal(rapid,731);assert.equal((await readProgress()).done,false);
  const track=page.locator('#track');
  await track.evaluate(t=>t.scrollTop=812);await settle();
  const scrolled=await readProgress();assert.equal(scrolled.offset,812);assert.ok(scrolled.at>0);
  for(const [event,top] of [['pagehide',923],['pause',1047]]){
   const paused=await track.evaluate((t,{event,top})=>{
    t.scrollTop=top;
    if(event==='pause')window.jianduSave();else window.dispatchEvent(new Event('pagehide'));
    return JSON.parse(localStorage.getItem('jd.history')).river;
   },{event,top});
   assert.equal(paused.offset,top);assert.equal(paused.done,false);
  }
  await page.reload();await page.waitForSelector('.hero');await click('tab','history');await click('read','river');await settle();
  assert.equal(await track.evaluate(t=>t.scrollTop),1047,'reload and resume from history');
  console.log('PASS rapid reopen, scroll, pagehide, Android pause, history after reload');
  // Old records contain only a text anchor and completion status.
  await click('back');
  for(const done of [false,true]){
   await page.evaluate(({at,pct,done})=>localStorage.setItem('jd.history',JSON.stringify({river:{at,pct:done?100:pct,done,time:Date.now()}})),{...scrolled,done});
   await page.reload();await page.waitForSelector('.hero');await click('read','river');await settle();
   if(done)assert.ok(await track.evaluate(t=>t.scrollTop===t.scrollHeight-t.clientHeight),'legacy end');
   else assert.ok(await visible(scrolled.at),'legacy anchor');
   await click('back');
  }
  await click('read','river');await click('contents');await click('toAnchor','-1');await settle();
  assert.equal(await track.evaluate(t=>t.scrollTop),0);assert.equal((await readProgress()).done,false);
  console.log('PASS legacy anchor, legacy end, explicit jump overrides completion');
  const bank=page.locator('w').filter({hasText:/^banks$/}).first();await bank.click();await page.waitForSelector('.gloss');
  assert.match(await page.innerText('#sheet'),/河岸/);assert.match(await page.innerText('.gloss'),/银行/);
  assert.match(await page.innerText('.lookupHead'),/原形 bank · 名词/);
  const positions=await page.evaluate(async()=>Promise.all([['negotiate','There is a bend to negotiate.','There is a bend to ',stories[0].notes],['modest','A modest storm.','A ',stories[0].notes],['river','The river flows.','The '],['quickly','It moves quickly.','It moves ']].map(async args=>(await Dictionary.lookup(...args)).parts)));
  assert.match(positions[0],/动词/);assert.match(positions[1],/形容词/);assert.match(positions[2],/名词/);assert.match(positions[3],/副词/);
  console.log('PASS Chinese parts of speech',positions);
  await screen('dictionary');await click('toggleWord');await click('markWord');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('jd.words')).length),1);
  await click('next');await settle();await click('next');await settle();const saved=await readProgress();assert.ok(saved.at>10,JSON.stringify(saved));
  await click('bookmark');await click('settings');await click('size','1');await click('pref','mode:page');await click('close');await settle();
  assert.ok(await visible(saved.at),'first anchor must remain visible after repagination');
  await page.setViewportSize({width:844,height:390});await settle();assert.ok(await visible(saved.at),'anchor after landscape');
  await page.setViewportSize(mobile);await settle();assert.ok(await visible(saved.at),'anchor after portrait');
  const before=await page.innerText('#percent');
  const cdp=await page.context().newCDPSession(page);
  for(const [type,x] of [['touchStart',325],['touchMove',245],['touchMove',145],['touchMove',55],['touchEnd',0]])await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:354}]:[]});
  await settle();const after=await page.innerText('#percent');assert.notEqual(before,after,'horizontal swipe');
  const next=await readProgress();assert.ok(next.at>saved.at,JSON.stringify({saved,next}));
  await page.reload();await page.waitForSelector('.hero');await click('read','river');await settle();assert.ok(await visible(next.at),'restored after reload');
  assert.equal(await page.innerText('#percent'),after,'exact page and percentage after reopen');
  await click('next');const changed=await page.innerText('#percent');assert.notEqual(changed,after);
  await click('back');await click('read','river');await settle();assert.equal(await page.innerText('#percent'),changed);
  await click('prev');await settle();assert.equal(await page.innerText('#percent'),after);
  await click('settings');await click('pref','theme:night');await click('close');await settle();await screen('night');
  await click('settings');await click('pref','theme:light');await click('pref','mode:scroll');await click('close');await settle();assert.ok(await visible(next.at),'anchor after scrolling mode');
  console.log('PASS responsive, dictionary, bookmark, resizing, swipe, reload',before,after,saved.at,next.at);
  await click('quiz');await click('answer','0,1');assert.match(await page.innerText('#sheet'),/回答正确/);await screen('quiz');await click('quiz','1');await click('answer','1,0');assert.match(await page.innerText('#sheet'),/答对 2 \/ 2/);await click('close');await click('finish');
  assert.equal((await readProgress()).done,true);await click('read','river');await settle();
  assert.ok(await track.evaluate(t=>t.scrollTop===t.scrollHeight-t.clientHeight),'explicit finish opens at end');await click('back');
  await click('tab','marks');assert.equal(await page.locator('[data-do=jump]').count(),2);await click('jump');await settle();assert.ok(await visible(saved.at),'jump to bookmark');await click('back');await click('tab','history');assert.match(await page.innerText('#shelf'),/A River Needs Room/);
  await click('tab','words');await click('wordDetail');await click('note');await page.fill('#mine','河岸，注意介词 on');await click('saveNote');await click('close');await click('review');await click('reveal');assert.match(await page.innerText('#sheet'),/介词 on/);await click('rate','1');await click('close');assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('jd.words'))[0].level),1);
  console.log('PASS quiz, bookmarks, history, notes, recall');
  await click('tab','home');
  for(const filename of ['sample.docx','sample.pptx','sample.pdf','sample.txt','scan.pdf']){
   await page.setInputFiles('#file',path.resolve('tests/imports',filename));
   if(filename==='scan.pdf'){await page.getByText(/请先用 OCR/).first().waitFor();await click('close');continue}
   await page.waitForSelector('#reader:not([hidden])');assert.match(await page.innerText('#flow'),/A river runs through the city/);
   await page.locator('w').filter({hasText:/^bank$/i}).first().click();await page.waitForSelector('#sheet .sense');assert.match(await page.innerText('#sheet .sense'),/河岸/);await click('close');await click('back');
  }
  await page.reload();await page.waitForSelector('.hero');await click('filter','导入');assert.equal(await page.locator('.article').count(),4);await click('manage');await click('confirmDelete');await click('delete');await page.waitForFunction(()=>document.querySelectorAll('.article').length===3);console.log('PASS UI import DOCX/PPTX/PDF/TXT, OCR warning, inference, persistence and removal');
  await click('filter','精选');await click('search');await page.fill('#q','blurry');await click('doSearch');assert.equal(await page.locator('.article').count(),1);
  await click('clearSearch');await page.setViewportSize({width:320,height:640});await noOverflow();await click('read','river');await click('settings');await click('pref','mode:page');await click('close');await settle();await noOverflow();
  await page.evaluate(()=>{document.querySelector('#track').style.maxHeight='300px';document.querySelector('[data-do="finish"]').click()});
  assert.equal((await readProgress()).done,true,'finish during resize');
  await click('read','river');await settle();assert.match(await page.innerText('#percent'),/100%/);assert.ok(await page.isDisabled('[data-do=next]'));
  await click('contents');await click('toAnchor','-1');await click('settings');await click('pref','mode:scroll');await click('close');await settle();
  await track.evaluate(t=>{t.scrollTop=622;t.style.maxHeight='320px';window.jianduBack()});
  assert.equal((await readProgress()).offset,622,'pending scroll on resize before back');
  console.log('PASS exact page reopen, paged completion and resize during scroll');
  assert.deepEqual(errors,[]);console.log('PASS search, small phone, no page exceptions');
 }catch(e){await screen('failure');console.error('State:',await page.evaluate(()=>[document.querySelector('#bar')?.innerText,document.querySelector('#percent')?.innerText,document.querySelector('#sheet')?.innerText.slice(0,220),document.querySelector('#notice')?.innerText,document.querySelector('#track')?.scrollLeft,document.querySelector('#track')?.scrollWidth]));throw e}
 finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
