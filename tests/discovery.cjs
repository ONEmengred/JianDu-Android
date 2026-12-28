'use strict';
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {launch}=require('./imports.cjs');
const origin='https://appassets.androidplatform.net';
const home=origin+'/index.html',web=path.resolve('web');
const one='https://www.nasa.gov/article/river/',two='https://science.nasa.gov/missions/sky/',three='https://www.nasa.gov/article/rain/';
const short='https://www.nasa.gov/article/short/',link='https://www.nasa.gov/article/sharing/',alias='https://www.nasa.gov/article/alternate/',legacy='https://www.nasa.gov/article/legacy/',interrupted='https://www.nasa.gov/article/interrupted/';
const owid='https://ourworldindata.org/how-much-development-aid-is-spent-on-climate-change';
const owidFile=process.env.OWID_FIXTURE||'.dsh/owid-test.html';
const summary='Catalog excerpt only. Look for the wetland behind the hill.';
const item=(title,url,desc=summary)=>`<item><title>${title}</title><link>${url}</link><pubDate>Sat, 06 Jun 2026 12:00:00 GMT</pubDate><description><![CDATA[<p>${desc}</p>]]></description></item>`;
const feed=`<rss><channel>${item('River &amp; Road',one)}${item('Sky at Night',two,'Above the mountains.')}${item('Rain and Clouds',three,'The water cycle.')}${item('Short Story',short,'A short excerpt.')}${item('Repeat',one+'?ref=rss')}${item('Unsupported','https://example.org/other/')}</channel></rss>`;
const paragraph='A river runs through the city. The bank of the river is green. People follow the shape of the land to learn how the water moves over many years.';
function html(url){
 const title=url===one?'River &amp; Road':url===two?'Sky at Night':url===three?'Rain and Clouds':url===legacy?'Old Article':'Shared Article';
 const body=url===short?'<p>A short excerpt…</p>':Array.from({length:15},(_,i)=>`<p>${i+1}. ${paragraph}</p>`).join('')+'<h2>The final section</h2><p>The last sentence is available offline.</p>';
 return `<html><head><link rel="canonical" href="${url===alias?one:url}"></head><body><nav>Extra</nav><main><article><header><h1>${title}</h1></header><div class="entry-content"><img src="https://example.org/image.png"><script>window.articleScript=true</script>${body}<aside><p>Unrelated links</p></aside><footer><p>Footer text</p></footer></div></article></main></body></html>`;
}
const owidSample=fs.existsSync(owidFile)?fs.readFileSync(owidFile,'utf8'):null;
if(process.env.OWID_FIXTURE&&!owidSample)throw Error('Missing OWID replay input');
const owidPage=owidSample||`<main><article class="centered-article-container"><h1>Development aid for climate change</h1><h2 class="article-block__heading">Where does it go?</h2><p class="article-block__text">${paragraph.repeat(3)}</p><p>Navigation</p><p class="article-block__text">Thanks for editorial feedback and suggestions.</p></article></main>`;
async function realSamples(page){
 const files=['FEED_FIXTURE','NASA_MOTION_FIXTURE','NASA_SCIENCE_FIXTURE'].map((v,i)=>process.env[v]||['.dsh/feed-test.xml','.dsh/nasa-motion.html','.dsh/jd02-science.html'][i]);
 if(!files.every(f=>fs.existsSync(f))){
   if(process.env.FEED_FIXTURE||process.env.NASA_MOTION_FIXTURE||process.env.NASA_SCIENCE_FIXTURE)throw new Error('Missing NASA replay input');
   console.log('SKIP optional NASA replay (3 external files)');return;
 }
 const sources=files.map(f=>fs.readFileSync(f,'utf8'));
 const result=await page.evaluate(([feed,motion,science])=>{
   const catalog=Nasa.catalog(feed);
   function sample(name,html){
     const row=catalog.find(r=>r.title.includes(name));
     return {row,article:Nasa.article(html,row.url)};
   }
   return {count:catalog.length,samples:[sample('Basic Object Motion',motion),sample('Geminid Meteors over MAGIC Telescopes',science)]};
 },sources);
 const [motion,science]=result.samples;
 assert.match(motion.row.summary,/^We live in a world/);
 assert.match(science.row.summary,/^What[’']s crashing into Earth[’']s atmosphere/);
 const [a,b]=result.samples.map(s=>s.article);
 assert.ok(result.count>=2);assert.match(a.title,/Basic Object Motion/);
 assert.match(a.text,/Objects\n\nWe live in a world[\s\S]*Motion\n\nThe motion[\s\S]*Force\n\nWe can describe[\s\S]*does not rotate\.$/);
 assert.match(b.text,/What's crashing into Earth's atmosphere\?[\s\S]*Spain\.$/);
 for(const {row,article} of result.samples){
   assert.ok(row.n>100);assert.equal(row.n,article.n,article.title);assert.equal(row.level,article.level);
 }
 console.log('PASS NASA replay',result.count,'items, article lengths',a.text.length,b.text.length,'including final sentences, feed and saved word counts',motion.row.n,a.n,science.row.n,b.n);
 return {feed:sources[0],count:result.count,samples:result.samples,pages:new Map(result.samples.map(({row},i)=>[row.url,sources[i+1]]))};
}
async function run(){
 const browser=await launch(),page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'zh-CN'});
 page.setDefaultTimeout(5000);
 let offline=false,failSky=true,holdInterrupted=true,replay=null;
 const {promise:skyRequest,resolve:signalSky}=Promise.withResolvers();
 const {promise:retryGate,resolve:resume}=Promise.withResolvers();
 const {promise:interruptedRequest,resolve:signalInterrupted}=Promise.withResolvers();
 const {promise:interruptedGate,resolve:resumeInterrupted}=Promise.withResolvers();
 const calls=[],external=[],errors=[];
 page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 const action=(a,v,root='')=>page.locator(`${root} [data-do="${a}"]${v?`[data-v="${v}"]`:''}`).first();
 const click=(a,v,root)=>action(a,v,root).click();
 const tab=t=>click('tab',t,'#nav');
 const reload=async()=>{await page.goto(home);await page.waitForSelector('.hero')};
 const saved=()=>page.evaluate(()=>new Promise((resolve,reject)=>{
   const open=indexedDB.open('jiandu-library',1);open.onerror=()=>reject(open.error);
   open.onsuccess=()=>{const db=open.result,req=db.transaction('docs').objectStore('docs').getAll();req.onsuccess=()=>resolve(req.result);db.close()};
 }));
 const idle=()=>page.waitForFunction(()=>localStorage.getItem('jd.pendingArticles')==='[]');
 const noOverflow=async()=>assert.ok(await page.locator('#shelf').evaluate(s=>s.clientWidth>=s.scrollWidth-1));
 const snap=async name=>{fs.mkdirSync('previews',{recursive:true});await page.screenshot({path:`previews/${name}.png`})};
 // Fulfill only packaged resources and the two native endpoints. No outside network is needed.
 await page.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin!==origin){external.push(u.href);return route.abort()}
   if(!u.pathname.startsWith('/api/')){
     const asset=path.resolve(web,'.'+u.pathname);
     if(!asset.startsWith(web+path.sep)||!fs.existsSync(asset))return route.fulfill({status:404});
     return route.fulfill({path:asset});
   }
   const url=u.searchParams.get('url');calls.push(url||'feed');
   if(offline)return route.abort('internetdisconnected');
   if(u.pathname==='/api/feed')return route.fulfill({contentType:'text/plain',body:replay?.feed??feed});
   if(u.pathname!=='/api/article'||(replay&&!replay.pages.has(url)))return route.fulfill({status:404});
   if(url===owid)return route.fulfill({contentType:'text/plain',body:owidPage});
   if(url===two&&failSky){signalSky();await retryGate;return route.fulfill({status:502})}
   if(url===interrupted&&holdInterrupted){signalInterrupted();await interruptedGate;return route.abort('aborted')}
   return route.fulfill({contentType:'text/plain',headers:{'X-Article-URL':url},body:replay?replay.pages.get(url):html(url)});
 });
 try{
   await reload();assert.deepEqual(calls,[]);
   assert.doesNotMatch(await page.innerText('#shelf'),/基础|进阶|四级|六级/);
   const samples=await realSamples(page);
   // Each fragment still contains enough text to pass a length-only check.
   for(const broken of [html(one).split('</article>')[0],html(one).split('</html>')[0]]){
     await assert.rejects(page.evaluate(([raw,url])=>Nasa.article(raw,url),[broken,one]),/没有提取到完整正文/);
   }
   console.log('PASS truncated article and document rejected');
   await click('addPublication');assert.match(await page.innerText('#sheet'),/NASA.*Our World in Data/);
   await click('tab','discover','#sheet');assert.deepEqual(calls,[]);await noOverflow();
   assert.deepEqual(await page.locator('.discoverTopics button').allTextContents(),['全部','经济','社会','教育','科技','人文']);
   assert.equal(await page.locator('.discoverTopics .on').textContent(),'全部');
   assert.equal(await page.locator('.discoverCard').count(),5);
    const rows=await page.evaluate(()=>editions.map(d=>({...d,...Nasa.metrics(d.text),level:Difficulty.analyze(d.text).level})));
   const titles=()=>page.locator('.discoverCard .title').allTextContents();
   for(const [index,d] of rows.entries()){
     const card=page.locator('.discoverCard').nth(index);
     assert.equal(await card.locator('.title').textContent(),d.title);
     assert.equal(await card.locator('.desc').textContent(),d.zh);
     assert.equal(await card.locator('.meta').first().textContent(),`${d.topic} · 约 ${d.text.match(/[a-z]+(?:['’][a-z]+)*/ig).length} 词 · 预计阅读 ${Math.ceil(d.n/100)} 分钟`);
     assert.equal(await card.locator('.stars').textContent(),'★'.repeat(d.level)+'☆'.repeat(5-d.level));
   }
    assert.ok(new Set(rows.map(r=>r.level)).size>=2);
   await snap('discover-bilingual');
   await page.selectOption('#discoverSource','笺读双语');
   const firstRow=rows[0];
   await click('discoverTopic',firstRow.topic);await page.selectOption('#discoverLevel',String(firstRow.level));
   await page.evaluate(()=>editions[0].title+=' (revised)');
   await click('discoverRefresh');assert.deepEqual(await titles(),[firstRow.title+' (revised)']);
   await page.evaluate(title=>editions[0].title=title,firstRow.title);
   await click('discoverRefresh');assert.deepEqual(await titles(),[firstRow.title]);
   await page.selectOption('#discoverLevel','');
   for(const d of rows){
     await click('discoverTopic',d.topic);assert.deepEqual(await titles(),[d.title]);
     await page.selectOption('#discoverLevel',String(d.level%5+1));assert.deepEqual(await titles(),[]);
     await page.selectOption('#discoverLevel',String(d.level));assert.deepEqual(await titles(),[d.title]);
     await click('discoverRefresh');assert.deepEqual(await titles(),[d.title]);
     await click('discoverTopic','全部');assert.equal(await page.inputValue('#discoverSource'),'笺读双语');
     assert.equal(await page.inputValue('#discoverLevel'),String(d.level));
     assert.deepEqual(await titles(),rows.filter(r=>r.level===d.level).map(r=>r.title));
     await page.selectOption('#discoverLevel','');
   }
   assert.deepEqual(calls,[]);console.log('PASS all topics, actual bilingual metadata, 3-way filters, empty results, local refresh and reset only category');
   await page.selectOption('#discoverSource','NASA');
   await click('discoverRefresh');await page.waitForSelector('.discoverCard');
   assert.equal(await page.locator('.discoverCard').count(),4);
   assert.deepEqual(calls,['feed']);assert.deepEqual(await saved(),[]);
   await snap('discover');await page.setViewportSize({width:320,height:640});await noOverflow();
   assert.ok(await page.locator('.discoverTopics').evaluate(t=>t.scrollWidth<=t.clientWidth&&new Set([...t.children].map(b=>b.offsetTop)).size===1));
   assert.ok(await page.locator('.discoverFilters').evaluate(f=>f.children[0].offsetTop===f.children[1].offsetTop));
   assert.ok(await page.locator('.discoverCard>.row').evaluateAll(rows=>rows.every(r=>{
     const [preview,download]=r.querySelectorAll('button');
     const p=preview.getBoundingClientRect(),d=download.getBoundingClientRect(),box=r.getBoundingClientRect();
     return p.left>box.left+box.width/4&&p.right<=d.left&&Math.abs(d.right-box.right)<1&&Math.abs(p.top-d.top)<2;
   })));
   assert.match(await page.locator('.discoverText .desc').first().textContent(),/中文标题需在应用内翻译/);
   await page.setViewportSize({width:1100,height:810});await noOverflow();await snap('discover-tablet');
   await page.setViewportSize({width:390,height:844});
   await page.fill('#discoverQ','WETLAND');assert.equal(await page.locator('.discoverCard').count(),1);
   await click('discoverPreview',one);assert.match(await page.innerText('#sheet'),/River & Road/);assert.match(await page.innerText('#sheet'),/Catalog excerpt/);
   assert.deepEqual(calls,['feed']);await click('close');assert.deepEqual(await saved(),[]);
   await page.fill('#discoverQ','');await click('discoverPreview',one);await click('discoverDownload',one,'#sheet');await idle();
   const [river]=await saved();assert.equal(river.url,one);assert.ok(river.full);assert.ok(river.date);
   assert.match(river.text,/The last sentence is available offline\.$/);assert.doesNotMatch(river.text,/Catalog excerpt|Footer text|Unrelated links/);
   assert.deepEqual(calls,['feed',one]);assert.equal(await page.evaluate(()=>window.articleScript),undefined);
   console.log('PASS explicit refresh, recent catalog, search, preview, selected full text only');
   await click('discoverPick');await click('discoverSelect',two);await click('discoverSelect',three);
   await page.fill('#discoverQ','Sky');await page.getByText('已选 2 篇').waitFor();await click('discoverBatch');
   await page.getByText(/正在下载 · 已处理 0 \/ 2/).waitFor();await skyRequest;
   assert.deepEqual(calls,['feed',one,two]);resume();await page.waitForSelector('.failed.row');
   await page.waitForFunction(()=>document.querySelector('.downloadStatus .barline')===null);
   assert.deepEqual(calls,['feed',one,two,three]);assert.equal((await saved()).length,2);
   await page.fill('#discoverQ','');failSky=false;await click('discoverDownload',two,'.failed');await idle();
   assert.equal((await saved()).length,3);assert.equal(calls.at(-1),two);
   await click('discoverDownload',short);await page.getByText(/没有提取到完整正文/).first().waitFor();assert.equal((await saved()).length,3);
   await click('discoverDismiss',short);await idle();
   console.log('PASS queued multiselect, independent failure and retry, insufficient content rejected');
   await click('discoverPaste');await page.fill('#discoverUrl','https://example.org/read/');await click('discoverConfirm');
   await page.getByText(/未识别到支持/).waitFor();await page.fill('#discoverUrl',link+'?utm_source=test#p');await click('discoverConfirm');
   assert.equal(calls.includes(link),false);await click('discoverDownload',link,'#sheet');await idle();assert.equal((await saved()).length,4);
   await page.evaluate(url=>window.jianduShare(`Read this ${url}#news`),alias);await page.getByText('确认文章链接').waitFor();
   assert.equal(calls.includes(alias),false);await click('discoverDownload',alias,'#sheet');await idle();assert.equal((await saved()).length,4);
   await page.evaluate(url=>window.jianduShare(url+'?v=1'),alias);await action('read',river.id,'#sheet').waitFor();await click('close');
   assert.equal(calls.filter(u=>u===alias).length,1);
   console.log('PASS pasted links, explicit share confirmation, canonical deduplication');
   offline=true;await click('discoverRefresh');await page.getByText(/已保留上次的目录/).waitFor();const before=calls.length;
   await reload();await tab('discover');await page.selectOption('#discoverSource','NASA');assert.equal(await page.locator('.discoverCard').count(),4);
   await tab('home');await click('filter','下载');assert.equal(await page.locator('.article').count(),4);await click('read',river.id);
   assert.match(await page.innerText('#flow'),/The last sentence is available offline/);
   await page.locator('w').filter({hasText:/^bank$/i}).first().click();await page.waitForSelector('#sheet .sense');assert.match(await page.innerText('#sheet .sense'),/河岸/);
   await click('toggleWord');await click('close');await click('next');await click('bookmark');
   const top=await page.locator('#track').evaluate(t=>t.scrollTop);assert.ok(top>0);await click('back');await reload();
   await tab('history');await click('read',river.id);assert.equal(await page.locator('#track').evaluate(t=>t.scrollTop),top);
   await click('back');await tab('words');await click('wordDetail');assert.match(await page.innerText('#sheet'),/河岸/);await click('close');
   await tab('marks');await click('jump');await page.waitForSelector('#flow .found');await click('back');assert.equal(calls.length,before);
   console.log('PASS offline restart, cached catalog, shelf, complete text, dictionary, words, progress and bookmarks');
   offline=false;
   await page.evaluate(url=>new Promise((resolve,reject)=>{
     const req=indexedDB.open('jiandu-library',1);
     req.onsuccess=()=>{
       const db=req.result,tx=db.transaction('docs','readwrite');
       tx.objectStore('docs').put({id:'legacy',title:'Old Article',text:'Previous content',kind:'更新',topic:'NASA',url,added:1});
       tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error);
       const h=JSON.parse(localStorage.getItem('jd.history')),m=JSON.parse(localStorage.getItem('jd.marks'));
       h.legacy={at:25,pct:12,time:1};m.push({id:'legacy',uid:'oldMark',at:25,line:'old sentence',pct:12,time:1});
       localStorage.setItem('jd.history',JSON.stringify(h));localStorage.setItem('jd.marks',JSON.stringify(m));
     };
   }),legacy);
   await reload();await click('filter','下载');await click('manage','legacy');await click('discoverPreview',legacy,'#sheet');await click('discoverDownload',legacy,'#sheet');await idle();
   const old=(await saved()).filter(d=>d.url===legacy);assert.equal(old.length,1);assert.equal(old[0].id,'legacy');assert.equal(old[0].full,true);
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('jd.history')).legacy.at),25);
   await tab('marks');await click('jump','oldMark');await page.waitForSelector('[data-i="25"].found');
    console.log('PASS legacy document upgrade preserves identity, progress and bookmark');
   await click('back');await tab('discover');
   const beforeInterrupt=calls.length;
   await page.evaluate(url=>window.jianduShare(url),interrupted);
   await page.getByText('确认文章链接').waitFor();assert.equal(calls.length,beforeInterrupt);
   await click('discoverDownload',interrupted,'#sheet');await interruptedRequest;
   assert.deepEqual(calls.slice(beforeInterrupt),[interrupted]);
   await reload();resumeInterrupted();await tab('discover');
   await page.getByText('下载已中断，请重试。').waitFor();
   assert.equal((await saved()).some(d=>d.url===interrupted),false);
   assert.deepEqual(calls.slice(beforeInterrupt),[interrupted]);
   holdInterrupted=false;await click('discoverDownload',interrupted,'.failed');await idle();
   const recovered=(await saved()).filter(d=>d.url===interrupted);
   assert.equal(recovered.length,1);assert.equal(recovered[0].full,true);
   assert.deepEqual(calls.slice(beforeInterrupt),[interrupted,interrupted]);
   console.log('PASS interrupted request leaves no partial article and requires manual retry');
   await tab('home');await click('addPublication');await click('discoverPaste');
   await page.fill('#discoverUrl','https://ourworldindata.org/grapher/co2-emissions');await click('discoverConfirm');
   await page.getByText(/未识别到支持/).waitFor();const startOwid=calls.length;
   await page.fill('#discoverUrl',owid+'/?ref=test#data');await click('discoverConfirm');
   assert.ok((await page.innerText('#sheet')).includes('Our World in Data'));assert.equal(calls.length,startOwid);
   await click('discoverDownload',owid,'#sheet');await idle();assert.deepEqual(calls.slice(startOwid),[owid]);
   const owidDoc=(await saved()).find(d=>d.url===owid);assert.equal(owidDoc.source,'Our World in Data');
   assert.ok(owidDoc.text.includes('editorial feedback and suggestions.'));assert.doesNotMatch(owidDoc.text,/\nNavigation\n/);
   if(owidSample){
     // The acknowledgments are followed by the author's footnotes.
     assert.ok(owidDoc.text.endsWith('are decent estimates.'));
     const paragraphs=await page.evaluate(html=>{
       const t=document.createElement('template');t.innerHTML=html;
       return [...t.content.querySelectorAll('article.centered-article-container p.article-block__text')].map(p=>p.textContent.replace(/\s+/g,' ').trim());
     },owidPage);
     assert.ok(paragraphs.length>=52);
     for(const text of paragraphs)assert.ok(owidDoc.text.includes(text),text.slice(0,75));
   }
   offline=true;await reload();await click('filter','下载');await click('read',owidDoc.id);
   assert.equal((await page.locator('#flow p[data-p]').allTextContents()).join('\n\n'),owidDoc.text);
   assert.match(await page.innerText('#flow .topic'),/Our World in Data/);await click('back');
   console.log('PASS OWID',owidSample?'publisher replay':'fixture',owidDoc.title,owidDoc.n,'words, paste, confirm, offline text through last sentence');
   await tab('discover');await page.selectOption('#discoverSource','笺读双语');
   for(const d of rows){
     await click('discoverPreview',d.url,'.discoverCard .row');
     assert.equal(await page.textContent('.previewTitle'),d.title);assert.equal(await page.textContent('#sheet .sheetText'),d.text.split('\n')[0]);
     await click('discoverDownload',d.url,'#sheet');await idle();
     const doc=(await saved()).find(r=>r.url===d.url);assert.equal(doc.text,d.text);assert.deepEqual(doc.translations,d.translations);
   }
   await reload();await click('filter','下载');const library=await saved();
   for(const row of rows){
     const doc=library.find(d=>d.url===row.url);await click('read',doc.id);
     assert.equal(await page.textContent('#flow h1'),row.title);assert.equal((await page.locator('#flow p[data-p]').allTextContents()).join('\n\n'),row.text);
     await click('back');
   }
   assert.deepEqual(calls.slice(startOwid),[owid]);console.log('PASS five per-article previews, saved texts, translations and offline shelf');
   // Two sources with the same level and topic. Give NASA two topics at this level and one harder text.
   const easy=rows.find(d=>d.topic==='社会'),hard=rows.find(d=>d.topic==='科技');
   const rss=(title,url,body)=>item(title,url).replace('</item>',`<content:encoded><![CDATA[<p>${body}</p>]]></content:encoded></item>`);
   const catalog=(title)=>`<rss xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel>${rss(title,one+'short/',easy.text)}${rss('Community buses',two+'short/',easy.text)}${rss('Community weather instruments',three+'long/',hard.text)}</channel></rss>`;
   offline=false;replay={feed:catalog('History of a road'),pages:new Map()};
   await tab('discover');await page.selectOption('#discoverSource','NASA');await click('discoverRefresh');await page.getByText('History of a road').waitFor();
    await page.evaluate(catalogTitles=>{
      const c=new MessageChannel();window.titleRequests=[];let installed=false;
      c.port1.onmessage=({data})=>{
        const q=JSON.parse(data);window.titleRequests.push(q);installed||=q.download;
        const isTitle=catalogTitles.includes(q.text);
        const reply=()=>c.port1.postMessage(JSON.stringify(installed?{id:q.id,text:(isTitle?'中文 · ':'中文简介 · ')+q.text}:{id:q.id,error:'model'}));
        if(q.text==='Community buses')window.finishTitle=reply;else reply();
      };
      window.postMessage('jiandu-translation','*',[c.port2]);
    },['History of a road','Community buses','Community weather instruments','History of a new road']);
    await action('discoverTranslate').waitFor();assert.deepEqual(await page.evaluate(()=>titleRequests.map(r=>r.download)),[false]);
    assert.equal(await page.evaluate(()=>titleRequests[0].text),'History of a road');
    assert.match(await page.locator('.discoverCard .desc').first().textContent(),/中文标题待翻译/);
    assert.match(await page.locator('.discoverCard .intro').first().textContent(),/Catalog excerpt/);
    assert.ok(!(await page.evaluate(()=>JSON.parse(localStorage.getItem('jd.catalog')).rows.some(r=>r.introZh))));
    await click('discoverTranslate');await page.waitForFunction(()=>!!window.finishTitle);
    await page.getByText('中文 · History of a road',{exact:true}).waitFor();
    await page.fill('#discoverQ','中文 · History');assert.deepEqual(await titles(),['History of a road']);
    await page.fill('#discoverQ','');await page.evaluate(()=>window.finishTitle());
    await page.getByText('中文 · Community buses',{exact:true}).waitFor();
    await page.getByText('中文 · Community weather instruments',{exact:true}).waitFor();
    assert.deepEqual(await page.evaluate(()=>titleRequests.map(r=>r.download)),[false,true,false,false,false,false,false]);
    assert.deepEqual(await page.evaluate(()=>titleRequests.filter(r=>r.text.startsWith('Catalog excerpt')).map(r=>r.download)),[false,false,false]);
    await page.waitForFunction(()=>{
      const c=JSON.parse(localStorage.getItem('jd.catalog')||'{}');
      return c.rows?.length===3&&c.rows.every(r=>r.zh&&r.introZh);
    });
    assert.equal(await page.locator('.discoverCard .intro').first().textContent(),'中文简介 · Catalog excerpt only. Look for the wetland behind the hill.');
    await click('discoverTopic','社会');await page.selectOption('#discoverLevel',String(easy.level));
    assert.deepEqual(await titles(),['Community buses']);await page.selectOption('#discoverSource','');
    assert.ok((await titles()).includes(easy.title));await page.selectOption('#discoverSource','NASA');
    const refreshAt=calls.length;replay.feed=catalog('History of a new road');await click('discoverRefresh');
    await page.waitForFunction(()=>window.titleRequests.length===9);
    assert.deepEqual(await titles(),['Community buses']);assert.deepEqual(calls.slice(refreshAt),['feed']);
    await click('discoverTopic','全部');assert.deepEqual(await titles(),['History of a new road','Community buses']);
    assert.equal(await page.inputValue('#discoverSource'),'NASA');assert.equal(await page.inputValue('#discoverLevel'),String(easy.level));
    await page.getByText('中文 · History of a new road',{exact:true}).waitFor();
    await page.waitForFunction(()=>{
      const c=JSON.parse(localStorage.getItem('jd.catalog')||'{}');
      const r=c.rows?.find(r=>r.title==='History of a new road');
      return r&&r.zh&&r.introZh;
    });
    offline=true;await reload();await tab('discover');await page.getByText('中文 · History of a new road',{exact:true}).waitFor();
    const restored=await page.evaluate(()=>JSON.parse(localStorage.getItem('jd.catalog')).rows.find(r=>r.title==='History of a new road'));
    assert.equal(restored.zh,'中文 · History of a new road');
    assert.equal(restored.introZh,'中文简介 · Catalog excerpt only. Look for the wetland behind the hill.');
    assert.ok(await page.locator('.discoverCard').evaluateAll(cards=>cards.some(c=>c.querySelector('.title')?.textContent==='History of a new road'&&c.querySelector('.intro')?.textContent==='中文简介 · Catalog excerpt only. Look for the wetland behind the hill.')));
    assert.deepEqual(calls.slice(refreshAt),['feed']);
   console.log('PASS NASA combined filters, filtered network refresh, opt-in model, changed titles and offline title cache');
   // Only the introduction is pending translation: the model hint and download button must still appear.
   const harbor='https://www.nasa.gov/article/harbor/';
   const harborIntro='A quiet harbor wakes before sunrise. Fishing boats return with the tide.';
   const harborZh='中文简介 · '+harborIntro;
   const mockIntroModel=()=>{
     const c=new MessageChannel();window.introRequests=[];let installed=false;
     c.port1.onmessage=({data})=>{
       const q=JSON.parse(data);window.introRequests.push(q);
       installed||=q.download;
       c.port1.postMessage(JSON.stringify(installed?{id:q.id,text:'中文简介 · '+q.text}:{id:q.id,error:'model'}));
     };
     window.postMessage('jiandu-translation','*',[c.port2]);
   };
   await page.evaluate(([url,intro])=>{
     localStorage.setItem('jd.catalog',JSON.stringify({rows:[{url,title:'Quiet Harbor',zh:'安静的港口',summary:intro,source:'NASA',topic:'社会',n:120,level:2}],updated:{NASA:Date.now()}}));
   },[harbor,harborIntro]);
   await reload();
   await page.evaluate(mockIntroModel);
   await tab('discover');
   await page.selectOption('#discoverSource','NASA');
   await page.locator('.modelHint').waitFor();
   assert.match(await page.locator('.modelHint').innerText(),/简介需联网下载英中模型/);
   await action('discoverTranslate').waitFor();
   assert.equal(await page.locator('.discoverCard').count(),1);
   assert.equal(await page.locator('.discoverCard .title').textContent(),'Quiet Harbor');
   assert.equal(await page.locator('.discoverCard .desc').textContent(),'安静的港口');
   assert.equal(await page.locator('.discoverCard .intro').textContent(),harborIntro);
   assert.deepEqual(await page.evaluate(()=>introRequests.map(r=>({text:r.text,download:r.download}))),[{text:harborIntro,download:false}]);
   await click('discoverTranslate');
   await page.waitForFunction(text=>document.querySelector('.discoverCard .intro')?.textContent===text,harborZh);
   await page.waitForFunction(text=>JSON.parse(localStorage.getItem('jd.catalog')||'{}').rows?.[0]?.introZh===text,harborZh);
   assert.deepEqual(await page.evaluate(()=>introRequests.map(r=>r.download)),[false,true]);
   assert.equal(await page.locator('.modelHint').count(),0);
   assert.equal(await action('discoverTranslate').count(),0);
   await tab('home');await tab('discover');await page.waitForSelector('.discoverCard');
   await page.waitForTimeout(120);
   assert.equal(await page.locator('.discoverCard .intro').textContent(),harborZh);
   assert.equal(await page.locator('.modelHint').count(),0);
   assert.equal(await page.evaluate(()=>introRequests.length),2);
   await reload();
   await page.evaluate(mockIntroModel);
   await tab('discover');
   await page.selectOption('#discoverSource','NASA');
   await page.waitForSelector('.discoverCard');
   await page.waitForTimeout(120);
   assert.equal(await page.locator('.discoverCard .intro').textContent(),harborZh);
   assert.equal(await page.locator('.modelHint').count(),0);
   assert.equal(await action('discoverTranslate').count(),0);
   assert.deepEqual(await page.evaluate(()=>introRequests),[]);
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('jd.catalog')).rows[0].introZh),harborZh);
   console.log('PASS intro-only pending translation shows model hint, downloads on click and stays cached');
   if(samples){
     offline=false;replay=samples;
     const start=calls.length,initial=(await saved()).length;
     const urls=replay.samples.map(s=>s.row.url);
     await page.selectOption('#discoverSource','NASA');
     await click('discoverRefresh');await action('discoverPreview',urls[0]).waitFor();
     assert.equal(await page.locator('.discoverCard').count(),replay.count);
     for(const {row} of replay.samples){
       await click('discoverPreview',row.url);
       assert.equal(await page.textContent('#sheet .previewTitle'),row.title);
       assert.equal(await page.textContent('#sheet .sheetText'),row.summary);
       await click('close');
     }
     assert.deepEqual(calls.slice(start),['feed']);assert.equal((await saved()).length,initial);
     await click('discoverPick');
     for(const url of urls)await click('discoverSelect',url);
     assert.deepEqual(calls.slice(start),['feed']);
     await click('discoverBatch');await idle();
     assert.deepEqual(calls.slice(start),['feed',...urls]);
     offline=true;await reload();await click('filter','下载');
     const docs=await saved();assert.equal(docs.length,initial+2);
     for(const {article} of replay.samples){
       const matches=docs.filter(d=>d.url===article.url);
       assert.equal(matches.length,1);const [doc]=matches;
       assert.ok(doc.full);assert.equal(doc.text,article.text);
       await click('read',doc.id);
       assert.equal(await page.textContent('#flow h1'),article.title);
       const lines=await page.locator('#flow p[data-p]').allTextContents();
       assert.equal(lines.join('\n\n'),doc.text);await click('back');
       console.log('PASS offline replay',doc.title,lines.length,'blocks,',doc.text.length,'characters');
     }
     await tab('discover');await page.selectOption('#discoverSource','NASA');assert.equal(await page.locator('.discoverCard').count(),replay.count);
     assert.deepEqual(calls.slice(start),['feed',...urls]);
   }
   assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
 }catch(e){console.error('Requests:',calls,'Shelf:',(await page.innerText('#shelf')).slice(0,520));await snap('discovery-failure');throw e}
 finally{resume();resumeInterrupted();await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
