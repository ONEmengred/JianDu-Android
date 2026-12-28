'use strict';
// EPUB declaration compatibility regression:
// plain/PUBLIC DOCTYPEs (Calibre/HTML5 style) are accepted, while custom ENTITY
// declarations and DOCTYPE internal subsets stay rejected with actionable Chinese.
// Also confirms sanitization, size/entry caps and the Ebooks.parseEpub path are unchanged.
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {zipSync,strToU8}=require('fflate');
const {launch}=require('./imports.cjs');
const origin='https://appassets.androidplatform.net';
const web=path.resolve('web');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
const para=(tag,i)=>`<p>${tag} paragraph number ${i}. Editors follow the river through the old city, where prices, trade, public spending, housing and jobs change across many countries every single week of the year.</p>`;
const bodyOf=tag=>Array.from({length:6},(_,i)=>para(tag,i+1)).join('');
const container=`<?xml version="1.0"?><container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`;
const opf=`<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Compat Weekly · 2026.12.19</dc:title></metadata><manifest><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/><item id="css" href="Styles/main.css" media-type="text/css"/><item id="img" href="Images/pic.png" media-type="image/png"/><item id="b" href="Text/b.xhtml" media-type="application/xhtml+xml"/><item id="c" href="Text/c.xhtml" media-type="application/xhtml+xml"/></manifest><spine toc="ncx"><itemref idref="b"/><itemref idref="c"/></spine></package>`;
const ncx=`<?xml version="1.0" encoding="utf-8"?><ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><navMap><navPoint id="p1"><navLabel><text>Feature</text></navLabel><content src="Text/b.xhtml"/></navPoint><navPoint id="p2"><navLabel><text>Culture</text></navLabel><content src="Text/c.xhtml"/></navPoint></navMap></ncx>`;
const bSafe=`<?xml version="1.0" encoding="utf-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml"><head><title>Alpha Story</title><link rel="stylesheet" href="../Styles/main.css"/></head><body><h1>Alpha Story</h1>${bodyOf('Alpha')}<p><img src="../Images/pic.png" alt="Chart"/><img src="https://evil.example/tracker.png" alt="remote"/></p><p onclick="window.evil=2" style="margin-top:10px">Safe paragraph with event attribute.</p><script>window.evil=1</script></body></html>`;
const cSafe=`<?xml version="1.0" encoding="utf-8"?><!doctype html>
<html xmlns="http://www.w3.org/1999/xhtml"><body><h1>Beta Story</h1>${bodyOf('Beta')}</body></html>`;
const bSubsetEntity=`<!DOCTYPE html [ <!ENTITY x "y"> ]><html xmlns="http://www.w3.org/1999/xhtml"><body>${bodyOf('Subset')}</body></html>`;
const bSubsetElement=`<!DOCTYPE html [ <!ELEMENT html ANY> ]><html xmlns="http://www.w3.org/1999/xhtml"><body>${bodyOf('Subset')}</body></html>`;
const opfEntity=opf.replace('<manifest>','<!ENTITY x "y"><manifest>');
const makeEpub=over=>new Uint8Array(zipSync({
  'mimetype':[strToU8('application/epub+zip'),{level:0}],
  'META-INF/container.xml':strToU8(over&&over.container||container),
  'OEBPS/content.opf':strToU8(over&&over.opf||opf),
  'OEBPS/toc.ncx':strToU8(over&&over.ncx||ncx),
  'OEBPS/Styles/main.css':strToU8('.story{font-family:serif}@import url("https://evil.example/theme.css");'),
  'OEBPS/Images/pic.png':png,
  'OEBPS/Text/b.xhtml':strToU8(over&&over.b||bSafe),
  'OEBPS/Text/c.xhtml':strToU8(over&&over.c||cSafe)
}));
const doctypeEpub=makeEpub({
  container:container.replace('<?xml version="1.0"?>','<?xml version="1.0"?>\n<!DOCTYPE container PUBLIC "-//W3C//DTD XHTML 1.0//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-strict.dtd">'),
  opf:opf.replace('<?xml version="1.0" encoding="utf-8"?>','<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE package PUBLIC "-//W3C//DTD XHTML 1.1//EN" "http://www.w3.org/TR/xhtml11/DTD/xhtml11.dtd">'),
  ncx:ncx.replace('<?xml version="1.0" encoding="utf-8"?>','<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE ncx PUBLIC "-//NISO//DTD ncx 2005-1//EN" "http://www.daisy.org/z3986/2005/ncx-2005-1.dtd">')
});
const plainDoctypeEpub=makeEpub({b:bSafe.replace('<!DOCTYPE html>','<!DOCTYPE html SYSTEM "about:legacy-compat">')});
const entityEpub=makeEpub({opf:opfEntity});
const subsetEntityEpub=makeEpub({b:bSubsetEntity});
const subsetElementEpub=makeEpub({b:bSubsetElement});
const containerEntityEpub=makeEpub({container:container.replace('<rootfiles>','<!ENTITY x "y"><rootfiles>')});
const xhtmlEntityEpub=makeEpub({b:`<!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml"><body>${bodyOf('Entity')}<p>&xxe;</p></body></html>`.replace('<body>','<!ENTITY xxe SYSTEM "file:///etc/passwd"><body>')});
// Entry cap: 801 loose files for Splitter (MAX_ENTRIES 800), 601 matched docs for Ebooks (MAX_ENTRIES 600).
const splitManyFiles={};
for(let i=0;i<801;i++)splitManyFiles['loose/f'+i+'.txt']=strToU8('x');
const splitEntryEpub=new Uint8Array(zipSync(splitManyFiles));
const ebooksManyFiles={'META-INF/container.xml':strToU8(container),'OEBPS/content.opf':strToU8(opf)};
for(let i=0;i<600;i++)ebooksManyFiles['OEBPS/Text/p'+i+'.xhtml']=strToU8('<html><body><p>x</p></body></html>');
const ebooksEntryEpub=new Uint8Array(zipSync(ebooksManyFiles));
// Unzip size cap: one 65 MB text entry compresses tiny but exceeds Splitter's 64 MB MAX_UNZIP.
const bigText=new Uint8Array(65*1024*1024).fill(97);
const splitOversizeEpub=new Uint8Array(zipSync({
  'mimetype':[strToU8('application/epub+zip'),{level:0}],
  'META-INF/container.xml':strToU8(container),
  'OEBPS/content.opf':strToU8(opf),
  'OEBPS/Text/big.xhtml':bigText
},{level:6}));
const FRIENDLY=/排版声明无法安全解析/;
async function run(){
  const browser=await launch(),errors=[],external=[];
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},locale:'zh-CN'});
    page.setDefaultTimeout(15000);
    page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
    const harness='<!DOCTYPE html><html><head><meta charset="utf-8"><title>epub compat harness</title></head><body><script src="/vendor/zip.js"></script><script src="/ebooks.js"></script><script src="/splitter.js"></script></body></html>';
    await page.route('**/*',async route=>{
      const u=new URL(route.request().url());
      if(u.origin!==origin){external.push(u.href);return route.abort()}
      if(u.pathname==='/harness.html')return route.fulfill({contentType:'text/html; charset=utf-8',body:harness});
      const asset=path.resolve(web,'.'+u.pathname);
      if(!asset.startsWith(web+path.sep)||!fs.existsSync(asset))return route.fulfill({status:404});
      return route.fulfill({path:asset});
    });
    await page.goto(origin+'/harness.html');
    await page.waitForFunction(()=>typeof Splitter==='object'&&typeof Ebooks==='object'&&typeof fflate==='object');
    const payload={
      doctype:Buffer.from(doctypeEpub).toString('base64'),
      plain:Buffer.from(plainDoctypeEpub).toString('base64'),
      entity:Buffer.from(entityEpub).toString('base64'),
      subsetEntity:Buffer.from(subsetEntityEpub).toString('base64'),
      subsetElement:Buffer.from(subsetElementEpub).toString('base64'),
      containerEntity:Buffer.from(containerEntityEpub).toString('base64'),
      xhtmlEntity:Buffer.from(xhtmlEntityEpub).toString('base64'),
      splitEntry:Buffer.from(splitEntryEpub).toString('base64'),
      ebooksEntry:Buffer.from(ebooksEntryEpub).toString('base64'),
      splitOversize:Buffer.from(splitOversizeEpub).toString('base64')
    };
    const out=await page.evaluate(({payload})=>{
      const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
      const msg=fn=>{try{fn();return 'no-error'}catch(e){return e.message}};
      const doctype=bytes(payload.doctype),plain=bytes(payload.plain);
      const index=Splitter.indexEpub(doctype);
      const full=Splitter.splitEpub(doctype);
      const parsed=Ebooks.parseEpub(doctype);
      const plainFull=Splitter.splitEpub(plain);
      const first=full.articles[0];
      return {
        indexTitles:index.articles.map(a=>a.title),
        indexSections:index.articles.map(a=>a.section),
        fullTitles:full.articles.map(a=>a.title),
        firstText:first.text,firstHtml:first.html,firstCss:first.css,
        firstAssets:first.assets.map(a=>a.type),
        plainTitles:plainFull.articles.map(a=>a.title),
        parsedTitle:parsed.title,parsedText:parsed.text,
        errors:{
          entity:msg(()=>Splitter.indexEpub(bytes(payload.entity))),
          subsetEntity:msg(()=>Splitter.splitEpub(bytes(payload.subsetEntity))),
          subsetElement:msg(()=>Splitter.indexEpub(bytes(payload.subsetElement))),
          containerEntity:msg(()=>Splitter.indexEpub(bytes(payload.containerEntity))),
          xhtmlEntity:msg(()=>Splitter.splitEpub(bytes(payload.xhtmlEntity))),
          ebooksEntity:msg(()=>Ebooks.parseEpub(bytes(payload.entity))),
          ebooksSubsetEntity:msg(()=>Ebooks.parseEpub(bytes(payload.subsetEntity))),
          ebooksSubsetElement:msg(()=>Ebooks.parseEpub(bytes(payload.subsetElement))),
          ebooksContainerEntity:msg(()=>Ebooks.parseEpub(bytes(payload.containerEntity))),
          ebooksXhtmlEntity:msg(()=>Ebooks.parseEpub(bytes(payload.xhtmlEntity))),
          splitEntry:msg(()=>Splitter.indexEpub(bytes(payload.splitEntry))),
          ebooksEntry:msg(()=>Ebooks.parseEpub(bytes(payload.ebooksEntry))),
          splitOversize:msg(()=>Splitter.indexEpub(bytes(payload.splitOversize)))
        }
      };
    },{payload});
    // Plain/PUBLIC DOCTYPEs are accepted on both parsing paths.
    assert.deepEqual(out.indexTitles,['Feature','Culture']);
    assert.deepEqual(out.indexSections,['','']);
    assert.deepEqual(out.fullTitles,['Feature','Culture']);
    assert.deepEqual(out.plainTitles,['Feature','Culture']);
    assert.ok(out.firstText.includes('Alpha paragraph number 1'));
    assert.equal(out.parsedTitle,'Compat Weekly · 2026.12.19');
    assert.ok(out.parsedText.includes('Alpha paragraph number 1')&&out.parsedText.includes('Beta paragraph number 1'));
    console.log('PASS plain <!DOCTYPE html>, lowercase doctype and PUBLIC/SYSTEM DOCTYPE in container/OPF/NCX/xhtml are indexed, split and parsed');
    // Sanitization baseline is unchanged: no script, no event handler, no remote image, remote CSS import dropped.
    assert.doesNotMatch(out.firstHtml,/script|window\.evil|onclick|evil\.example/i);
    assert.match(out.firstHtml,/jd-asset:0/);
    assert.equal(out.firstText.includes('window.evil'),false);
    assert.deepEqual(out.firstAssets,['image/png']);
    assert.doesNotMatch(out.firstCss,/evil\.example|https?:/i);
    assert.doesNotMatch(out.parsedText,/window\.evil|evil\.example/i);
    console.log('PASS script/event/remote-resource sanitization is unchanged after the declaration fix');
    // Dangerous declarations stay rejected with the friendly actionable Chinese message.
    for(const [name,message] of Object.entries(out.errors)){
      if(name==='splitEntry'||name==='ebooksEntry'||name==='splitOversize')continue;
      assert.match(message,FRIENDLY,name+' must be rejected by the declaration guard: '+message);
      assert.match(message,/不是你的操作问题/,name);
      assert.match(message,/来源版本/,name);
      assert.match(message,/反馈刊名和期号/,name);
      assert.doesNotMatch(message,/电子书使用了不支持的内容声明|no-error/,name);
    }
    console.log('PASS ENTITY and DOCTYPE internal subsets are rejected in container/OPF/xhtml for both Splitter and Ebooks with friendly Chinese');
    // Size and entry caps are unchanged.
    assert.match(out.errors.splitEntry,/电子书内容过大，暂不支持拆分/);
    assert.match(out.errors.ebooksEntry,/电子书内容过大，暂不支持解析/);
    assert.match(out.errors.splitOversize,/电子书内容过大，暂不支持拆分/);
    console.log('PASS unzip entry caps (800/600) and 64 MB unzip size cap remain enforced');
    assert.deepEqual(external,[],'no remote resources are requested');
    assert.deepEqual(errors,[]);
    console.log('PASS EPUB declaration compatibility regression');
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
