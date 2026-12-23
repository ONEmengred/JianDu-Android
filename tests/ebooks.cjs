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
const epub=new Uint8Array(zipSync({
  'mimetype':[strToU8('application/epub+zip'),{level:0}],
  'META-INF/container.xml':strToU8(container),
  'OEBPS/content.opf':strToU8(opf),
  'OEBPS/nav.xhtml':strToU8(`<html xmlns="http://www.w3.org/1999/xhtml"><body><nav><h1>目录</h1><p>导航目录不应出现</p></nav></body></html>`),
  'OEBPS/Text/ch1.xhtml':strToU8(`<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>Chapter one</title></head><body><h2>Leaders</h2><p>A river runs through the city and the bank is green.</p><p>Second paragraph &amp; more text for the reader.</p><p>Economic editors examine prices, trade, public spending and jobs across many countries every single week.</p><script>window.evil=1</script></body></html>`),
  'OEBPS/Text/ch2.xhtml':strToU8(`<html xmlns="http://www.w3.org/1999/xhtml"><body><p>Final chapter paragraph stays available offline.</p><nav><p>Hidden navigation</p></nav><figure><p>Hidden caption</p></figure></body></html>`)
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
    const openFromDiscover=async()=>{
      if(!(await page.locator('#shelf').isVisible()))return;
      if(await page.locator('#library').isHidden())return;
      if(await page.locator('#nav [data-v="discover"]').count()===0)return;
    };
    const openSheet=async()=>{
      if(await page.locator('#reader').isVisible())await click('back');
      await tab('home');await click('addPublication');await click('ebooks','','#sheet');
      await page.waitForSelector('#sheet .ebookPub');
    };
    const waitCatalog=()=>page.waitForFunction(()=>document.querySelectorAll('#sheet .ebookPub').length===4&&document.querySelectorAll('#sheet .ebookActions button').length>0&&!document.querySelector('#sheet [role="status"]'));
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

    await click('ebookDownload',P.economistEpub,'#sheet');
    await page.getByText('已保存 · 阅读 EPUB').waitFor();
    assert.deepEqual(fileCalls,[P.economistEpub]);
    let docs=await saved();assert.equal(docs.length,1);
    const [economist]=docs;
    assert.equal(economist.kind,'下载');assert.equal(economist.source,'The Economist');assert.equal(economist.topic,'经济');
    assert.equal(economist.title,'The Economist · 2026.12.12');assert.equal(economist.full,true);
    assert.equal(economist.ebook.path,P.economistEpub);assert.equal(economist.ebook.format,'epub');
    assert.equal(economist.text,'Leaders\n\nA river runs through the city and the bank is green.\n\nSecond paragraph & more text for the reader.\n\nEconomic editors examine prices, trade, public spending and jobs across many countries every single week.\n\nFinal chapter paragraph stays available offline.');
    assert.doesNotMatch(economist.text,/window\.evil|Hidden navigation|Hidden caption|导航目录|Chapter one/);
    console.log('PASS EPUB download, spine order, XML entity decoding, script/nav/figure stripping and save');

    await click('ebookRead',economist.id,'#sheet');
    await page.waitForSelector('#reader:not([hidden])');
    assert.equal(await page.locator('#flow h1').textContent(),economist.title);
    const paragraphs=await page.locator('#flow p[data-p]').allTextContents();
    assert.equal(paragraphs.join('\n\n'),economist.text);
    assert.match(await page.locator('#flow .topic').textContent(),/The Economist/);
    await click('back');
    assert.ok(await page.locator('#reader').isHidden());
    console.log('PASS saved magazine opens offline in the reader with extracted paragraphs');

    await openSheet();await waitCatalog();
    assert.deepEqual(apiCalls.length,8,'cached catalog avoids another API call');
    await click('ebookDownload',P.newYorkerPdf,'#sheet');
    await page.waitForFunction(()=>document.querySelectorAll('#sheet [data-do="ebookRead"]').length===2);
    docs=await saved();assert.equal(docs.length,2);
    const newYorker=docs.find(d=>d.ebook?.path===P.newYorkerPdf);
    assert.equal(newYorker.source,'The New Yorker');assert.equal(newYorker.topic,'人文');assert.equal(newYorker.title,'new_yorker.2026.12.14');
    assert.equal(newYorker.ebook.format,'pdf');assert.match(newYorker.text,/A river runs through the city\.[\s\S]*The bank of the river is green\./);
    assert.deepEqual(fileCalls,[P.economistEpub,P.newYorkerPdf]);
    console.log('PASS PDF download uses local text extraction and saves to the shelf');

    failOnce.set(P.atlanticEpub,502);
    await click('ebookDownload',P.atlanticEpub,'#sheet');
    await page.locator('#sheet .ebookFile .failed').waitFor();
    assert.match(await page.locator('#sheet .ebookFile').filter({has:page.locator(`[data-v="${P.atlanticEpub}"]`)}).innerText(),/下载失败，请检查网络后重试。/);
    assert.equal((await saved()).length,2);
    await click('ebookDownload',P.atlanticEpub,'#sheet');
    await page.waitForFunction(()=>document.querySelectorAll('#sheet [data-do="ebookRead"]').length===3);
    assert.equal((await saved()).length,3);
    assert.equal(fileCalls.filter(p=>p===P.atlanticEpub).length,2);
    console.log('PASS failed download is reported inline and retried successfully');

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
    console.log('PASS catalogue cache and downloaded states restore offline after reload');

    offlineCatalog=true;
    const beforeOffline=apiCalls.length;
    await click('ebookRefresh',undefined,'#sheet');
    await page.locator('#sheet .failed[role="alert"]').waitFor();
    assert.match(await page.locator('#sheet .failed[role="alert"]').innerText(),/已保留上次的目录/);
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
