'use strict';
// Checks the EPUB download → intake preview → selective extraction → single-article reading flow:
// one download, real staged progress bars, only checked articles extracted, split articles rendered
// in the main reader with all built-in reading features, offline restore, orphan retention and cleanup.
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
// Fixtures for the lightweight index + selective extraction APIs.
const xpara=(tag,i)=>`<p>${tag} paragraph number ${i}. Editors examine the river, the city, prices, trade, public spending, housing and jobs across many countries every single week.</p>`;
const smallOpf=`<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Index Test Weekly</dc:title></metadata><manifest><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/><item id="b" href="Text/b.xhtml" media-type="application/xhtml+xml"/><item id="c" href="Text/c.xhtml" media-type="application/xhtml+xml"/></manifest><spine toc="ncx"><itemref idref="b"/><itemref idref="c"/></spine></package>`;
const smallNcx=`<?xml version="1.0" encoding="utf-8"?><ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><navMap><navPoint id="p1"><navLabel><text>Feature</text></navLabel><content src="Text/b.xhtml"/><navPoint id="b1"><navLabel><text></text></navLabel><content src="Text/b.xhtml"/></navPoint></navPoint><navPoint id="p2"><navLabel><text>Culture</text></navLabel><content src="Text/c.xhtml"/><navPoint id="c1"><navLabel><text></text></navLabel><content src="Text/c.xhtml"/></navPoint></navPoint></navMap></ncx>`;
const smallB=`<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><body><p class="standfirst">A short standfirst introducing the river feature.</p><p>Intro paragraph: this long opening paragraph explains why the editors follow the river through the old city every week.</p>${xpara('First',1)}${xpara('First',2)}</body></html>`;
const smallC=`<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><body>${xpara('Second',1)}${xpara('Second',2)}${xpara('Second',3)}</body></html>`;
const makeSmallEpub=over=>new Uint8Array(zipSync({
  'mimetype':[strToU8('application/epub+zip'),{level:0}],
  'META-INF/container.xml':strToU8(over&&over.container||container),
  'OEBPS/content.opf':strToU8(over&&over.opf||smallOpf),
  'OEBPS/toc.ncx':strToU8(over&&over.ncx||smallNcx),
  'OEBPS/Text/b.xhtml':strToU8(over&&over.b||smallB),
  'OEBPS/Text/c.xhtml':strToU8(over&&over.c||smallC)
}));
const smallEpub=makeSmallEpub();
const declEpub=makeSmallEpub({b:'<!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml"><body>'+xpara('Doctype',1)+xpara('Doctype',2)+xpara('Doctype',3)+'</body></html>'});
const publicDoctypeEpub=makeSmallEpub({
  container:container.replace('<?xml version="1.0"?>','<?xml version="1.0"?>\n<!DOCTYPE container PUBLIC "-//W3C//DTD XHTML 1.0//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-strict.dtd">'),
  opf:smallOpf.replace('<?xml version="1.0" encoding="utf-8"?>','<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE package PUBLIC "-//W3C//DTD XHTML 1.1//EN" "http://www.w3.org/TR/xhtml11/DTD/xhtml11.dtd">'),
  ncx:smallNcx.replace('<?xml version="1.0" encoding="utf-8"?>','<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE ncx PUBLIC "-//NISO//DTD ncx 2005-1//EN" "http://www.daisy.org/z3986/2005/ncx-2005-1.dtd">'),
  b:'<!DOCTYPE html>\n'+smallB.replace('<?xml version="1.0" encoding="utf-8"?>','')
});
const subsetEpub=makeSmallEpub({b:'<!DOCTYPE html [ <!ELEMENT html ANY> ]><html xmlns="http://www.w3.org/1999/xhtml"><body>'+xpara('Subset',1)+xpara('Subset',2)+xpara('Subset',3)+'</body></html>'});
const entityEpub=makeSmallEpub({opf:smallOpf.replace('<manifest>','<!ENTITY x "y"><manifest>')});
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
      if(window.__phasesObserver)window.__phasesObserver.disconnect();
      const collect=()=>{
        const el=document.querySelector('#sheet .taskProgress');if(!el)return;
        const text=el.querySelector('.row .grow')?.textContent||'';
        const pct=el.querySelector('.row .meta')?.textContent||'';
        const width=el.querySelector('.barline i')?.style.width||'';
        const last=window.__phases[window.__phases.length-1];
        if(!last||last.text!==text||last.pct!==pct||last.width!==width)window.__phases.push({text,pct,width});
      };
      window.__phasesObserver=new MutationObserver(collect);
      window.__phasesObserver.observe(document.querySelector('#sheet'),{subtree:true,childList:true,characterData:true,attributes:true});
      collect();
    });
    const phases=()=>page.evaluate(()=>window.__phases||[]);
    const intakeBook=id=>page.evaluate(id=>Intake.getBook(id),id);
    const splitDocs=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('jd.splitDocs')||'{}'));
    const marksState=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('jd.marks')||'[]'));
    const historyState=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('jd.history')||'{}'));

    await page.goto(origin+'/index.html');await page.waitForSelector('.hero');
    await tab('home');await click('addPublication');await click('ebooks','','#sheet');
    await page.waitForSelector('#sheet .ebookPub');

    // Download indexes the EPUB and opens the intake preview instead of splitting it whole.
    await observePhases();
    await click('ebookDownload',filePath,'#sheet');
    await page.waitForSelector('#sheet [data-do="intakeConfirm"]',{timeout:20000});
    assert.equal(await page.locator('#sheet .heading h2').innerText(),'选择要加入书架的篇目');
    const doc=(await saved())[0];
    assert.ok(doc&&doc.ebook?.format==='epub');
    assert.equal(doc.intake?.count,0,'download only stores previews; nothing is extracted yet');
    assert.equal(fileCalls.length,1,'download must not be repeated for extraction');
    const beforeConfirm=await splitRows();
    assert.deepEqual({issues:beforeConfirm.issues.length,articles:beforeConfirm.articles.length},{issues:0,articles:0},'no split records before the user confirms');
    assert.equal(Object.keys(await splitDocs()).length,0,'no split docs indexed before confirmation');
    const seen=await phases(),texts=seen.map(p=>p.text);
    assert.ok(seen.some(p=>/正在下载… \d+%/.test(p.text)&&(/\d+%/.test(p.pct))&&p.pct!=='0%'&&!/^0%$/.test(p.width)),JSON.stringify(seen.slice(0,12)));
    const downloadPcts=seen.filter(p=>p.text.includes('正在下载')).map(p=>{const m=/^(\d+)%$/.exec(p.pct.trim());return m?Number(m[1]):null}).filter(v=>v!=null);
    assert.ok(downloadPcts.length>=2&&downloadPcts.every((v,i)=>!i||v>=downloadPcts[i-1]),'download percent never goes backwards: '+JSON.stringify(downloadPcts));
    assert.ok(texts.some(t=>t.includes('正在读取 EPUB 目录…')),'indexing phase shown');
    assert.ok(!texts.some(t=>/正在解压|正在解析目录|正在提取所选篇目|正在拆分文章/.test(t)),'no extraction before confirmation: '+JSON.stringify(texts));
    assert.equal(await page.locator('#sheet .taskProgress').count(),0,'progress hidden once preview opens');
    const book=await intakeBook(doc.id);
    assert.deepEqual(book.previews.map(p=>p.title),['Alpha Story','Beta Story']);
    assert.deepEqual(book.recommended.map(r=>r.index).sort(),[0,1],'short issue recommends all its articles');
    assert.deepEqual(book.selected,[]);

    // Preview rows: recommendation badges, difficulty/word/time, subtitle/intro and selection toggle.
    const previewRows=page.locator('#sheet .intakeRow');
    assert.equal(await previewRows.count(),2);
    const strongTexts=await page.locator('#sheet .intakeRow strong').allTextContents();
    assert.match(strongTexts[0],/^Alpha Story/);assert.match(strongTexts[0],/推荐/);
    assert.match(strongTexts[1],/^Beta Story/);assert.match(strongTexts[1],/推荐/);
    assert.match(await page.locator('#sheet').innerText(),/已选 2 \/ 2 篇/);
    assert.match(await previewRows.nth(0).innerText(),/\d+ 词 · 约 \d+ 分钟/);
    assert.match(await previewRows.nth(0).innerText(),/Alpha paragraph 1\. Readers follow the river/);
    assert.match(await previewRows.nth(0).innerText(),/简介待译/);
    assert.match(await action('intakeConfirm').innerText(),/加入书架 · 新增 2 篇/);
    assert.equal(await page.locator('#sheet [data-do="intakeRemoveSource"]').count(),0,'cannot delete the preview while articles are selected');
    await click('intakeToggle','1','#sheet');
    assert.match(await page.locator('#sheet').innerText(),/已选 1 \/ 2 篇/);
    assert.match(await action('intakeConfirm').innerText(),/加入书架 · 新增 1 篇/);
    assert.equal(await previewRows.nth(1).getAttribute('aria-pressed'),'false');
    await click('intakeToggle','1','#sheet');
    assert.match(await page.locator('#sheet').innerText(),/已选 2 \/ 2 篇/);
    await click('intakeToggle','1','#sheet');
    assert.match(await page.locator('#sheet').innerText(),/已选 1 \/ 2 篇/);

    // Chinese subtitle/intro: translate through the Intake queue with a deterministic ML Kit stub.
    assert.equal(await page.locator('#sheet [data-do="intakeTranslate"]').count(),1);
    await page.evaluate(()=>{
      window.__zhCalls=[];window.__realAvailable=Translation.available;
      Translation.available=()=>true;
      Translation.translate=async text=>{window.__zhCalls.push(String(text));return '中文简介：'+String(text).slice(0,30)};
    });
    await page.locator('#sheet [data-do="intakeTranslate"]').click();
    await page.waitForFunction(()=>/中文简介：Alpha paragraph 1/.test(document.querySelector('#sheet .intakeRow .intro')?.textContent||''));
    const zhCalls=await page.evaluate(()=>window.__zhCalls);
    assert.equal(zhCalls.length,2);
    assert.ok(zhCalls[0].startsWith('Alpha paragraph 1')&&zhCalls[1].startsWith('Beta paragraph 1'));
    assert.match(await previewRows.nth(0).innerText(),/中文简介：Alpha paragraph 1/);
    assert.match(await previewRows.nth(1).innerText(),/中文简介：Beta paragraph 1/);
    assert.doesNotMatch(await page.locator('#sheet').innerText(),/简介待译|待译/);
    const translated=await intakeBook(doc.id);
    assert.ok(translated.previews.every(p=>p.introZh.startsWith('中文简介：')&&p.translation?.intro==='done'));
    assert.equal(await page.locator('#sheet [data-do="intakeTranslate"]').count(),0,'nothing left to translate');
    await page.evaluate(()=>{Translation.available=window.__realAvailable});

    // Confirm only the checked article (Alpha); extraction uses the stored source and never re-downloads.
    await observePhases();
    await click('intakeConfirm');
    await page.waitForFunction(()=>/已加入 1 篇，共 1 篇/.test(document.querySelector('#notice')?.textContent||''),{timeout:20000});
    await page.waitForSelector('#sheet .splitArticle');
    assert.match(await page.locator('#notice').innerText(),/已加入 1 篇，共 1 篇/);
    assert.equal(await page.locator('#sheet .heading h2').innerText(),'合订本选篇');
    assert.equal(fileCalls.length,1,'extraction reads the stored source and does not re-download');
    const extract=await phases(),extractTexts=extract.map(p=>p.text);
    assert.ok(extractTexts.some(t=>t.includes('正在准备原刊文件…')),'extract prepare phase shown: '+JSON.stringify(extractTexts));
    assert.ok(extractTexts.some(t=>t.includes('正在解压 EPUB…')),'extract unzip phase shown');
    assert.ok(extractTexts.some(t=>t.includes('正在解析目录与章节…')),'extract parse phase shown');
    for(const k of [1,2,3])assert.ok(extractTexts.some(t=>t.includes(`正在提取所选篇目 ${k}/3…`)),'extract progress '+k+'/3 shown: '+JSON.stringify(extractTexts));
    assert.equal(await page.locator('#sheet .taskProgress').count(),0,'progress hidden after extraction');
    assert.deepEqual(await page.locator('#sheet .splitArticle strong').allTextContents(),['Alpha Story']);
    assert.match(await page.locator('#sheet').innerText(),/共 1 篇 · 可离线阅读所选篇目原文、配图与版式/);
    const listRowText=await page.locator('#sheet .splitArticle').first().innerText();
    assert.match(listRowText,/\d+ 词 · 约 \d+ 分钟/);
    assert.match(listRowText,/中文简介：Alpha paragraph 1/);
    assert.doesNotMatch(listRowText,/待译/);
    assert.equal(await page.locator('#sheet [data-do="intakeAdd"]').count(),1,'adjust selection is available from the list');
    const rows=await splitRows();
    assert.equal(rows.issues.length,1);
    assert.equal(rows.issues[0].count,1);
    assert.deepEqual(rows.articles.map(r=>r.title),['Alpha Story']);
    assert.deepEqual(rows.articles.map(r=>r.id),[doc.id+':0']);
    assert.ok(rows.articles[0].html.includes('jd-asset:0'));
    assert.ok(rows.articles[0].text.includes('Alpha paragraph 1'));
    assert.ok(!rows.articles[0].text.includes('Beta paragraph'));
    assert.ok(rows.issues[0].articles[0].diff,'difficulty stored with the selected article');
    assert.ok(rows.issues[0].articles[0].introZh.startsWith('中文简介：Alpha'));
    assert.deepEqual(Object.keys(await splitDocs()),[doc.id+':0']);
    const persisted=(await saved())[0];
    assert.equal(persisted.intake.count,1);
    assert.equal(persisted.intake.format,'epub');
    assert.deepEqual(external,[],'preview and extraction must not fetch remote resources');
    console.log('PASS EPUB download previews articles, applies recommendations and extracts only the selected ones after confirmation');

    // Read the selected article from the 合订本选篇 list.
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

    // Back on the shelf; only the selected article exists as a story until the remaining one is added.
    const alphaHistory=await page.evaluate(id=>JSON.parse(localStorage.getItem('jd.history')||'{}')[id],doc.id+':0');
    assert.ok(alphaHistory,'first article reading progress was stored');
    await click('back');await page.waitForSelector('#library:not([hidden])');
    await page.waitForSelector(`.article [data-do="manage"][data-v="${doc.id}"]`);
    assert.equal(await page.locator('.article [data-do="manage"]').count(),1,'only the original issue has a manage button');
    // The most recently read item is hoisted to the featured hero card, so count shelf-wide.
    assert.equal(await page.locator(`#shelf [data-do="read"][data-v="${doc.id}:0"]`).count(),1,'the selected article is readable from the shelf');
    assert.match(await page.locator(`#shelf [data-do="read"][data-v="${doc.id}:0"]`).innerText(),/Alpha Story/);
    assert.equal(await page.locator(`#shelf [data-do="read"][data-v="${doc.id}:1"]`).count(),0,'unselected article is not on the shelf');

    // Add the remaining article later through the original issue's manage sheet (adjust selection).
    await page.locator(`.article [data-do="manage"][data-v="${doc.id}"]`).click();
    await page.waitForSelector('#sheet .smallMenu');
    assert.match(await action('read',doc.id,'#sheet').innerText(),/继续阅读已选篇目/);
    assert.match(await action('intakeAdd',doc.id,'#sheet').innerText(),/调整选篇/);
    assert.match(await action('intakeList',doc.id,'#sheet').innerText(),/合订本选篇/);
    assert.match(await action('confirmDelete',doc.id,'#sheet').innerText(),/移除原刊/);
    await click('intakeAdd',doc.id,'#sheet');
    await page.waitForSelector('#sheet .intakeRow');
    const againRows=page.locator('#sheet .intakeRow');
    assert.equal(await againRows.count(),2);
    assert.equal(await againRows.nth(0).isDisabled(),true,'already added article is locked');
    assert.equal(await againRows.nth(0).getAttribute('aria-pressed'),'true');
    assert.match(await againRows.nth(0).innerText(),/已入库/);
    assert.equal(await againRows.nth(1).isDisabled(),false,'not-yet-added article stays selectable');
    assert.equal(await againRows.nth(1).getAttribute('aria-pressed'),'false');
    assert.match(await againRows.nth(1).innerText(),/推荐/);
    assert.match(await page.locator('#sheet').innerText(),/已选 1 \/ 2 篇/);
    // Adjusting an existing selection starts with only the stored picks; nothing new is pre-selected.
    assert.equal((await action('intakeConfirm').innerText()).trim(),'加入书架');
    assert.equal(await page.locator('#sheet [data-do="intakeRemoveSource"]').count(),0);
    assert.equal(await page.locator('#sheet [data-do="intakeTranslate"]').count(),0,'translated previews need no further translation');
    await click('intakeToggle','1','#sheet');
    assert.match(await page.locator('#sheet').innerText(),/已选 2 \/ 2 篇/);
    assert.match(await action('intakeConfirm').innerText(),/加入书架 · 新增 1 篇/);
    await observePhases();
    await click('intakeConfirm');
    await page.waitForFunction(()=>/已加入 1 篇，共 2 篇/.test(document.querySelector('#notice')?.textContent||''),{timeout:20000});
    await page.waitForFunction(()=>document.querySelectorAll('#sheet .splitArticle').length===2);
    assert.equal(fileCalls.length,1,'adding a second article also uses the stored source');
    const addTexts=(await phases()).map(p=>p.text);
    assert.ok(addTexts.some(t=>t.includes('正在提取所选篇目 1/3…')),'second extraction reports its own progress: '+JSON.stringify(addTexts));
    assert.deepEqual(await page.locator('#sheet .splitArticle strong').allTextContents(),['Alpha Story','Beta Story']);
    assert.match(await page.locator('#sheet').innerText(),/共 2 篇/);
    const listRows=await page.locator('#sheet .splitArticle').allInnerTexts();
    assert.match(listRows[1],/\d+ 词 · 约 \d+ 分钟/);
    assert.match(listRows[1],/中文简介：Beta paragraph 1/);
    const merged=await splitRows();
    assert.equal(merged.issues.length,1,'adding articles merges into the same issue');
    assert.deepEqual(merged.issues[0].articles.map(a=>[a.index,a.title]),[[0,'Alpha Story'],[1,'Beta Story']]);
    assert.deepEqual(merged.articles.map(r=>r.id).sort(),[doc.id+':0',doc.id+':1'].sort());
    assert.ok(merged.articles.find(r=>r.id===doc.id+':1').text.includes('Beta paragraph 1'));
    assert.deepEqual(Object.keys(await splitDocs()).sort(),[doc.id+':0',doc.id+':1'].sort());
    assert.deepEqual(await page.evaluate(id=>JSON.parse(localStorage.getItem('jd.history')||'{}')[id],doc.id+':0'),alphaHistory,'adding another article keeps the first article reading progress');
    assert.deepEqual(external,[]);
    console.log('PASS adding an article later locks already-added rows, merges into the same issue and keeps progress');

    // Read the second article from the same list; reload and confirm offline restore with preferences.
    await page.locator('#sheet .splitArticle').nth(1).click();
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

    // Removing the original issue deletes only the original document and preview; selected articles stay.
    await click('back');await page.waitForSelector('#library:not([hidden])');
    await tab('home');await page.waitForSelector('.pills');
    await click('filter','下载');await page.waitForSelector(`.article [data-do="manage"][data-v="${doc.id}"]`);
    await page.locator(`.article [data-do="manage"][data-v="${doc.id}"]`).click();
    await page.waitForSelector('#sheet .smallMenu');
    await click('confirmDelete',doc.id,'#sheet');
    await page.waitForSelector('#sheet [data-do="delete"]');
    assert.equal(await page.locator('#sheet .heading h2').innerText(),'移除原刊？');
    assert.match(await page.locator('#sheet').innerText(),/已加入书架的 2 篇仍会保留/);
    await click('delete',doc.id,'#sheet');
    await page.waitForFunction(()=>/已移除原刊，已选篇目仍保留在书架/.test(document.querySelector('#notice')?.textContent||''));
    await page.waitForSelector('#scrim',{state:'hidden'});
    assert.equal((await saved()).length,0,'only the original document row is deleted');
    const kept=await splitRows();
    assert.equal(kept.issues.length,1,'split issue records are not deleted with the original');
    assert.deepEqual(kept.articles.map(r=>r.title).sort(),['Alpha Story','Beta Story']);
    assert.deepEqual(Object.keys(await splitDocs()).sort(),[doc.id+':0',doc.id+':1'].sort());
    await page.waitForSelector(`.article [data-do="read"][data-v="${doc.id}:0"]`);
    await page.waitForSelector(`.article [data-do="read"][data-v="${doc.id}:1"]`);
    assert.equal(await page.locator('.article [data-do="manage"]').count(),2,'split articles expose per-article manage (remove single article)');
    await page.waitForFunction(async id=>!(await Intake.getBook(id))&&!(await Intake.getSource(id)),doc.id);
    const keptMarks=await marksState(),keptHistory=await historyState();
    assert.ok(keptMarks.some(m=>m.id===doc.id+':0'),'bookmark of the selected article is kept');
    assert.ok(keptHistory[doc.id+':1']&&keptHistory[doc.id+':1'].offset>200,'reading progress of the selected article is kept');
    assert.ok(keptHistory[doc.id+':0'],'reading progress of the other selected article is kept');

    // Reload: the orphaned selected articles come back on the shelf and restore offline.
    await page.reload();await page.waitForSelector('.hero');
    await tab('home');await page.waitForSelector('.pills');
    await click('filter','下载');
    await page.waitForSelector(`.article [data-do="read"][data-v="${doc.id}:0"]`);
    assert.equal(fileCalls.length,before,'orphan articles restore from local storage without network');
    const beforeOrphan=fileCalls.length;
    await page.locator(`.article [data-do="read"][data-v="${doc.id}:1"]`).click();
    await page.waitForSelector('#reader:not([hidden]) #flow .richArticle');
    assert.match(await page.locator('#flow .lead h1').textContent(),/Beta Story/);
    assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--size').trim()),'22px');
    await page.waitForFunction(()=>document.querySelector('#track').scrollTop>200,'orphan article restores its reading position');
    assert.equal(fileCalls.length,beforeOrphan);
    await click('back');await page.waitForSelector('#library:not([hidden])');
    console.log('PASS removing the original keeps selected articles, bookmarks and progress; orphan articles restore offline after reload');

    // Mid-extraction cancel: progress is cancellable and writes nothing; a retry succeeds from the stored source.
    await tab('home');await page.waitForSelector('.pills');
    await click('addPublication');await click('ebooks','','#sheet');
    await page.waitForSelector(`#sheet [data-do="ebookDownload"][data-v="${filePath}"]`,{timeout:20000});
    await click('ebookDownload',filePath,'#sheet');
    await page.waitForSelector('#sheet [data-do="intakeConfirm"]',{timeout:20000});
    const second=(await saved())[0];
    assert.ok(second&&second.id!==doc.id&&second.intake?.count===0,'re-download after removing the original creates a fresh preview');
    assert.equal(fileCalls.length,before+1,'the fresh download is the only extra network read');
    // Slow the extractor down so the cancel button can be clicked deterministically mid-flight.
    await page.evaluate(()=>{
      window.__realSplitSelected=Splitter.splitEpubSelectedAsync;
      const cancelled=()=>{const e=new Error('拆分已取消');e.cancelled=true;return e};
      Splitter.splitEpubSelectedAsync=async(bytes,hrefs,onProgress,isCancelled)=>{
        const stop=()=>isCancelled&&isCancelled();
        if(stop())throw cancelled();
        onProgress&&onProgress({phase:'unzip'});
        onProgress&&onProgress({phase:'parse',loaded:0,total:3});
        for(let i=0;i<3;i++){
          await new Promise(r=>setTimeout(r,250));
          if(stop())throw cancelled();
          onProgress&&onProgress({phase:'split',loaded:i,total:3});
        }
        return window.__realSplitSelected(bytes,hrefs,onProgress,isCancelled);
      };
    });
    await observePhases();
    await click('intakeConfirm');
    await page.waitForSelector('#sheet [data-do="intakeCancel"]');
    await page.waitForFunction(()=>/正在提取所选篇目/.test(document.querySelector('#sheet .taskProgress .grow')?.textContent||''));
    assert.equal(await page.locator('#sheet [data-do="intakeConfirm"]').count(),0,'confirm is replaced by cancel while busy');
    await click('intakeCancel');
    await page.waitForFunction(()=>/已取消提取/.test(document.querySelector('#notice')?.textContent||''));
    await page.waitForSelector('#sheet [data-do="intakeConfirm"]');
    assert.equal(await page.locator('#sheet .taskProgress').count(),0);
    assert.match(await action('intakeConfirm').innerText(),/加入书架 · 新增 2 篇/);
    const cancelledRows=await splitRows();
    assert.deepEqual({issues:cancelledRows.issues.length,articles:cancelledRows.articles.length},{issues:1,articles:2},'cancelled extraction writes no partial split records');
    assert.ok(!cancelledRows.issues.some(i=>i.id===second.id));
    assert.deepEqual(Object.keys(await splitDocs()).sort(),[doc.id+':0',doc.id+':1'].sort());
    const cancelledBook=await intakeBook(second.id);
    assert.deepEqual(cancelledBook.selected,[]);
    assert.equal((await saved()).find(d=>d.id===second.id).intake.count,0);
    // Retry with the real extractor.
    await page.evaluate(()=>{Splitter.splitEpubSelectedAsync=window.__realSplitSelected});
    await observePhases();
    await click('intakeConfirm');
    await page.waitForFunction(()=>/已加入 2 篇，共 2 篇/.test(document.querySelector('#notice')?.textContent||''),{timeout:20000});
    await page.waitForFunction(()=>document.querySelectorAll('#sheet .splitArticle').length===2);
    assert.deepEqual(await page.locator('#sheet .splitArticle strong').allTextContents(),['Alpha Story','Beta Story']);
    const retryTexts=(await phases()).map(p=>p.text);
    assert.ok(retryTexts.some(t=>t.includes('正在解压 EPUB…'))&&retryTexts.some(t=>t.includes('正在提取所选篇目 3/3…')),JSON.stringify(retryTexts));
    const afterRetry=await splitRows();
    assert.equal(afterRetry.issues.length,2);
    assert.deepEqual(afterRetry.articles.map(r=>r.id).sort(),[doc.id+':0',doc.id+':1',second.id+':0',second.id+':1'].sort());
    assert.deepEqual(Object.keys(await splitDocs()).sort(),[doc.id+':0',doc.id+':1',second.id+':0',second.id+':1'].sort());
    assert.equal((await saved()).find(d=>d.id===second.id).intake.count,2);
    assert.equal(fileCalls.length,before+1,'retry after cancel uses the stored source');
    assert.deepEqual(external,[]);
    await page.keyboard.press('Escape');await page.waitForSelector('#scrim',{state:'hidden'});
    assert.deepEqual(errors,[]);
    console.log('PASS cancelling an extraction mid-flight writes no partial records and the retry succeeds from the stored source');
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

    // Stage B API: lightweight index, selective extraction, fallback numbering and declaration guard.
    const splitterApi=await page.evaluate(async([b64,smallB64,declB64,publicB64,subsetB64,entityB64])=>{
      const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
      const brief=a=>({title:a.title,section:a.section,href:a.href,spine:a.spine,chars:a.chars,images:a.images,words:a.words,text:a.text,html:a.html,css:a.css,assetTypes:a.assets.map(x=>x.type),assetSizes:a.assets.map(x=>x.bytes.length)});
      const epub=bytes(b64),small=bytes(smallB64);
      const index=Splitter.indexEpub(epub),full=Splitter.splitEpub(epub);
      const progress=[];
      const selected=await Splitter.splitEpubSelectedAsync(epub,['OEBPS/Text/ch2.xhtml'],p=>progress.push({...p}));
      const selectedSync=Splitter.splitEpubSelected(epub,new Set(['OEBPS/Text/ch2.xhtml']));
      const allSelected=Splitter.splitEpubSelected(epub,full.articles.map(a=>a.href));
      const smallIndex=Splitter.indexEpub(small);
      const smallSelected=await Splitter.splitEpubSelectedAsync(small,['OEBPS/Text/c.xhtml']);
      const cancelPhases=[];let cancelled=false,cancelFlag=null;
      try{
        await Splitter.splitEpubSelectedAsync(epub,['OEBPS/Text/ch2.xhtml'],p=>{cancelPhases.push(p.phase);cancelled=true},()=>cancelled);
      }catch(error){cancelFlag=!!error.cancelled}
      const errorOf=fn=>{try{fn();return 'no-error'}catch(error){return error.message}};
      return {
        exports:Object.keys(Splitter),
        index,full:full.articles.map(brief),
        selected:selected.articles.map(brief),selectedSync:selectedSync.articles.map(brief),allSelected:allSelected.articles.map(brief),
        progress,smallIndex,smallSelected:smallSelected.articles.map(brief),
        cancelPhases,cancelFlag,
        declIndex:Splitter.indexEpub(bytes(declB64)),
        declFull:Splitter.splitEpub(bytes(declB64)),
        publicIndex:Splitter.indexEpub(bytes(publicB64)),
        publicFull:Splitter.splitEpub(bytes(publicB64)),
        subsetError:errorOf(()=>Splitter.indexEpub(bytes(subsetB64))),
        entityError:errorOf(()=>Splitter.splitEpub(bytes(entityB64)))
      };
    },[
      Buffer.from(epub).toString('base64'),
      Buffer.from(smallEpub).toString('base64'),
      Buffer.from(declEpub).toString('base64'),
      Buffer.from(publicDoctypeEpub).toString('base64'),
      Buffer.from(subsetEpub).toString('base64'),
      Buffer.from(entityEpub).toString('base64')
    ]);
    assert.deepEqual(splitterApi.exports.sort(),['indexEpub','splitEpub','splitEpubAsync','splitEpubSelected','splitEpubSelectedAsync']);
    assert.equal(splitterApi.index.title,'Split Test Weekly · 2026.12.20');
    assert.equal(splitterApi.index.articles.length,2);
    const idxA=splitterApi.index.articles[0],idxB=splitterApi.index.articles[1];
    assert.deepEqual([idxA.spine,idxA.href,idxA.title,idxA.section,idxA.standfirst,idxA.images],[1,'OEBPS/Text/ch1.xhtml','Alpha Story','','',2]);
    assert.deepEqual([idxB.spine,idxB.href,idxB.title,idxB.section,idxB.images],[2,'OEBPS/Text/ch2.xhtml','Beta Story','',1]);
    assert.ok(idxA.text.includes('Alpha paragraph 1')&&idxA.text.includes('\n\n')&&!idxA.text.includes('window.evil'));
    assert.equal(idxA.chars,idxA.text.length);
    assert.equal(idxA.words,(idxA.text.match(/[A-Za-z]+(?:['’][A-Za-z]+)*/g)||[]).length);
    assert.ok(idxA.words>=40&&idxA.intro.startsWith('Alpha paragraph 1. Readers follow the river')&&idxA.intro.length<=260);
    assert.ok(idxB.intro.startsWith('Beta paragraph 1. Readers follow the river'));
    assert.deepEqual(splitterApi.full.map(a=>a.spine),[1,2]);
    assert.deepEqual(splitterApi.full.map(a=>a.title),['Alpha Story','Beta Story']);
    assert.deepEqual(splitterApi.full.map(a=>a.assetTypes),[['image/png'],['image/png']]);
    assert.equal(splitterApi.selected.length,1);
    const only=splitterApi.selected[0];
    assert.deepEqual([only.title,only.spine,only.href,only.section,only.images,only.assetTypes],['Beta Story',2,'OEBPS/Text/ch2.xhtml','',1,['image/png']]);
    assert.ok(only.assetSizes[0]>0&&only.html.includes('jd-asset:0'));
    assert.ok(only.text.includes('Beta paragraph 1')&&!only.text.includes('Alpha')&&!only.html.includes('evil.example'));
    assert.equal(only.chars,only.text.length);
    assert.equal(only.words,(only.text.match(/[A-Za-z]+(?:['’][A-Za-z]+)*/g)||[]).length);
    assert.deepEqual(splitterApi.selectedSync,splitterApi.selected,'sync and async selective extraction agree');
    assert.deepEqual(splitterApi.allSelected.map(a=>a.title),['Alpha Story','Beta Story']);
    assert.deepEqual(splitterApi.allSelected.map(a=>a.assetTypes),[['image/png'],['image/png']]);
    assert.deepEqual(splitterApi.progress.map(p=>p.phase),['unzip','parse','split','split','split','split']);
    assert.deepEqual(splitterApi.progress[1],{phase:'parse',loaded:0,total:3});
    assert.deepEqual(splitterApi.progress.filter(p=>p.phase==='split').map(p=>[p.loaded,p.total]),[[0,3],[1,3],[2,3],[3,3]]);
    assert.deepEqual(splitterApi.smallIndex.articles.map(a=>[a.spine,a.href,a.title,a.section]),[
      [0,'OEBPS/Text/b.xhtml','Article 1','Feature'],
      [1,'OEBPS/Text/c.xhtml','Article 2','Culture']
    ]);
    const sb=splitterApi.smallIndex.articles[0];
    assert.equal(sb.standfirst,'A short standfirst introducing the river feature.');
    assert.ok(sb.intro.startsWith('Intro paragraph: this long opening paragraph')&&sb.intro.length<=260);
    assert.ok(sb.text.startsWith('A short standfirst introducing the river feature.\n\nIntro paragraph:'));
    assert.equal(splitterApi.smallIndex.articles[1].standfirst,'');
    assert.equal(splitterApi.smallSelected.length,1);
    assert.deepEqual([splitterApi.smallSelected[0].title,splitterApi.smallSelected[0].section,splitterApi.smallSelected[0].spine,splitterApi.smallSelected[0].href],['Article 2','Culture',1,'OEBPS/Text/c.xhtml']);
    assert.deepEqual(splitterApi.smallSelected[0].assetTypes,[]);
    assert.deepEqual(splitterApi.cancelPhases,['unzip']);
    assert.equal(splitterApi.cancelFlag,true);
    assert.equal(splitterApi.declIndex.articles.length,2,'plain <!DOCTYPE html> in xhtml is accepted');
    assert.equal(splitterApi.declFull.articles.length,2,'plain DOCTYPE xhtml extracts cleanly');
    assert.ok(splitterApi.declFull.articles[0].text.includes('Doctype paragraph number 1'));
    assert.equal(splitterApi.publicIndex.articles.length,2,'PUBLIC/SYSTEM DOCTYPE in container, OPF, NCX and xhtml is accepted');
    assert.deepEqual(splitterApi.publicIndex.articles.map(a=>[a.title,a.section]),[['Article 1','Feature'],['Article 2','Culture']]);
    assert.equal(splitterApi.publicFull.articles.length,2);
    assert.ok(splitterApi.publicFull.articles[0].text.includes('First paragraph number 1'));
    for(const message of [splitterApi.subsetError,splitterApi.entityError]){
      assert.match(message,/排版声明无法安全解析/);
      assert.match(message,/不是你的操作问题/);
      assert.match(message,/来源版本/);
      assert.match(message,/反馈刊名和期号/);
      assert.doesNotMatch(message,/电子书使用了不支持的内容声明/);
    }
    console.log('PASS indexEpub returns lightweight fields in stable spine order');
    console.log('PASS splitEpubSelected(Async) extracts only selected articles and keeps index numbering, progress and cancellation');
    console.log('PASS plain/PUBLIC DOCTYPE declarations are accepted while ENTITY and internal subsets stay rejected with actionable Chinese');
    console.log('PASS split flow: one download, real staged progress, full built-in reader features, offline restore and cleanup');
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
