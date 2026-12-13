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
  await click('settings');await click('pref','theme:night');await click('close');await settle();await screen('night');
  await click('settings');await click('pref','theme:light');await click('pref','mode:scroll');await click('close');await settle();assert.ok(await visible(next.at),'anchor after scrolling mode');
  console.log('PASS responsive, dictionary, bookmark, resizing, swipe, reload',before,after,saved.at,next.at);
  await click('quiz');await click('answer','0,1');assert.match(await page.innerText('#sheet'),/回答正确/);await screen('quiz');await click('quiz','1');await click('answer','1,0');assert.match(await page.innerText('#sheet'),/答对 2 \/ 2/);await click('close');await click('back');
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
  const rssFile=process.env.FEED_FIXTURE||'.dsh/feed-test.xml';const raw=fs.existsSync(rssFile)?fs.readFileSync(rssFile,'utf8'):`<rss><channel><item><title>A test of a river</title><link>https://www.nasa.gov/article/river/</link><description>${'The river flows in its winding path through a field. '.repeat(8)}</description></item></channel></rss>`;
  let offline=false,requests=0;await page.route('https://www.nasa.gov/feed/',r=>{requests++;return offline?r.abort():r.fulfill({contentType:'application/xml',headers:{'Access-Control-Allow-Origin':'*'},body:raw})});
  const sync=async()=>{await click('sync');await click('download')};await sync();await page.waitForSelector('.pill.on[data-v="更新"]');const n=await page.locator('.article').count();assert.ok(n>0&&n<=8);await sync();await page.getByText('已是最新内容').waitFor();assert.equal(await page.locator('.article').count(),n);
  offline=true;await sync();await page.getByText('暂时无法更新').waitFor();await click('close');await page.reload();await page.waitForSelector('.hero');await click('filter','更新');assert.equal(await page.locator('.article').count(),n);assert.equal(requests,3);
  await click('read');await page.waitForSelector('#reader:not([hidden])');assert.ok((await page.innerText('#flow')).length>250);await click('back');console.log('PASS RSS response replay, duplicate prevention, offline fallback, persisted articles:',n);
  await click('filter','精选');await click('search');await page.fill('#q','blurry');await click('doSearch');assert.equal(await page.locator('.article').count(),1);
  await click('clearSearch');await page.setViewportSize({width:320,height:640});await noOverflow();await click('read','river');await click('settings');await click('pref','mode:page');await click('close');await settle();await noOverflow();
  assert.deepEqual(errors,[]);console.log('PASS search, small phone, no page exceptions');
 }catch(e){await screen('failure');console.error('State:',await page.evaluate(()=>[document.querySelector('#bar')?.innerText,document.querySelector('#percent')?.innerText,document.querySelector('#sheet')?.innerText.slice(0,220),document.querySelector('#notice')?.innerText,document.querySelector('#track')?.scrollLeft,document.querySelector('#track')?.scrollWidth]));throw e}
 finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
