'use strict';
// Checks the EPUB download → automatic split → single-article reading flow:
// one download for both phases, real staged progress bars, split articles rendered
// in the main reader with all built-in reading features, offline restore and cleanup.
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {zipSync,strToU8}=require('fflate');
const {launch}=require('./imports.cjs');
const origin='https://appassets.androidplatform.net';
const web=path.resolve('web');
const dirs={'01_economist':['te_2026.12.12']};
const filePath='01_economist/te_2026.12.12/TheEconomist.2026.12.12.epub';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
const long=(tag)=>Array.from({length:6},(_,i)=>`<p class="story">${tag} paragraph ${i+1}. Readers follow the river through the old city, where editors examine prices, trade, public spending, housing and jobs across many countries every single week of the year.</p>`).join('');
const container=`<?xml version="1.0"?><container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`;
const opf=`<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Split Test Weekly · 2026.12.20</dc:title></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml"/><item id="c1" href="Text/ch1.xhtml" media-type="application/xhtml+xml"/><item id="c2" href="Text/ch2.xhtml" media-type="application/xhtml+xml"/><item id="css" href="Styles/main.css" media-type="text/css"/><item id="img" href="Images/pic.png" media-type="image/png"/></manifest><spine><itemref idref="nav" linear="no"/><itemref idref="c1"/><itemref idref="c2"/></spine></package>`;
const epub=new Uint8Array(zipSync({
  'mimetype':[strToU8('application/epub+zip'),{level:0}],
  'META-INF/container.xml':strToU8(container),
  'OEBPS/content.opf':strToU8(opf),
  'OEBPS/nav.xhtml':strToU8('<html xmlns="http://www.w3.org/1999/xhtml"><body><nav><h1>Contents</h1><p>Navigation</p></nav></body></html>'),
  'OEBPS/Styles/main.css':strToU8('.story{font-family:serif}.story .banner{background-image:url("../Images/pic.png")}@import url("https://evil.example/theme.css");'),
  'OEBPS/Images/pic.png':png,
  'OEBPS/Text/ch1.xhtml':strToU8(`<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>Alpha Story</title><link rel="stylesheet" href="../Styles/main.css"/></head><body><h1>Alpha Story</h1>${long('Alpha')}<p><a href="#note1">See note</a> <a href="https://example.com/story">Read more</a> <a href="javascript:alert(1)">bad link</a></p><p><img class="banner" src="../Images/pic.png" alt="Chart"/></p><p id="note1" style="margin-top:1400px">Endnote text.</p><script>window.evil=1</script><img src="https://evil.example/tracker.png" alt="remote"/></body></html>`),
  'OEBPS/Text/ch2.xhtml':strToU8(`<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>Beta Story</title></head><body><h1>Beta Story</h1>${long('Beta')}<p><img src="../Images/pic.png" alt="Second chart"/></p></body></html>`)
}));
async function run(){
  const browser=await launch(),errors=[],fileCalls=[],external=[];
  let fileDelay=650,progress={loaded:0,total:-1},lastServed=-1,staleSent=false;
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'zh-CN'});
    page.setDefaultTimeout(10000);
    page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
    await page.route('**/*',async route=>{
      const u=new URL(route.request().url());
      if(u.origin!==origin){external.push(u.href);return route.abort()}
      if(!u.pathname.startsWith('/api/')){
        const asset=path.resolve(web,'.'+u.pathname);
        if(!asset.startsWith(web+path.sep)||!fs.existsSync(asset))return route.fulfill({status:404});
        return route.fulfill({path:asset});
      }
      if(u.pathname==='/api/ebooks'){
        const p=u.searchParams.get('path')||'';
        if(dirs[p])return route.fulfill({contentType:'application/json',body:JSON.stringify(dirs[p].map(name=>({type:'dir',name,size:0,path:`${p}/${name}`})))});
        if(p==='01_economist/te_2026.12.12')return route.fulfill({contentType:'application/json',body:JSON.stringify([{type:'file',name:'TheEconomist.2026.12.12.epub',size:epub.length,path:filePath},{type:'file',name:'README.md',size:900,path:`${p}/README.md`}])});
        return route.fulfill({status:404,body:''});
      }
      if(u.pathname==='/api/ebook-progress'){
        let out=progress;
        if(progress.total>0){
          // Simulate a late poll from an older host after a higher reading: the UI must ignore it.
          if(!staleSent&&lastServed>progress.total*0.3){staleSent=true;out={loaded:Math.floor(progress.total*0.1),total:progress.total}}
          else if(progress.loaded>lastServed)lastServed=progress.loaded;
        }
        return route.fulfill({contentType:'application/json',body:JSON.stringify(out)});
      }
      if(u.pathname==='/api/ebook'){
        const p=u.searchParams.get('path')||'';
        fileCalls.push(p);
        if(p===filePath){
          lastServed=-1;staleSent=false;
          progress={loaded:Math.floor(epub.length*0.2),total:epub.length};
          const tick=setInterval(()=>{progress.loaded=Math.min(Math.floor(epub.length*0.9),progress.loaded+Math.ceil(epub.length*0.14))},60);
          try{
            if(fileDelay)await new Promise(resolve=>setTimeout(resolve,fileDelay));
            return route.fulfill({contentType:'application/octet-stream',body:Buffer.from(epub)});
          }finally{clearInterval(tick)}
        }
        return route.fulfill({status:404,body:''});
      }
      return route.fulfill({status:502,body:''});
    });
    const action=(name,value,root='')=>page.locator(`${root} [data-do="${name}"]${value==null?'':`[data-v="${value}"]`}`).first();
    const click=(name,value,root='')=>action(name,value,root).click();
    const tab=name=>click('tab',name,'#nav');
    const saved=()=>page.evaluate(()=>new Promise((resolve,reject)=>{
      const open=indexedDB.open('jiandu-library',1);open.onerror=()=>reject(open.error);
      open.onsuccess=()=>{const db=open.result,req=db.transaction('docs').objectStore('docs').getAll();req.onsuccess=()=>resolve(req.result);db.close()};
    }));
    const splitRows=()=>page.evaluate(()=>new Promise((resolve,reject)=>{
      const open=indexedDB.open('jiandu-split',1);open.onerror=()=>reject(open.error);
      open.onsuccess=()=>{const db=open.result,tx=db.transaction(['issues','articles'],'readonly');
        const a=tx.objectStore('issues').getAll(),b=tx.objectStore('articles').getAll();
        tx.oncomplete=()=>{resolve({issues:a.result,articles:b.result});db.close()};tx.onabort=()=>reject(tx.error)};
    }));
    const observePhases=()=>page.evaluate(()=>{
      window.__phases=[];
      const collect=()=>{
        const el=document.querySelector('#sheet .taskProgress');if(!el)return;
        const text=el.querySelector('.row .grow')?.textContent||'';
        const pct=el.querySelector('.row .meta')?.textContent||'';
        const width=el.querySelector('.barline i')?.style.width||'';
        const last=window.__phases[window.__phases.length-1];
        if(!last||last.text!==text||last.pct!==pct||last.width!==width)window.__phases.push({text,pct,width});
      };
      new MutationObserver(collect).observe(document.querySelector('#sheet'),{subtree:true,childList:true,characterData:true,attributes:true});
      collect();
    });
    const phases=()=>page.evaluate(()=>window.__phases||[]);

    await page.goto(origin+'/index.html');await page.waitForSelector('.hero');
    await tab('home');await click('addPublication');await click('ebooks','','#sheet');
    await page.waitForSelector('#sheet .ebookPub');
    await observePhases();
    await click('ebookDownload',filePath,'#sheet');
    await page.waitForFunction(()=>/已自动拆分为 2 篇/.test(document.querySelector('#notice')?.textContent||''),{timeout:20000});
    await page.waitForSelector('#sheet [data-do="ebookRead"]');
    const doc=(await saved())[0];
    assert.ok(doc&&doc.ebook?.format==='epub');
    assert.equal(fileCalls.length,1,'download must not be repeated for automatic split');
    const seen=await phases(),texts=seen.map(p=>p.text);
    assert.ok(seen.some(p=>/正在下载… \d+%/.test(p.text)&&(/\d+%/.test(p.pct))&&p.pct!=='0%'&&!/^0%$/.test(p.width)),JSON.stringify(seen.slice(0,12)));
    const downloadPcts=seen.filter(p=>p.text.includes('正在下载')).map(p=>{const m=/^(\d+)%$/.exec(p.pct.trim());return m?Number(m[1]):null}).filter(v=>v!=null);
    assert.ok(downloadPcts.length>=2&&downloadPcts.every((v,i)=>!i||v>=downloadPcts[i-1]),'download percent never goes backwards: '+JSON.stringify(downloadPcts));
    assert.ok(texts.some(t=>t.includes('正在提取正文…')),'extract phase shown');
    assert.ok(texts.some(t=>t.includes('阶段 2/2')&&t.includes('正在解压 EPUB')),'split unzip phase shown');
    assert.ok(texts.some(t=>t.includes('正在解析目录与章节（阶段 2/2）')),'split parse phase shown');
    assert.ok(texts.some(t=>/正在拆分文章 \d+\/\d+/.test(t)&&t.includes('阶段 2/2')),'split per-article phase shown');
    assert.equal(await page.locator('#sheet .taskProgress').count(),0,'progress hidden after completion');
    const splitListBtn=await action('splitOpen',doc.id,'#sheet').innerText();
    assert.match(splitListBtn,/单篇阅读 · 2 篇/);
    const rows=await splitRows();
    assert.equal(rows.issues.length,1);
    assert.deepEqual(rows.articles.map(r=>r.title),['Alpha Story','Beta Story']);
    assert.equal(Object.keys(await page.evaluate(()=>JSON.parse(localStorage.getItem('jd.splitDocs')||'{}'))).length,2);
    assert.deepEqual(external,[],'auto split must not fetch remote resources');
    console.log('PASS EPUB download auto-splits once with staged real progress');

    await click('splitOpen',doc.id,'#sheet');
    await page.waitForSelector('#sheet .splitArticle');
    assert.deepEqual(await page.locator('#sheet .splitArticle strong').allTextContents(),['Alpha Story','Beta Story']);
    assert.match(await page.locator('#sheet').innerText(),/共 2 篇/);
    await page.locator('#sheet .splitArticle').nth(0).click();
    await page.waitForSelector('#reader:not([hidden]) #flow .richArticle');
    await page.waitForFunction(()=>{
      const img=document.querySelector('#flow .richArticle img[src^="blob:"]');
      return img&&img.complete&&img.naturalWidth>0;
    });
    const first=await page.evaluate(()=>{
      const root=document.querySelector('#flow .richArticle');
      return {text:root.textContent,scripts:root.querySelectorAll('script').length,
        imgs:Array.from(root.querySelectorAll('img')).map(img=>({src:img.getAttribute('src'),w:img.naturalWidth})),
        links:Array.from(root.querySelectorAll('a')).map(a=>a.getAttribute('href')).filter(Boolean),
        shadow:!!document.querySelector('#rich'),title:document.querySelector('#flow .lead h1').textContent};
    });
    assert.match(first.text,/Alpha paragraph 1/);
    assert.equal(first.scripts,0);
    assert.equal(first.imgs.length,1);
    assert.ok(first.imgs[0].src.startsWith('blob:'));
    assert.equal(first.imgs[0].w,1);
    assert.deepEqual(first.links,['#note1','https://example.com/story']);
    assert.equal(first.shadow,false,'split articles render in the main reader');
    assert.match(first.title,/Alpha Story/);
    assert.equal(await page.evaluate(()=>window.evil),undefined);
    assert.equal(await page.locator('#library').isHidden(),true);
    assert.deepEqual(external,[],'split article must not fetch remote resources');
    console.log('PASS split article renders in main reader with safe HTML and blob images');

    // Built-in feature 1: local dictionary lookup on tokenized words.
    await page.locator('#flow .richArticle w').first().click();
    await page.waitForSelector('#sheet .lookup');
    assert.match(await page.locator('#sheet').innerText(),/Alpha/);
    await click('close','', '#sheet');
    await page.waitForSelector('#scrim',{state:'hidden'});
    console.log('PASS split article word lookup');

    // Built-in feature 2: paragraph selection + horizontal swipe translation.
    await page.locator('#flow .richArticle .paraNumber[data-v="1"]').click();
    await page.waitForFunction(()=>/已选第 2 段 · 左右滑动查看译文/.test(document.querySelector('#notice')?.textContent||''));
    await page.evaluate(()=>{window.__translations=[];Translation.translate=async text=>{window.__translations.push(text);return 'Alpha 段落本机译文'}});
    const cdp=await page.context().newCDPSession(page);
    for(const [type,x] of [['touchStart',325],['touchMove',245],['touchMove',145],['touchMove',55],['touchEnd',0]])
      await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:354}]:[]});
    await page.waitForFunction(()=>/Alpha 段落本机译文/.test(document.querySelector('#sheet .translationText')?.textContent||''));
    assert.match(await page.locator('#sheet .translationSource').innerText(),/Alpha paragraph 1/);
    assert.equal((await page.evaluate(()=>window.__translations))[0].includes('Alpha paragraph 1'),true);
    await click('close','','#sheet');
    await page.waitForSelector('#scrim',{state:'hidden'});
    console.log('PASS split article paragraph translation');

    // Built-in feature 3: bookmarks, reading settings and footnote anchors.
    await click('bookmark');
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('jd.marks')||'[]').some(m=>m.id.endsWith(':0')));
    await click('settings');
    await page.waitForSelector('#sheet [data-do="pref"]');
    await click('size','1','#sheet');
    await click('close','','#sheet');
    assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--size').trim()),'22px');
    await page.evaluate(()=>document.querySelector('#flow .richArticle a[href="#note1"]').click());
    await page.waitForFunction(()=>document.querySelector('#track').scrollTop>300);
    assert.match(await page.locator('#flow .richArticle #note1').innerText(),/Endnote text/);
    await page.evaluate(()=>document.querySelector('#flow .richArticle a[href="https://example.com/story"]').click());
    await page.waitForFunction(()=>{const n=document.querySelector('#notice');return !n.hidden&&/已收录来源/.test(n.textContent)});
    assert.deepEqual(external,[],'unsupported links are never opened');
    console.log('PASS split article bookmarks, settings and safe links');

    // Switch to the next article from the split list; then reload to confirm offline restore.
    await click('back');await page.waitForSelector('#library:not([hidden])');
    await page.locator(`.article [data-do="read"][data-v="${doc.id}:1"]`).click();
    await page.waitForFunction(()=>/Beta Story/.test(document.querySelector('#flow .lead h1')?.textContent||''));
    assert.match(await page.locator('#flow .richArticle').innerText(),/Beta\s+paragraph\s+1/);
    await page.evaluate(()=>{const t=document.querySelector('#track');t.scrollTop=320;t.dispatchEvent(new Event('scroll'))});
    await page.waitForFunction(id=>{const h=JSON.parse(localStorage.getItem('jd.history')||'{}');return h[id]&&h[id].offset>200},doc.id+':1');
    await click('back');
    await page.waitForSelector('#library:not([hidden])');
    const before=fileCalls.length;
    await page.reload();await page.waitForSelector('.hero');
    await tab('history');await page.waitForSelector('.article');
    await page.locator(`.article [data-do="read"][data-v="${doc.id}:1"]`).click();
    await page.waitForSelector('#reader:not([hidden]) #flow .richArticle');
    assert.equal(fileCalls.length,before,'reopening a split article stays offline');
    assert.match(await page.locator('#flow .lead h1').textContent(),/Beta Story/);
    assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--size').trim()),'22px');
    await page.waitForFunction(()=>document.querySelector('#track').scrollTop>200,'scroll offset restored after reload');
    console.log('PASS split articles restore offline after reload with reading preferences');

    // Manual re-split downloads once and shows stage 1/2 + 2/2 progress.
    await click('back');await page.waitForSelector('#library:not([hidden])');
    await tab('home');await page.waitForSelector('.pills');
    await click('filter','下载');await page.waitForSelector('.article [data-do="manage"]');
    await page.locator('.article [data-do="manage"]').first().click();
    await page.waitForSelector('#sheet .smallMenu');
    assert.match(await action('splitEbook',doc.id,'#sheet').innerText(),/重新拆分/);
    await observePhases();
    await click('splitEbook',doc.id,'#sheet');
    await page.waitForFunction(()=>/已拆分为 2 篇/.test(document.querySelector('#notice')?.textContent||''),{timeout:20000});
    assert.equal(fileCalls.length,before+1,'manual re-split downloads the issue once');
    const again=await phases(),againTexts=again.map(p=>p.text);
    assert.ok(againTexts.some(t=>t.includes('阶段 1/2')),'re-split download stage shown');
    assert.ok(againTexts.some(t=>t.includes('阶段 2/2')),'re-split split stage shown');
    assert.deepEqual((await splitRows()).articles.map(r=>r.title),['Alpha Story','Beta Story']);
    await page.keyboard.press('Escape');await page.waitForSelector('#scrim',{state:'hidden'});
    console.log('PASS manual re-split shows both stages and replaces stored articles');

    // Removing the issue mid-split cancels the task and cleans up split records.
    fileDelay=900;
    await page.waitForSelector('.article [data-do="manage"]');
    await page.locator('.article [data-do="manage"]').first().click();
    await page.waitForSelector('#sheet [data-do="splitEbook"]');
    await click('splitEbook',doc.id,'#sheet');
    await page.waitForFunction(()=>{const s=document.querySelector('#sheet [role="status"]');return s&&/正在下载|正在拆分|正在解压/.test(s.textContent)});
    await click('confirmDelete');
    await page.waitForSelector('#sheet [data-do="delete"]');
    await click('delete',doc.id,'#sheet');
    await page.waitForFunction(()=>document.querySelectorAll('.article').length===0);
    await page.waitForTimeout(1200);
    assert.equal(await page.locator('#scrim').isHidden(),true);
    assert.match(await page.locator('#notice').innerText(),/已从书架移除/);
    const left=await splitRows();
    assert.deepEqual({issues:left.issues.length,articles:left.articles.length},{issues:0,articles:0});
    assert.deepEqual(errors,[]);
    console.log('PASS removing the document clears split records and cancels in-flight work');
    // A stale progress total must not keep a finished download below 100%.
    const forced=await page.evaluate(async(filePath)=>{
      const original=window.fetch,seen=[];
      window.fetch=async(url,options)=>{
        if(String(url).startsWith('/api/ebook-progress'))return new Response(JSON.stringify({loaded:50,total:1000}),{status:200,headers:{'Content-Type':'application/json'}});
        if(String(url).startsWith('/api/ebook?'))return new Response(new Uint8Array([1,2,3]),{status:200,headers:{'Content-Type':'application/octet-stream'}});
        return original(url,options);
      };
      try{
        const bytes=await window.Ebooks.download(filePath,p=>seen.push({...p}));
        return {length:bytes.length,last:seen[seen.length-1],seen};
      }finally{window.fetch=original}
    },filePath);
    assert.equal(forced.length,3);
    assert.deepEqual(forced.last,{loaded:3,total:3},'completion forces 100% even after a larger polled total');
    assert.ok(forced.seen.some(p=>p.total===1000),'polled progress was reported before completion');
    console.log('PASS download completion always reports a 100% final progress');
    console.log('PASS split flow: one download, real staged progress, full built-in reader features, offline restore and cleanup');
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
