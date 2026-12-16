'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {launch}=require('./imports.cjs');

async function run(){
 const browser=await launch(),errors=[];
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'zh-CN'});
 const cdp=await page.context().newCDPSession(page);
 page.setDefaultTimeout(5000);page.on('pageerror',e=>errors.push(e.message));
 fs.mkdirSync('previews',{recursive:true});
 const screen=name=>page.screenshot({path:`previews/${name}.png`});
 const action=(a,v,root='')=>page.locator(`${root} [data-do="${a}"]${v==null?'':`[data-v="${v}"]`}`).first();
 const click=(...args)=>action(...args).click();
 const settle=()=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
 const advance=ms=>page.evaluate(ms=>window.testNow+=ms,ms);
 const stats=()=>page.locator('.studyStats strong').allTextContents();
 const summary=()=>page.evaluate(()=>JDStudy.create().summary());
 const visible=()=>page.evaluate(()=>{
   const t=document.getElementById('track').getBoundingClientRect();
   return [...document.querySelectorAll('#flow w')].filter(w=>[...w.getClientRects()].some(r=>r.right>t.left&&r.left<t.right&&r.bottom>t.top&&r.top<t.bottom)).map(w=>w.dataset.i);
 });
 const mode=async value=>{await click('settings');await click('pref','mode:'+value);await click('close');await settle()};
 const swipe=async(dx,dy)=>{
   for(let i=0;i<=4;i++)await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x:160+dx*(i/4-.5),y:270+dy*(i/4-.5)}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await settle();
   await advance(300);
 };
 const down=()=>swipe(4,146),up=()=>swipe(4,-146),left=()=>swipe(-140,4),right=()=>swipe(140,4);
 const trace=async(points,second=false,cancel=false)=>{
   for(const [i,[x,y]] of points.entries()){
     const touchPoints=[{x,y,id:1}];if(second)touchPoints.push({x:x+40,y,id:2});
     await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints});
   }
   await cdp.send('Input.dispatchTouchEvent',{type:cancel?'touchCancel':'touchEnd',touchPoints:[]});
   await settle();await advance(300);
 };
 const marker=p=>action('paragraph',p);
 const choose=async p=>{
   await page.waitForSelector('.pages .paraNumber');
   // Turn pages explicitly. Scrolling a hidden CSS column into view would bypass the reader.
   for(let i=0;i<20;i++){
     const side=await marker(p).evaluate(b=>{
       const r=b.getBoundingClientRect(),t=document.getElementById('track').getBoundingClientRect();
       return r.left>=t.right?1:r.right<=t.left?-1:0;
     });
     if(!side)break;
     await click(side>0?'next':'prev');
   }
   await marker(p).tap();await page.waitForSelector(`.paraNumber[data-v="${p}"][aria-pressed="true"]`);
 };
 const verifyPair=async(p,en,zh)=>{
   await page.waitForSelector('.translationText');assert.equal(await page.textContent('#sheet h2'),`第 ${p+1} 段 · 整段翻译`);
   assert.equal(await page.textContent('.translationSource'),en);assert.equal(await page.textContent('.translationText'),zh);
 };
 try{
   // Freeze wall time only. Animation frames and real touch dispatch still use Chromium's clock.
   await page.addInitScript(()=>{window.testNow=+new Date(2026,6,20,10);Date.now=()=>window.testNow});
   await page.goto(pathToFileURL(path.resolve('web/index.html')).href);await page.waitForSelector('.hero');
   assert.deepEqual(await stats(),['0 秒','0','0']);assert.match(await page.innerText('#overview'),/连续学习 0 天.*待复习 0 个/s);
   const periods=page.locator('.studyHead button');
   assert.deepEqual(await periods.allTextContents(),['今天','近7天','近30天']);
   const picked=()=>page.locator('.studyHead [aria-pressed=true]').textContent();
   assert.equal(await picked(),'今天');
   await click('read','river');await settle();const initial=await visible();assert.ok(initial.length>0);
   assert.equal(await marker(0).isVisible(),true);assert.equal((await summary()).words,initial.length);
   await advance(4000);await page.evaluate(()=>jianduSave());await advance(8000);await page.evaluate(()=>jianduResume());
   await advance(6000);await click('settings');await advance(4000);await click('close');await settle();
   await advance(3000);await click('back');assert.deepEqual(await stats(),['13 秒',String(initial.length),'0']);
   await click('read','river');await settle();assert.equal((await summary()).words,initial.length);
   await click('next');await settle();const second=await visible();
   const viewed=new Set([...initial,...second]);assert.ok(viewed.size>initial.length);assert.equal((await summary()).words,viewed.size);
   await click('prev');await settle();assert.equal((await summary()).words,viewed.size);
   await page.locator('w.note').filter({hasText:/^banks$/}).first().tap();await page.waitForSelector('.sense');
   assert.match(await page.innerText('.sense'),/河岸/);await click('toggleWord');await click('close');await click('back');
   assert.match(await page.innerText('#overview'),/连续学习 1 天.*待复习 1 个/s);
   await click('tab','words','#overview');await click('review');await click('reveal');await click('rate','1');await click('close');await click('tab','home','#nav');
   assert.match(await page.innerText('#overview'),/待复习 0 个/);
   await click('read','river');await page.locator('#track').evaluate(t=>t.scrollTop=t.scrollHeight);await settle();
   const end=await visible();await click('back');
   assert.deepEqual(await stats(),['13 秒',String(new Set([...viewed,...end]).size),'1']);
   assert.ok((await summary()).words<391,'a jump to the end must not count skipped words');
   await click('read','river');await click('finish');await page.reload();await page.waitForSelector('.hero');
   assert.deepEqual(await stats(),['13 秒',String(new Set([...viewed,...end]).size),'1']);
   // Reload resets the fake clock to 10:00. Advance to the actual due instant saved by the review.
   const due=await page.evaluate(()=>JSON.parse(localStorage.getItem('jd.words'))[0].due);
   await advance(due-await page.evaluate(()=>Date.now()));await page.evaluate(()=>jianduResume());
   assert.deepEqual(await stats(),['0 秒','0','0']);assert.match(await page.innerText('#overview'),/连续学习 1 天.*待复习 1 个/s);
   const yesterdayWords=new Set([...viewed,...end]).size;
   await click('studyPeriod','7');assert.equal(await picked(),'近7天');
   assert.deepEqual(await stats(),['13 秒',String(yesterdayWords),'1']);
   await click('read','river');await settle();const todayWords=(await visible()).length;await advance(2000);
   await click('back');assert.equal((await summary()).completed,0);
   assert.equal(await picked(),'近7天');assert.deepEqual(await stats(),['15 秒',String(yesterdayWords+todayWords),'1']);
   assert.match(await page.innerText('#overview'),/连续学习 2 天.*待复习 1 个/s);await screen('study-after-reading');
   await advance(6*86400000);await page.evaluate(()=>jianduResume());
   assert.deepEqual(await stats(),['2 秒',String(todayWords),'0']);
   await click('studyPeriod','30');assert.equal(await picked(),'近30天');
   assert.deepEqual(await stats(),['15 秒',String(yesterdayWords+todayWords),'1']);
   assert.match(await page.innerText('#overview'),/连续学习 0 天.*待复习 1 个/s);
   await click('studyPeriod','1');assert.deepEqual(await stats(),['0 秒','0','0']);
   await page.setViewportSize({width:320,height:568});await settle();
   assert.ok(await page.locator('.studyHead').evaluate(h=>h.scrollWidth<=h.clientWidth&&h.clientHeight<=45));
   console.log('PASS foreground time, pause and dialog exclusion, visible positions, review, completion, restart, rollover, 7/30-day totals and 320px controls');

   const stories=await page.evaluate(()=>window.stories.map(s=>({en:s.text.split(/\n+/),zh:storyTranslations[s.id]})));
   for(const d of stories){assert.equal(d.en.length,d.zh.length);assert.ok(d.zh.every(z=>/[\u4e00-\u9fff]/.test(z)))}
   await click('read','river');await click('contents');await click('toAnchor','-1');
   await mode('page');
   const first=stories[0];assert.equal(await page.locator('.paraNumber').count(),first.en.length);
   assert.equal(await marker(0).getAttribute('data-number'),'①');assert.equal(await marker(1).getAttribute('data-number'),'②');
   assert.deepEqual(await page.locator('#flow p[data-p]').allTextContents(),first.en);
   assert.ok(await page.locator('p[data-p="0"]').evaluate(p=>p.getClientRects().length>1),'first paragraph must span columns');
   const pos=()=>page.textContent('#percent'),start=await pos();
   const beforeTurn=await summary(),visibleFirst=await visible();
   await marker(0).click();assert.equal(await marker(0).getAttribute('aria-pressed'),'true');
   await marker(0).click();assert.equal(await marker(0).getAttribute('aria-pressed'),'false');
   await down();assert.equal(await page.isHidden('#sheet'),true);await up();assert.equal(await page.isHidden('#sheet'),true);assert.equal(await pos(),start);
   await choose(0);await screen('paragraph-selected');await swipe(0,-33);await swipe(90,90);await swipe(0,33);
   assert.equal(await page.isHidden('#sheet'),true,'short or diagonal swipes must not open translation');
   assert.equal(await page.textContent('#readingLabel'),'第 1 段 · 上滑翻译');
   await trace([[150,200],[90,200],[100,300],[140,360]]); // horizontal, then down
   await trace([[150,200],[150,325],[150,270]]); // release after retracting
   await trace([[150,200],[150,275],[150,330]],true);
   await trace([[150,200],[150,330]],false,true);
   assert.equal(await page.isHidden('#sheet'),true);assert.equal(await pos(),start);
   await up();await verifyPair(0,first.en[0],first.zh[0]);assert.equal(await pos(),start);
   assert.match(await page.textContent('.translationText'),/一分不差。$/);await screen('paragraph-translated');
   await swipe(4,146); // swipe down closes the translation without moving the page
   assert.equal(await page.isHidden('#sheet'),true);assert.equal(await pos(),start);
   assert.equal(await marker(0).getAttribute('aria-pressed'),'true');
   await swipe(-215,7);assert.notEqual(await pos(),start);assert.equal(await page.isHidden('#sheet'),true);
   assert.equal(await marker(0).getAttribute('aria-pressed'),'true');await up();await verifyPair(0,first.en[0],first.zh[0]);await click('close');
   const continuation=await pos(),label=await action('paragraphStatus',0).boundingBox();
   const x=label.x+label.width/2,y=label.y+label.height/2;
   await trace([[x,y],[x,y+120]]);await trace([[x,y],[x+80,y]]);
   assert.equal(await page.isHidden('#sheet'),true);assert.equal(await pos(),continuation);
   assert.equal(await marker(0).getAttribute('aria-pressed'),'true');
   await up();await verifyPair(0,first.en[0],first.zh[0]);await click('close');
   await action('paragraphStatus',0).tap();await page.waitForSelector('.paraNumber[data-v="0"][aria-pressed="false"]');
   assert.equal(await page.textContent('#readingLabel'),'第 1 段 · 接上页');
   await up();assert.equal(await page.isHidden('#sheet'),true);await down();assert.equal(await page.isHidden('#sheet'),true);
   await action('paragraphStatus',0).tap();await page.waitForSelector('.paraNumber[data-v="0"][aria-pressed="true"]');
   await up();await verifyPair(0,first.en[0],first.zh[0]);await click('close');
   assert.ok((await summary()).words>=beforeTurn.words);
   assert.ok((await summary()).words>=new Set([...visibleFirst,...await visible()]).size,'visible words from both columns must be counted');
   await choose(1);assert.equal(await marker(0).getAttribute('aria-pressed'),'false');await up();await verifyPair(1,first.en[1],first.zh[1]);
   assert.match(await page.textContent('.translationText'),/大洪水。$/);await click('close');
   await marker(1).tap();await up();assert.equal(await page.isHidden('#sheet'),true);
   await choose(1);await swipe(215,3);assert.equal(await pos(),start);
   assert.equal(await marker(1).getAttribute('aria-pressed'),'false');await up();assert.equal(await page.isHidden('#sheet'),true);
   await choose(0);await mode('scroll');assert.equal(await marker(0).isVisible(),true);
   assert.equal(await marker(0).getAttribute('aria-pressed'),'false');
   await click('contents');await click('toAnchor','-1');await settle();
   const track=page.locator('#track'),top=()=>track.evaluate(t=>t.scrollTop);
   const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('jd.history')).river);
   const snap=async()=>({top:await top(),pct:await page.textContent('#percent'),offset:(await saved()).offset});
   await left();await right();assert.equal(await page.isHidden('#sheet'),true);assert.equal(await marker(0).getAttribute('aria-pressed'),'false');
   await marker(0).tap();await page.waitForSelector('.paraNumber[data-v="0"][aria-pressed="true"]');await settle();
   assert.equal(await page.textContent('#readingLabel'),'第 1 段 · 左右滑动翻译');
   let before=await snap();assert.equal(before.top,0);
   await swipe(4,146);assert.equal(await page.isHidden('#sheet'),true);
   assert.equal(await marker(0).getAttribute('aria-pressed'),'true');
   await track.evaluate(t=>t.scrollTop=0);await settle();before=await snap();
   // Left swipe opens; right swipe closes. Position, selection and progress stay put.
   await left();await verifyPair(0,first.en[0],first.zh[0]);
   assert.deepEqual(await snap(),before);
   await left();assert.equal(await page.isHidden('#sheet'),false,'same-direction swipe must not close');
   await swipe(4,120);assert.equal(await page.isHidden('#sheet'),false,'vertical swipe must not close in scroll mode');
   await right();assert.equal(await page.isHidden('#sheet'),true);
   assert.equal(await page.textContent('#readingLabel'),'第 1 段 · 左右滑动翻译');
   assert.equal(await marker(0).getAttribute('aria-pressed'),'true');assert.deepEqual(await snap(),before);
   await screen('paragraph-scroll-selected');
   // Right swipe opens; left swipe closes.
   await right();await verifyPair(0,first.en[0],first.zh[0]);assert.equal(await page.textContent('#sheet h2'),'第 1 段 · 整段翻译');
   await left();assert.equal(await page.isHidden('#sheet'),true);assert.deepEqual(await snap(),before);
   assert.equal(await marker(0).getAttribute('aria-pressed'),'true');
   await marker(0).tap();await page.waitForSelector('.paraNumber[data-v="0"][aria-pressed="false"]');
   assert.equal(await page.locator('#readingLabel [data-do="paragraphStatus"]').count(),0);
   await left();await right();assert.equal(await page.isHidden('#sheet'),true);
   // Reading resumes after closing: vertical scroll still advances progress.
   await track.evaluate(t=>t.scrollTop=220);await settle();await advance(400);assert.ok(await top()>=219);
   assert.notEqual(await page.textContent('#percent'),before.pct);
   await click('back');
   console.log('PASS ①/②, full text and direct selection on continuation pages, clearing, tap, reversal, turn, multitouch, cancel, paged up/down and scroll left/right translation gestures');

   await page.setViewportSize({width:390,height:844});await click('tab','discover','#nav');
   await click('discoverDownload','edition:bench');await page.locator('.discoverCard [data-do=read]').waitFor();
   await click('read',null,'.discoverCard');await mode('page');await choose(1);await up();
   const bench=await page.evaluate(()=>editions.find(d=>d.url==='edition:bench'));
   await verifyPair(1,bench.text.split('\n\n')[1],bench.translations[1]);await click('close');await click('back');await click('tab','home','#nav');
   console.log('PASS downloaded bilingual edition uses its own second paragraph entirely offline');

   const long=Array.from({length:48},(_,i)=>`Day ${i+1} brought a visitor to the station in the early morning.`).join(' ');
   const lines=['A river flows east.','A boat sails west.',long,...Array.from({length:19},(_,i)=>`Line number ${i+4}.`)];
   await click('addPublication');await click('import');const chooser=page.waitForEvent('filechooser');await click('choose');
   await (await chooser).setFiles({name:'Long paragraphs.txt',mimeType:'text/plain',buffer:Buffer.from(lines.join('\n\n'))});
   await page.waitForSelector('.pages .paraNumber');assert.equal(await marker(20).getAttribute('data-number'),'21');
   assert.ok(await marker(20).evaluate(b=>getComputedStyle(b,'::before').borderTopStyle==='solid'));
   assert.ok(await page.locator('p[data-p="2"]').evaluate(p=>p.getClientRects().length>3));
   // Emulate Android's WebMessagePort transport, including late and out-of-order replies.
   await page.evaluate(()=>{
     const c=new MessageChannel();window.requests=[];
     c.port1.onmessage=e=>window.requests.push(JSON.parse(e.data));
     window.reply=(i,payload)=>c.port1.postMessage(JSON.stringify({id:requests[i].id,...payload}));
     window.postMessage('jiandu-translation','*',[c.port2]);
   });
   await page.waitForFunction(()=>Translation.available());
   const request=async i=>{await page.waitForFunction(i=>window.requests.length>i,i);return page.evaluate(i=>window.requests[i],i)};
   const reply=(i,payload)=>page.evaluate(([i,payload])=>window.reply(i,payload),[i,payload]);
   await choose(0);await up();assert.equal((await request(0)).text,lines[0]);await click('close');
   await choose(1);await up();assert.equal((await request(1)).text,lines[1]);assert.equal((await request(1)).download,false);
   await reply(1,{error:'model'});await click('translateDownload');assert.equal((await request(2)).download,true);
   await reply(2,{text:'一艘船向西航行。'});await verifyPair(1,lines[1],'一艘船向西航行。');
   await reply(0,{text:'一条河向东流。'});await settle();await verifyPair(1,lines[1],'一艘船向西航行。');await click('close');
   await choose(2);await up();const chunks=[],translations=[];
   for(let i=3;i<16;i++){
     const q=await request(i);assert.ok(!q.download&&q.text.length<=800);chunks.push(q.text);
     const text=`翻译片段 ${i-2}。`;translations.push(text);await reply(i,{text});
     if(q.text.endsWith('morning.')&&chunks.join(' ').length>=long.length)break;
   }
   assert.ok(chunks.length>=4);assert.equal(chunks.join(' '),long);await verifyPair(2,long,translations.join(''));await click('close');
   const last=3+chunks.length;await up();await request(last);await page.evaluate(()=>jianduBack());await click('back');
   await reply(last,{text:'迟到的译文'});await settle();assert.equal(await page.evaluate(()=>requests.length),last+1);
   assert.equal(await page.isHidden('#sheet'),true);assert.deepEqual(errors,[]);
   console.log('PASS file chooser import, 21st marker, mock model consent, stale reply,',long.length,'characters in',chunks.length,'chunks, cancellation');
 }catch(e){await screen('bilingual-failure');console.error('Reader:',await page.textContent('#percent').catch(()=>''),errors);throw e}
 finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
