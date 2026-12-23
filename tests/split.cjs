'use strict';
// Checks the offline single-article reader built on the client-side EPUB splitter:
// split on demand, store per-article HTML/CSS/assets, read in a Shadow DOM reader,
// restore from IndexedDB without another download, and clean up on removal.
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
  let fileDelay=0;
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
      if(u.pathname==='/api/ebook'){
        const p=u.searchParams.get('path')||'';
        fileCalls.push(p);
        if(fileDelay)await new Promise(resolve=>setTimeout(resolve,fileDelay));
        if(p===filePath)return route.fulfill({contentType:'application/octet-stream',body:Buffer.from(epub)});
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
    await page.goto(origin+'/index.html');await page.waitForSelector('.hero');
    await tab('home');await click('addPublication');await click('ebooks','','#sheet');
    await page.waitForSelector('#sheet .ebookPub');
    await click('ebookDownload',filePath,'#sheet');
    await page.waitForSelector('#sheet [data-do="ebookRead"]');
    const doc=(await saved())[0];
    assert.ok(doc&&doc.ebook?.format==='epub');
    assert.equal(fileCalls.length,1);
    console.log('PASS EPUB saved before splitting');

    // Splitting re-downloads the issue and keeps a full-issue doc for search/legacy reading.
    const splitBtn=action('splitOpen',doc.id,'#sheet');
    assert.match(await splitBtn.innerText(),/拆分为单篇/);
    await splitBtn.click();
    await page.waitForFunction(()=>document.querySelectorAll('#sheet .splitArticle').length===2,{timeout:15000});
    assert.equal(fileCalls.length,2);
    assert.deepEqual(await page.locator('#sheet .splitArticle strong').allTextContents(),['Alpha Story','Beta Story']);
    assert.match(await page.locator('#sheet').innerText(),/共 2 篇/);
    console.log('PASS EPUB split into per-article records with re-download');

    await click('richOpen','0','#sheet');
    await page.waitForSelector('#rich:not([hidden])');
    await page.waitForFunction(()=>{
      const host=document.querySelector('#richHost');
      const img=host.shadowRoot.querySelector('.richArticle img[src^="blob:"]');
      return img&&img.complete&&img.naturalWidth>0;
    });
    const first=await page.evaluate(()=>{
      const root=document.querySelector('#richHost').shadowRoot.querySelector('.richArticle');
      return {text:root.textContent,html:root.innerHTML,links:Array.from(root.querySelectorAll('a')).map(a=>({href:a.getAttribute('href'),text:a.textContent})),scripts:root.querySelectorAll('script').length,
        imgs:Array.from(root.querySelectorAll('img')).map(img=>({src:img.getAttribute('src'),w:img.naturalWidth})),font:document.querySelector('#richHost').shadowRoot.querySelector('.richArticle').style.fontSize};
    });
    assert.match(first.text,/Alpha paragraph 1/);
    assert.equal(first.scripts,0);
    assert.equal(first.imgs.length,1);
    assert.ok(first.imgs[0].src.startsWith('blob:'));
    assert.equal(first.imgs[0].w,1);
    assert.deepEqual(first.links.map(l=>l.href).filter(Boolean),['#note1','https://example.com/story']);
    assert.equal(first.links.filter(l=>l.href&&/^javascript:/i.test(l.href)).length,0,'javascript link stripped');
    assert.equal(await page.evaluate(()=>{const a=document.querySelector('#richHost').shadowRoot.querySelectorAll('a');return Array.from(a).filter(x=>x.textContent==='bad link'&&x.hasAttribute('href')).length}),0);
    assert.equal(await page.evaluate(()=>window.evil),undefined);
    assert.deepEqual(external,[],'split reader must not fetch remote resources');
    assert.equal(await page.locator('#richLabel strong').innerText(),doc.title);
    assert.match(await page.locator('#richLabel span').innerText(),/Alpha Story/);
    assert.match(await page.locator('#richPercent').innerText(),/1 \/ 2 篇/);
    assert.equal(await page.locator('#library').isHidden(),true);
    console.log('PASS Shadow DOM article renders text, blob images and safe links only');

    // In-article anchors jump without leaving the reader; unsupported links explain instead of failing silently.
    await page.evaluate(()=>{const root=document.querySelector('#richHost').shadowRoot;root.querySelector('a[href="#note1"]').click()});
    await page.waitForFunction(()=>document.querySelector('#richView').scrollTop>300);
    assert.match(await page.evaluate(()=>document.querySelector('#richHost').shadowRoot.querySelector('#note1').textContent),/Endnote text/);
    assert.deepEqual(external,[],'anchor navigation never opens a page');
    await page.evaluate(()=>{const root=document.querySelector('#richHost').shadowRoot;root.querySelector('a[href="https://example.com/story"]').click()});
    await page.waitForFunction(()=>{const n=document.querySelector('#notice');return !n.hidden&&/已收录来源/.test(n.textContent)});
    assert.deepEqual(external,[],'unsupported links are never opened');
    console.log('PASS footnote anchors navigate in-article and unsupported links give feedback');

    await page.evaluate(()=>{const c=document.querySelector('#richHost').shadowRoot.querySelector('.richArticle');const b=document.createElement('div');b.style.height='1400px';c.appendChild(b);const v=document.querySelector('#richView');v.scrollTop=420;v.dispatchEvent(new Event('scroll'))});
    await page.waitForFunction(()=>{const h=JSON.parse(localStorage.getItem('jd.richHistory')||'{}');const k=Object.keys(h)[0];return k&&h[k].offsets&&h[k].offsets['0']>300});
    const history=await page.evaluate(()=>JSON.parse(localStorage.getItem('jd.richHistory')));
    const issueKey=Object.keys(history)[0];
    assert.equal(issueKey,doc.id);
    assert.ok(history[issueKey].offsets['0']>300);
    console.log('PASS per-article scroll progress saved');

    // Switching while scrolled must save the outgoing article's position before loading the next one.
    await page.evaluate(()=>{const v=document.querySelector('#richView');v.scrollTop=520;document.querySelector('#richFoot [data-do="richNext"]').click()});
    await page.waitForFunction(()=>/Beta Story/.test(document.querySelector('#richLabel span').textContent));
    await page.waitForFunction(()=>{const img=document.querySelector('#richHost').shadowRoot.querySelector('.richArticle img');return img&&img.complete&&img.naturalWidth>0});
    assert.match(await page.locator('#richHost').evaluate(h=>h.shadowRoot.querySelector('.richArticle').textContent),/Beta paragraph 1/);
    // previous/next wrap at boundaries: first article says so instead of throwing.
    await click('richPrev');await page.waitForFunction(()=>/Alpha Story/.test(document.querySelector('#richLabel span').textContent));
    await page.waitForFunction(()=>document.querySelector('#richView').scrollTop>480);
    const restored=await page.evaluate(()=>document.querySelector('#richView').scrollTop);
    assert.ok(restored>480,`scroll restored after switch, got ${restored}`);
    console.log('PASS article navigation and scroll restore');

    await click('richList');await page.waitForSelector('#sheet .splitArticle');
    assert.equal(await page.locator('#sheet .splitArticle').count(),2);
    await page.locator('#sheet .splitArticle').nth(1).click();
    await page.waitForFunction(()=>/Beta Story/.test(document.querySelector('#richLabel span').textContent));
    assert.ok(await page.locator('#sheet').isHidden());
    await click('richSize','1');
    assert.equal(await page.evaluate(()=>document.querySelector('#richHost').shadowRoot.querySelector('.richArticle').style.fontSize),'22px');
    await click('richBack');
    await page.waitForSelector('#library:not([hidden])');
    assert.equal(await page.locator('#rich').isHidden(),true);
    console.log('PASS article list overlay, font control and back navigation');

    // "Re-split" replaces the stored copies after downloading the issue again.
    await page.waitForFunction(()=>document.querySelectorAll('.article').length>0);
    await click('filter','下载');
    await page.waitForSelector('.article [data-do="manage"]');
    await page.locator('.article [data-do="manage"]').first().click();
    await page.waitForSelector('#sheet .smallMenu');
    await page.waitForSelector('#sheet [data-do="splitEbook"]');
    assert.match(await action('splitEbook',doc.id,'#sheet').innerText(),/重新拆分/);
    const beforeResplit=fileCalls.length;
    await click('splitEbook',doc.id,'#sheet');
    await page.waitForFunction(()=>document.querySelectorAll('#sheet .splitArticle').length===2,{timeout:15000});
    assert.equal(fileCalls.length,beforeResplit+1,'re-split downloads the issue once');
    assert.deepEqual(await page.locator('#sheet .splitArticle strong').allTextContents(),['Alpha Story','Beta Story']);
    await page.keyboard.press('Escape');
    await page.waitForSelector('#scrim',{state:'hidden'});
    console.log('PASS re-split re-downloads and replaces stored articles');

    // Reload: the split issue must reopen from IndexedDB without another download.
    await page.reload();await page.waitForSelector('.hero');
    await tab('home');await click('addPublication');await click('ebooks','','#sheet');
    await page.waitForSelector('#sheet .ebookPub');
    const before=fileCalls.length;
    await click('splitOpen',doc.id,'#sheet');
    await page.waitForFunction(()=>document.querySelectorAll('#sheet .splitArticle').length===2);
    assert.equal(fileCalls.length,before,'reopening a split issue stays offline');
    await page.locator('#sheet .splitArticle').nth(0).click();
    await page.waitForSelector('#rich:not([hidden])');
    await page.waitForFunction(()=>{const img=document.querySelector('#richHost').shadowRoot.querySelector('.richArticle img');return img&&img.complete&&img.naturalWidth>0});
    assert.match(await page.locator('#richLabel span').innerText(),/Alpha Story/);
    const fs22=await page.evaluate(()=>document.querySelector('#richHost').shadowRoot.querySelector('.richArticle').style.fontSize);
    assert.equal(fs22,'22px');
    await click('richBack');
    await page.waitForSelector('#library:not([hidden])');
    console.log('PASS split issue and reading preferences survive reload offline');

    // Removing the shelf document mid-split cancels the task and leaves no split rows behind.
    fileDelay=500;
    await page.waitForFunction(()=>document.querySelectorAll('.article').length>0);
    await click('filter','下载');
    await page.waitForSelector('.article [data-do="manage"]');
    await page.locator('.article [data-do="manage"]').first().click();
    await page.waitForSelector('#sheet .smallMenu');
    await page.waitForSelector('#sheet [data-do="splitEbook"]');
    await click('splitEbook',doc.id,'#sheet');
    await page.waitForFunction(()=>{const s=document.querySelector('#sheet [role="status"]');return s&&/正在下载|正在拆分/.test(s.textContent)});
    await click('confirmDelete');
    await page.waitForSelector('#sheet [data-do="delete"]');
    await click('delete',doc.id, '#sheet');
    await page.waitForFunction(()=>document.querySelectorAll('.article').length===0);
    await page.waitForTimeout(900);
    assert.equal(await page.locator('#scrim').isHidden(),true);
    assert.match(await page.locator('#notice').innerText(),/已从书架移除/);
    const left=await page.evaluate(()=>new Promise((resolve,reject)=>{
      const open=indexedDB.open('jiandu-split',1);open.onerror=()=>reject(open.error);
      open.onsuccess=()=>{const db=open.result,tx=db.transaction(['issues','articles'],'readonly');
        const a=tx.objectStore('issues').count(),b=tx.objectStore('articles').count();
        tx.oncomplete=()=>{resolve({issues:a.result,articles:b.result});db.close()};tx.onabort=()=>reject(tx.error)};
    }));
    assert.deepEqual(left,{issues:0,articles:0});
    const richLeft=await page.evaluate(()=>JSON.parse(localStorage.getItem('jd.richHistory')||'{}'));
    assert.equal(richLeft[doc.id],undefined);
    assert.deepEqual(errors,[]);
    console.log('PASS removing the document clears split records and progress');
    console.log('PASS split reader: Shadow DOM rendering, offline restore, navigation, cleanup and security');
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
