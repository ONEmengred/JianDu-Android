'use strict';
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {zipSync,strToU8}=require('fflate');
const {launch}=require('./imports.cjs');
const origin='https://appassets.androidplatform.net';
const web=path.resolve('web');
const samplePdf=new Uint8Array(fs.readFileSync('tests/imports/sample.pdf'));
const container=`<?xml version="1.0"?><container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`;
const opf=`<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>The Economist · 2026.12.12</dc:title></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml"/><item id="c1" href="Text/ch1.xhtml" media-type="application/xhtml+xml"/><item id="c2" href="Text/ch2.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="nav" linear="no"/><itemref idref="c1"/><itemref idref="c2"/></spine></package>`;
const EP_CH1_PARAS=[
  'A river runs through the city and the bank is green.',
  'Second paragraph & more text for the reader.',
  'Economic editors examine prices, trade, public spending and jobs across many countries every single week.',
  'Additional reporting explains how households, firms and policymakers respond when energy costs rise and wages adjust slowly across the year.'
];
const EP_CH2_PARAS=[
  'Final chapter paragraph stays available offline.',
  'Readers can revisit every selected essay without a network connection, because the complete text, captions and layout remain on the device.',
  'Editors check the final proofs carefully before the issue goes to print and archive each section for future reference.'
];
const epub=new Uint8Array(zipSync({
  'mimetype':[strToU8('application/epub+zip'),{level:0}],
  'META-INF/container.xml':strToU8(container),
  'OEBPS/content.opf':strToU8(opf),
  'OEBPS/nav.xhtml':strToU8(`<html xmlns="http://www.w3.org/1999/xhtml"><body><nav><h1>目录</h1><p>导航目录不应出现</p></nav></body></html>`),
  'OEBPS/Text/ch1.xhtml':strToU8(`<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>Chapter one</title></head><body><h1>Leaders</h1>${EP_CH1_PARAS.slice(0,3).map(p=>`<p>${p.replace('&','&amp;')}</p>`).join('')}<p>${EP_CH1_PARAS[3]}</p><script>window.evil=1</script></body></html>`),
  'OEBPS/Text/ch2.xhtml':strToU8(`<html xmlns="http://www.w3.org/1999/xhtml"><body><h1>Final chapter</h1><p>${EP_CH2_PARAS[0]}</p><p>${EP_CH2_PARAS[1]}</p><p>${EP_CH2_PARAS[2]}</p><nav><p>Hidden navigation</p></nav><figure><p>Figure caption stays with the chapter.</p></figure></body></html>`)
}));
const emptyZip=new Uint8Array(zipSync({'mimetype':strToU8('application/epub+zip')}));
const noTextEpub=new Uint8Array(zipSync({
  'META-INF/container.xml':strToU8(container),
  'OEBPS/content.opf':strToU8(opf),
  'OEBPS/Text/ch1.xhtml':strToU8(`<html xmlns="http://www.w3.org/1999/xhtml"><body><p>Too short.</p><script>window.evil=1</script></body></html>`),
  'OEBPS/Text/ch2.xhtml':strToU8(`<html xmlns="http://www.w3.org/1999/xhtml"><body><script>ignore()</script></body></html>`)
}));
const dirs={
  '01_economist':['te_2026.12.12','te_2026.12.05','te_2026.11.28'],
  '02_new_yorker':['2026.12.14','2026.12.07'],
  '04_atlantic':['2026.09.02','2026.08.02'],
  '05_wired':['2026.12.02','2026.11.02']
};
const files={
  '01_economist/te_2026.12.12':[
    {type:'file',name:'README.md',size:1137},
    {type:'file',name:'TheEconomist.2026.12.12.epub',size:5964008},
    {type:'file',name:'TheEconomist.2026.12.12.pdf',size:8568649},
    {type:'file',name:'TheEconomist.2026.12.12.mobi',size:7475109}
  ],
  '01_economist/te_2026.12.05':[
    {type:'file',name:'README.md',size:1137},
    {type:'file',name:'TheEconomist.2026.12.05.epub',size:6027876},
    {type:'file',name:'TheEconomist.2026.12.05.pdf',size:8727578}
  ],
  '02_new_yorker/2026.12.14':[
    {type:'file',name:'README.md',size:1125},
    {type:'file',name:'new_yorker.2026.12.14.epub',size:7318834},
    {type:'file',name:'new_yorker.2026.12.14.pdf',size:13109477},
    {type:'file',name:'new_yorker.2026.12.14.mobi',size:12429790}
  ],
  '04_atlantic/2026.09.02':[
    {type:'file',name:'Atlantic_2026.09.02.epub',size:33643676},
    {type:'file',name:'Atlantic_2026.09.02.pdf',size:44444541}
  ],
  '05_wired/2026.12.02':[
    {type:'file',name:'wired_2026.12.02.epub',size:70*1024*1024}
  ]
};
const P={
  economistEpub:'01_economist/te_2026.12.12/TheEconomist.2026.12.12.epub',
  economistPdf:'01_economist/te_2026.12.12/TheEconomist.2026.12.12.pdf',
  olderEconomistEpub:'01_economist/te_2026.12.05/TheEconomist.2026.12.05.epub',
  newYorkerPdf:'02_new_yorker/2026.12.14/new_yorker.2026.12.14.pdf',
  atlanticEpub:'04_atlantic/2026.09.02/Atlantic_2026.09.02.epub',
  wiredEpub:'05_wired/2026.12.02/wired_2026.12.02.epub'
};
async function run(){
  const browser=await launch(),errors=[],apiCalls=[],fileCalls=[],external=[];
  let offlineCatalog=false;
  const failOnce=new Map();
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'zh-CN'});
    page.setDefaultTimeout(8000);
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
        apiCalls.push(p);
        if(offlineCatalog)return route.fulfill({status:503,body:''});
        if(dirs[p])return route.fulfill({contentType:'application/json',body:JSON.stringify([...dirs[p].map(name=>({type:'dir',name,size:0,path:`${p}/${name}`})),{type:'file',name:'README.md',size:900}])});
        if(files[p])return route.fulfill({contentType:'application/json',body:JSON.stringify(files[p].map(item=>({...item,path:`${p}/${item.name}`})))});
        return route.fulfill({status:404,body:'not found'});
      }
      if(u.pathname==='/api/ebook'){
        const p=u.searchParams.get('path')||'';
        fileCalls.push(p);
        if(failOnce.has(p)){const status=failOnce.get(p);failOnce.delete(p);if(status==='network')return route.abort('failed');return route.fulfill({status,body:''});}
        if(p===P.economistEpub||p===P.atlanticEpub||p===P.olderEconomistEpub)return route.fulfill({contentType:'application/octet-stream',body:Buffer.from(epub)});
        if(p===P.economistPdf||p===P.newYorkerPdf)return route.fulfill({contentType:'application/pdf',body:Buffer.from(samplePdf)});
        return route.fulfill({status:502,body:''});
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
    const splitState=()=>page.evaluate(()=>new Promise((resolve,reject)=>{
      const open=indexedDB.open('jiandu-split');open.onerror=()=>reject(open.error);
      open.onsuccess=()=>{
        const db=open.result,tx=db.transaction(['issues','articles'],'readonly');
        const issues=tx.objectStore('issues').getAll(),articles=tx.objectStore('articles').getAll();
        let pending=2;const out={};
        const done=()=>{if(--pending===0){db.close();resolve(out)}};
        issues.onsuccess=()=>{out.issues=issues.result;done()};
        articles.onsuccess=()=>{out.articles=articles.result;done()};
      };
    }));
    const localSplitDocs=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('jd.splitDocs')||'{}'));
    const waitHeading=text=>page.waitForFunction(t=>{const h=document.querySelector('#sheet .heading h2');return !!h&&h.textContent===t},text);
    const waitNotice=text=>page.waitForFunction(t=>{const n=document.querySelector('#notice');return !!n&&!n.hidden&&(n.textContent||'').includes(t)},text);
    const openSheet=async()=>{
      if(await page.locator('#reader').isVisible())await click('back');
      if(await page.locator('#scrim').isVisible())await page.locator('#sheet .heading [data-do="close"]').first().click();
      await tab('home');await click('addPublication');await click('ebooks','','#sheet');
      await page.waitForSelector('#sheet .ebookPub');
    };
    const waitCatalog=()=>page.waitForFunction(()=>document.querySelectorAll('#sheet .ebookPub').length===4&&document.querySelectorAll('#sheet .ebookActions button').length>0&&!document.querySelector('#sheet [role="status"]'));
    const stripMarker=s=>s.replace(/^\W+/u,'');
    await page.goto(origin+'/index.html');await page.waitForSelector('.hero');
    assert.deepEqual(apiCalls,[]);assert.deepEqual(fileCalls,[]);
    console.log('PASS page loads without contacting the ebook catalog');

    await click('addPublication');assert.match(await page.innerText('#sheet'),/外刊杂志/);
    await click('ebooks','','#sheet');await waitCatalog();
    assert.deepEqual(apiCalls,[
      '01_economist','01_economist/te_2026.12.12',
      '02_new_yorker','02_new_yorker/2026.12.14',
      '04_atlantic','04_atlantic/2026.09.02',
      '05_wired','05_wired/2026.12.02'
    ]);
    assert.deepEqual(await page.locator('#sheet .ebookPub .label').allTextContents(),[
      'The Economist · 经济学人','The New Yorker · 纽约客','The Atlantic · 大西洋月刊','Wired · 连线'
    ]);
    assert.equal(await page.locator('#sheet .ebookIssue').count(),4);
    const buttons=await page.locator('#sheet .ebookActions button').evaluateAll(nodes=>nodes.map(n=>({do:n.dataset.do,v:n.dataset.v,text:n.innerText,disabled:n.disabled})));
    assert.equal(buttons.length,7);
    assert.ok(buttons.every(b=>b.do==='ebookDownload'&&!b.disabled));
    assert.ok(buttons.every(b=>!/MOBI/.test(b.text)));
    assert.equal(buttons.filter(b=>b.v===P.wiredEpub)[0].text.includes('67 MB'),false);
    assert.match(buttons.filter(b=>b.v===P.wiredEpub)[0].text,/下载 EPUB · 70 MB/);
    console.log('PASS four publications, latest issue, supported formats and exact catalog paths');

    await page.setViewportSize({width:320,height:640});
    assert.ok(await page.locator('#sheet').evaluate(s=>s.scrollWidth<=s.clientWidth+1));
    assert.ok(await page.locator('#sheet .ebookFile button').evaluateAll(nodes=>nodes.every(b=>b.getBoundingClientRect().right<=b.closest('#sheet').getBoundingClientRect().right+1)));
    await click('close','','#sheet');
    await tab('discover');
    assert.ok(await page.locator('.mast').evaluate(m=>m.scrollWidth<=m.clientWidth+1));
    assert.ok(await page.locator('.mast [data-do="ebooks"]').isVisible());
    await page.setViewportSize({width:390,height:844});
    await page.locator('.mast [data-do="ebooks"]').click();await waitCatalog();
    assert.deepEqual(apiCalls.length,8);
    console.log('PASS discover entry and 320px narrow layout');

    await click('ebookDownload',P.wiredEpub,'#sheet');
    await page.getByText('文件超过 64 MB，暂不支持本机保存。').waitFor();
    assert.deepEqual(fileCalls,[]);
    console.log('PASS files over 64 MB rejected before any download request');

    // ---- EPUB：下载后只保存预览与原刊文件，选篇确认后才按篇提取 ----
    await click('ebookDownload',P.economistEpub,'#sheet');
    await waitHeading('选择要加入书架的篇目');
    assert.deepEqual(fileCalls,[P.economistEpub]);
    assert.equal(await page.locator('#sheet .intakeTitle').textContent(),'The Economist · 2026.12.12');
    assert.equal(await page.locator('#sheet .intakeRow').count(),2);
    const previewRows=await page.locator('#sheet .intakeRow').evaluateAll(nodes=>nodes.map(n=>({v:n.dataset.v,text:n.innerText,pressed:n.getAttribute('aria-pressed'),chosen:n.classList.contains('chosen'),disabled:n.disabled})));
    assert.deepEqual(previewRows.map(r=>r.v),['0','1']);
    assert.match(previewRows[0].text,/Leaders/);
    assert.match(previewRows[0].text,/推荐/);
    assert.match(previewRows[0].text,/词 · 约 \d+ 分钟/);
    assert.match(previewRows[0].text,/A river runs through the city and the bank is green\./);
    assert.match(previewRows[0].text,/推荐理由/);
    assert.match(previewRows[1].text,/Final chapter/);
    assert.match(previewRows[1].text,/推荐/);
    assert.ok(previewRows.every(r=>r.chosen&&r.pressed==='true'&&!r.disabled),'推荐篇目默认已选');
    assert.match(await action('intakeConfirm').innerText(),/加入书架 · 新增 2 篇/);
    assert.match(await page.locator('#sheet .intakeSummary').innerText(),/已选 2 \/ 2 篇/);
    let docs=await saved();assert.equal(docs.length,1,'下载后即写入原刊文档');
    const [economist]=docs;
    assert.equal(economist.kind,'下载');assert.equal(economist.source,'The Economist');assert.equal(economist.topic,'经济');
    assert.equal(economist.title,'The Economist · 2026.12.12');assert.equal(economist.full,false);assert.equal(economist.text,'');
    assert.deepEqual(economist.ebook,{pub:'economist',issue:'te_2026.12.12',path:P.economistEpub,format:'epub',size:5964008});
    assert.deepEqual(economist.aliases,['ebook:'+P.economistEpub]);
    assert.equal(economist.intake.bookId,economist.id);assert.equal(economist.intake.count,0);
    assert.equal(economist.intake.format,'epub');assert.equal(economist.intake.origin,'download');
    assert.equal(economist.intake.size,5964008);
    assert.deepEqual(await localSplitDocs(),{},'选篇预览阶段不应提取或写入 splitDocs');
    const storedBook=await page.evaluate(id=>Intake.getBook(id),economist.id);
    assert.deepEqual(storedBook.previews.map(p=>p.title),['Leaders','Final chapter']);
    assert.deepEqual(storedBook.recommended.map(r=>r.index),[0,1]);
    assert.deepEqual(storedBook.selected,[]);
    console.log('PASS EPUB download opens intake preview with recommendations and saves a preview-only shelf doc');

    // 勾选/取消交互
    await click('intakeToggle','0','#sheet');
    assert.equal(await action('intakeToggle','0','#sheet').getAttribute('aria-pressed'),'false');
    assert.match(await page.locator('#sheet .intakeSummary').innerText(),/已选 1 \/ 2 篇/);
    assert.match(await action('intakeConfirm').innerText(),/加入书架 · 新增 1 篇/);
    await click('intakeToggle','1','#sheet');
    assert.match(await page.locator('#sheet .intakeSummary').innerText(),/已选 0 \/ 2 篇/);
    assert.doesNotMatch(await action('intakeConfirm').innerText(),/新增/);
    await click('intakeConfirm');
    await waitNotice('请先勾选要加入书架的篇目。');
    assert.equal(await page.locator('#sheet .heading h2').textContent(),'选择要加入书架的篇目');
    assert.equal((await saved())[0].intake.count,0);
    assert.deepEqual(await localSplitDocs(),{});
    await click('intakeToggle','0','#sheet');
    await click('intakeToggle','1','#sheet');
    assert.match(await action('intakeConfirm').innerText(),/加入书架 · 新增 2 篇/);
    console.log('PASS intake selection toggles, empty-selection guard and confirm counter');

    await click('intakeConfirm');
    await waitHeading('合订本选篇');
    assert.equal(await page.locator('#sheet .heading h2').textContent(),'合订本选篇');
    assert.match(await page.locator('#sheet .splitHead').innerText(),/The Economist · 2026\.12\.12/);
    assert.match(await page.locator('#sheet .splitHead').innerText(),/共 2 篇/);
    assert.equal(await page.locator('#sheet .splitArticle').count(),2);
    assert.deepEqual(await page.locator('#sheet .splitArticle strong').allTextContents(),['Leaders','Final chapter']);
    assert.equal(await page.locator('#sheet .splitArticle').first().getAttribute('data-v'),`${economist.id}:0`);
    docs=await saved();assert.equal(docs.length,1);
    assert.equal(docs[0].intake.count,2);assert.equal(docs[0].full,false);assert.equal(docs[0].text,'');
    const splitDocs=await localSplitDocs();
    assert.deepEqual(Object.keys(splitDocs).sort(),[`${economist.id}:0`,`${economist.id}:1`]);
    const s0=splitDocs[`${economist.id}:0`],s1=splitDocs[`${economist.id}:1`];
    assert.equal(s0.kind,'下载');assert.equal(s0.source,'The Economist');assert.equal(s0.topic,'经济');
    assert.equal(s0.title,'Leaders');assert.equal(s1.title,'Final chapter');
    assert.equal(s0.full,true);assert.equal(s0.text,'');
    assert.ok(s0.split.words>0);
    assert.equal(s0.split.issueId,economist.id);assert.equal(s0.split.index,0);assert.equal(s0.split.pub,'economist');
    assert.equal(s1.split.index,1);assert.ok(s0.split.chars>200&&s0.split.words>=40);
    assert.ok(s1.split.chars>200&&s1.split.words>=40);
    const splitDb=await splitState();
    assert.equal(splitDb.issues.length,1);assert.equal(splitDb.articles.length,2);
    const meta=splitDb.issues[0];
    assert.equal(meta.id,economist.id);assert.equal(meta.title,economist.title);assert.equal(meta.pub,'economist');
    assert.equal(meta.count,2);assert.equal(meta.kind,'下载');
    assert.deepEqual(meta.articles.map(a=>a.index),[0,1]);
    assert.deepEqual(meta.articles.map(a=>a.title),['Leaders','Final chapter']);
    const row0=splitDb.articles.find(r=>r.id===`${economist.id}:0`),row1=splitDb.articles.find(r=>r.id===`${economist.id}:1`);
    assert.ok(row0&&row1);
    assert.equal(row0.issueId,economist.id);assert.equal(row0.index,0);assert.equal(row1.index,1);
    assert.match(row0.html,/<h1[^>]*>Leaders<\/h1>/);
    for(const p of EP_CH1_PARAS)assert.ok(row0.text.includes(p),'第 1 篇正文保留段落: '+p);
    assert.ok(row0.text.indexOf(EP_CH1_PARAS[0])<row0.text.indexOf(EP_CH1_PARAS[1])&&row0.text.indexOf(EP_CH1_PARAS[1])<row0.text.indexOf(EP_CH1_PARAS[2])&&row0.text.indexOf(EP_CH1_PARAS[2])<row0.text.indexOf(EP_CH1_PARAS[3]));
    assert.doesNotMatch(row0.html,/window\.evil|导航目录|Chapter one|Hidden navigation/);
    assert.doesNotMatch(row1.html,/Hidden navigation/);
    assert.ok(row1.html.includes('Figure caption stays with the chapter.'),'配图/图注保留在新流程的正文中');
    for(const p of EP_CH2_PARAS)assert.ok(row1.text.includes(p),'第 2 篇正文保留段落: '+p);
    assert.ok(row1.text.includes('Figure caption stays with the chapter.'));
    assert.match(row0.text,/Second paragraph & more text for the reader\./);
    console.log('PASS confirmed EPUB selection extracts chosen essays into split store and shelf index');

    // 打开提取出的第 1 篇：原文、配图/版式保留在阅读器里
    await click('read',`${economist.id}:0`,'#sheet');
    await page.waitForSelector('#reader:not([hidden])');
    assert.equal(await page.locator('#flow h1').first().textContent(),'Leaders');
    assert.match(await page.locator('#flow .topic').textContent(),/The Economist/);
    assert.ok(await page.locator('#flow .richArticle').isVisible());
    assert.equal(stripMarker(await page.locator('#flow .richArticle h1').textContent()),'Leaders');
    const paragraphs=await page.locator('#flow .richArticle p[data-p]').evaluateAll(nodes=>nodes.map(n=>n.textContent.replace(/^\W+/u,'')));
    assert.deepEqual(paragraphs,EP_CH1_PARAS);
    const richText=await page.locator('#flow .richArticle').textContent();
    for(const p of EP_CH1_PARAS)assert.ok(richText.includes(p));
    assert.doesNotMatch(richText,/window\.evil|导航目录|Chapter one|Hidden navigation|Hidden caption/);
    await click('back');
    assert.ok(await page.locator('#reader').isHidden());
    console.log('PASS extracted essay opens offline in the reader with original paragraphs, entity decoding and script/nav stripping');

    await openSheet();await waitCatalog();
    assert.deepEqual(apiCalls.length,8,'cached catalog avoids another API call');
    let econFile=page.locator('#sheet .ebookFile').filter({has:page.locator(`[data-v="${economist.id}"]`)});
    assert.match(await econFile.innerText(),/已保存 · 已选 2 篇/);
    assert.match(await econFile.innerText(),/调整选篇/);
    assert.equal(await econFile.locator('[data-do="ebookDownload"]').count(),0);
    // 从外刊列表进入已保存文档：打开合订本选篇；「调整选篇」打开锁定预览
    await click('ebookRead',economist.id,'#sheet');
    await waitHeading('合订本选篇');
    assert.equal(await page.locator('#sheet .splitArticle').count(),2);
    await page.locator('#sheet .heading [data-do="close"]').click();
    await openSheet();await waitCatalog();
    assert.deepEqual(apiCalls.length,8,' reopening the sheet keeps the cached catalog');
    await click('intakeAdd',economist.id,'#sheet');
    await waitHeading('选择要加入书架的篇目');
    const lockedRows=await page.locator('#sheet .intakeRow').evaluateAll(nodes=>nodes.map(n=>({text:n.innerText,disabled:n.disabled,pressed:n.getAttribute('aria-pressed'),chosen:n.classList.contains('chosen')})));
    assert.equal(lockedRows.length,2);
    assert.ok(lockedRows.every(r=>r.disabled&&r.pressed==='true'&&r.chosen));
    assert.ok(lockedRows.every(r=>/已入库/.test(r.text)));
    assert.doesNotMatch(await action('intakeConfirm').innerText(),/新增/);
    await click('intakeConfirm');
    await waitNotice('没有新增篇目；已入库的篇目不会重复保存。');
    assert.equal((await saved()).length,1);
    assert.equal((await saved())[0].intake.count,2);
    assert.equal(Object.keys(await localSplitDocs()).length,2);
    await page.locator('#sheet .heading [data-do="close"]').click();
    console.log('PASS saved EPUB reopens intake list, adjust view locks chosen essays and sheet shows selected count');

    await openSheet();await waitCatalog();
    assert.deepEqual(apiCalls.length,8,'cached catalog avoids another API call');
    // ---- 无可用大纲的 PDF：整本保存并提示未拆分 ----
    await click('ebookDownload',P.newYorkerPdf,'#sheet');
    await waitNotice('已整本保存；未检测到可用大纲，未拆分');
    await page.waitForFunction(()=>document.querySelectorAll('#sheet [data-do="ebookRead"]').length===2);
    assert.equal(await page.locator('#notice').textContent(),'《new_yorker.2026.12.14》已整本保存；未检测到可用大纲，未拆分');
    docs=await saved();assert.equal(docs.length,2);
    const newYorker=docs.find(d=>d.ebook?.path===P.newYorkerPdf);
    assert.ok(newYorker);
    assert.equal(newYorker.kind,'下载');assert.equal(newYorker.source,'The New Yorker');assert.equal(newYorker.topic,'人文');assert.equal(newYorker.title,'new_yorker.2026.12.14');
    assert.equal(newYorker.full,true);assert.equal(newYorker.intake,undefined);
    assert.equal(newYorker.ebook.format,'pdf');assert.equal(newYorker.ebook.pub,'new_yorker');assert.equal(newYorker.ebook.issue,'2026.12.14');assert.equal(newYorker.ebook.size,13109477);
    assert.match(newYorker.text,/A river runs through the city\.[\s\S]*The bank of the river is green\./);
    assert.deepEqual(fileCalls,[P.economistEpub,P.newYorkerPdf]);
    const nyFile=page.locator('#sheet .ebookFile').filter({has:page.locator(`[data-v="${newYorker.id}"]`)});
    assert.match(await nyFile.innerText(),/已保存 · 阅读 PDF/);
    assert.equal(await nyFile.locator('[data-do="intakeAdd"]').count(),0);
    assert.deepEqual(Object.keys(await localSplitDocs()).sort(),[`${economist.id}:0`,`${economist.id}:1`],'无大纲 PDF 不进入选篇/split 流程');
    console.log('PASS PDF download without usable outline saves the whole book with a clear notice');

    await click('ebookRead',newYorker.id,'#sheet');
    await page.waitForSelector('#reader:not([hidden])');
    assert.equal(await page.locator('#flow h1').first().textContent(),'new_yorker.2026.12.14');
    assert.match(await page.locator('#flow .topic').textContent(),/The New Yorker/);
    assert.ok(await page.locator('#flow p[data-p]').count()>0);
    assert.match(await page.locator('#flow').innerText(),/A river runs through the city\.[\s\S]*The bank of the river is green\./);
    await click('back');
    assert.ok(await page.locator('#reader').isHidden());
    console.log('PASS whole-book PDF opens offline in the reader');

    await openSheet();await waitCatalog();
    failOnce.set(P.atlanticEpub,502);
    await click('ebookDownload',P.atlanticEpub,'#sheet');
    await page.locator('#sheet .ebookFile .failed').waitFor();
    assert.match(await page.locator('#sheet .ebookFile').filter({has:page.locator(`[data-v="${P.atlanticEpub}"]`)}).innerText(),/下载失败，请检查网络后重试。/);
    assert.equal((await saved()).length,2);
    await click('ebookDownload',P.atlanticEpub,'#sheet');
    await waitHeading('选择要加入书架的篇目');
    assert.equal(await page.locator('#sheet .intakeRow').count(),2);
    docs=await saved();assert.equal(docs.length,3,'重试成功后仅保存预览与原刊');
    const atlantic=docs.find(d=>d.ebook?.path===P.atlanticEpub);
    assert.ok(atlantic);assert.equal(atlantic.intake.count,0);
    assert.equal(fileCalls.filter(p=>p===P.atlanticEpub).length,2);
    await click('intakeConfirm');
    await waitHeading('合订本选篇');
    assert.equal(await page.locator('#sheet .splitArticle').count(),2);
    const atlanticSplit=await localSplitDocs();
    assert.ok(atlanticSplit[`${atlantic.id}:0`]&&atlanticSplit[`${atlantic.id}:1`]);
    assert.equal((await saved()).find(d=>d.id===atlantic.id).intake.count,2);
    console.log('PASS failed download is reported inline and retried successfully');

    await openSheet();await waitCatalog();
    assert.equal(await page.locator('#sheet [data-do="ebookRead"]').count(),3);
    const beforeOlder=fileCalls.length;
    await click('ebookOlder','economist','#sheet');
    await page.waitForFunction(()=>document.querySelectorAll('#sheet .ebookPub')[0].querySelectorAll('.ebookIssue').length===2);
    assert.deepEqual(await page.locator('#sheet .ebookPub').first().locator('.ebookIssue strong').allTextContents(),['2026.12.12 期','2026.12.05 期']);
    assert.equal(apiCalls.at(-1),'01_economist/te_2026.12.05');
    assert.ok(await action('ebookDownload',P.olderEconomistEpub,'#sheet').isVisible());
    assert.equal(fileCalls.length,beforeOlder);
    console.log('PASS older issue loads on demand without downloading it');

    failOnce.set(P.olderEconomistEpub,504);
    await click('ebookDownload',P.olderEconomistEpub,'#sheet');
    await page.locator('#sheet .ebookFile .failed').waitFor();
    assert.match(await page.locator('#sheet .ebookFile').filter({has:page.locator(`[data-v="${P.olderEconomistEpub}"]`)}).innerText(),/下载超时，请检查网络后重试。/);
    assert.equal((await saved()).length,3);
    console.log('PASS gateway timeout is reported as a download timeout');

    failOnce.set(P.olderEconomistEpub,'network');
    await click('ebookDownload',P.olderEconomistEpub,'#sheet');
    await page.locator('#sheet .ebookFile .failed').waitFor();
    const networkHit=await page.locator('#sheet .ebookFile').filter({has:page.locator(`[data-v="${P.olderEconomistEpub}"]`)}).innerText();
    assert.match(networkHit,/下载失败，请检查网络后重试。/);
    assert.doesNotMatch(networkHit,/Failed to fetch/i);
    assert.equal((await saved()).length,3);
    console.log('PASS network fetch failure is reported in Chinese without browser error text');

    const beforeReload=apiCalls.length;
    await page.reload();await page.waitForSelector('.hero');
    await tab('discover');await page.locator('.mast [data-do="ebooks"]').click();await waitCatalog();
    assert.equal(apiCalls.length,beforeReload,'fresh catalogue cache survives reload');
    assert.equal(await page.locator('#sheet .ebookIssue').count(),5);
    assert.equal(await page.locator('#sheet [data-do="ebookRead"]').count(),3);
    assert.ok(await page.evaluate(()=>!!JSON.parse(localStorage.getItem('jd.ebooks')).pubs.economist.issues['te_2026.12.05']));
    assert.equal(Object.keys(await localSplitDocs()).length,4,'拆分索引在重载后仍然存在');
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('jd.splitDocs'))[Object.keys(JSON.parse(localStorage.getItem('jd.splitDocs')))[0]].full),true);
    console.log('PASS catalogue cache and downloaded states restore offline after reload');

    offlineCatalog=true;
    const beforeOffline=apiCalls.length;
    await click('ebookRefresh',undefined,'#sheet');
    await page.locator('#sheet .failed[role="alert"]').waitFor();
    assert.match(await page.locator('#sheet .failed[role="alert"]').innerText(),/当前显示上次保存的目录/);
    assert.equal(await page.locator('#sheet .ebookIssue').count(),5);
    assert.ok(apiCalls.length>beforeOffline);
    offlineCatalog=false;
    const beforeRefresh=apiCalls.length;
    await click('ebookRefresh',undefined,'#sheet');
    await page.getByText('外刊目录已更新').waitFor();
    await waitCatalog();
    assert.equal(apiCalls.length,beforeRefresh+8);
    assert.equal(await page.locator('#sheet .ebookIssue').count(),5);
    console.log('PASS refresh failure keeps cached catalogue, successful refresh updates it');

    const parseFailures=await page.evaluate(([emptyB64,noTextB64])=>{
      const decode=b64=>Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
      const capture=bytes=>{try{Ebooks.parseEpub(bytes);return 'ok'}catch(e){return e.message}};
      return {
        notZip:capture(new Uint8Array([1,2,3])),
        noContainer:capture(decode(emptyB64)),
        noText:capture(decode(noTextB64))
      };
    },[Buffer.from(emptyZip).toString('base64'),Buffer.from(noTextEpub).toString('base64')]);
    assert.match(parseFailures.notZip,/不是有效的 EPUB/);
    assert.match(parseFailures.noContainer,/缺少目录信息/);
    assert.match(parseFailures.noText,/没有提取到可读正文/);
    console.log('PASS malformed, empty and text-free EPUB files rejected');

    failOnce.set(P.economistPdf,404);
    await click('ebookDownload',P.economistPdf,'#sheet');
    await page.getByText('文件已不在仓库中，请刷新目录后重试。').waitFor();
    await page.waitForFunction(()=>document.querySelectorAll('#sheet .ebookIssue').length===4);
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('jd.ebooks')).pubs.economist.at),0);
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('jd.ebooks')).pubs.economist.issues['te_2026.12.12']),undefined);
    console.log('PASS missing file reports a removed file and clears the stale cached issue');

    assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
    console.log('PASS ebook regression: 4 publications, EPUB/PDF parse, retry, cache, offline state and narrow layout');
  }finally{await browser.close()}
}
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1});
module.exports={epub};
