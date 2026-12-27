'use strict';
// Backup & restore: full roundtrip, conflict confirmation, invalid input rejection,
// metadata-only fallback, rollback on storage failure, and the UI export/import flow.
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {launch}=require('./imports.cjs');
const origin='https://appassets.androidplatform.net',web=path.resolve('web');
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');

const stateA={
  local:{
    'jd.prefs':JSON.stringify({size:22,mode:'scroll',spacing:1.76,theme:'sepia'}),
    'jd.history':JSON.stringify({'doc-a':{offset:120,at:1700000000000}}),
    'jd.marks':JSON.stringify([{id:'doc-a',at:1,pct:10,line:'A river bank.',note:'note',uid:'mark-1'}]),
    'jd.words':JSON.stringify([{uid:'word-1',key:'river',sentence:'A river.',id:'doc-a',at:1}]),
    'jd.scores':JSON.stringify({'doc-a':{0:1}}),
    'jd.splitDocs':JSON.stringify({'issue-1:0':{id:'issue-1:0',kind:'下载',topic:'经济',source:'经济学人',url:'',title:'Alpha',zh:'',text:'',full:true,added:1700000001000,date:1,split:{issueId:'issue-1',index:0,chars:300,images:1,pub:'economist'}}}),
    'jd.ebooks':JSON.stringify({pubs:{economist:{dirs:['d1'],issues:{d1:{date:'2026.12.12',time:1,files:[{path:'a.epub',ext:'epub',size:1234}]}},at:1}}}),
    'jd.study':JSON.stringify({saved:1,byDay:{'2026-12-27':{words:3}}})
  },
  docs:[
    {id:'doc-a',title:'Imported Note',kind:'导入',text:'A river runs through the city. The bank is green.',added:1700000000000},
    {id:'issue-1',title:'The Economist 2026.12.12',kind:'下载',aliases:['ebook:01/x.epub'],text:'long ebook text that must be backed up',full:true,added:1700000001000,date:1,ebook:{pub:'economist',issue:'01_economist/x',path:'01/x.epub',format:'epub',size:1234}}
  ],
  issues:[{id:'issue-1',title:'The Economist 2026.12.12',pub:'economist',updated:1700000000000,count:2,articles:[{index:0,title:'Alpha',section:'',chars:300,images:1},{index:1,title:'Beta',section:'',chars:310,images:0}]}],
  articles:[
    {id:'issue-1:0',issueId:'issue-1',index:0,title:'Alpha',section:'',html:'<p>Alpha paragraph</p><img src="asset://0">',css:'.story{color:#222}',text:'Alpha paragraph',assets:[{type:'image/png',bytes:Array.from(PNG)}]},
    {id:'issue-1:1',issueId:'issue-1',index:1,title:'Beta',section:'',html:'<p>Beta</p>',css:'',text:'Beta',assets:[]}
  ]
};
const stateB={
  local:{'jd.prefs':JSON.stringify({size:30,mode:'page',spacing:1.48,theme:'night'})},
  docs:[{id:'doc-b',title:'B Note',kind:'导入',text:'Beta text',added:5}],
  issues:[],
  articles:[]
};
const sortById=arr=>arr.map(x=>JSON.parse(JSON.stringify(x))).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
const norm=s=>({
  local:Object.fromEntries(Object.entries(s.local).sort()),
  docs:sortById(s.docs),
  issues:sortById(s.issues),
  articles:sortById(s.articles.map(a=>({...a,assets:(a.assets||[]).map(x=>({type:x.type,bytes:Array.from(x.bytes)}))})))
});

async function run(){
  const browser=await launch(),errors=[],external=[];
  try{
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'zh-CN',acceptDownloads:true});
    const page=await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
    await page.route('**/*',async route=>{
      const u=new URL(route.request().url());
      if(u.origin!==origin){external.push(u.href);return route.abort()}
      const asset=path.resolve(web,'.'+u.pathname);
      if(!asset.startsWith(web+path.sep)||!fs.existsSync(asset))return route.fulfill({status:404});
      return route.fulfill({path:asset});
    });

    const applyState=state=>page.evaluate(async state=>{
      localStorage.clear();
      for(const [k,v] of Object.entries(state.local))localStorage.setItem(k,v);
      const openDb=(name,setup)=>new Promise((res,rej)=>{
        const r=indexedDB.open(name,1);
        r.onupgradeneeded=()=>setup(r.result);
        r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);
      });
      const done=tx=>new Promise((res,rej)=>{tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error||new Error('tx error'));tx.onabort=()=>rej(tx.error||new Error('tx aborted'));});
      const docsDb=await openDb('jiandu-library',db=>{if(!db.objectStoreNames.contains('docs'))db.createObjectStore('docs',{keyPath:'id'})});
      try{const tx=docsDb.transaction('docs','readwrite');const st=tx.objectStore('docs');st.clear();for(const d of state.docs)st.put(d);await done(tx);}finally{docsDb.close()}
      const splitDb=await openDb('jiandu-split',db=>{
        if(!db.objectStoreNames.contains('issues'))db.createObjectStore('issues',{keyPath:'id'});
        if(!db.objectStoreNames.contains('articles')){const st=db.createObjectStore('articles',{keyPath:'id'});st.createIndex('issueId','issueId',{unique:false});}
      });
      try{const tx=splitDb.transaction(['issues','articles'],'readwrite');const a=tx.objectStore('issues'),b=tx.objectStore('articles');a.clear();b.clear();for(const i of state.issues)a.put(i);for(const r of state.articles)b.put(r);await done(tx);}finally{splitDb.close()}
    },state);

    const readState=()=>page.evaluate(async()=>{
      const open=name=>new Promise((res,rej)=>{const r=indexedDB.open(name,1);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
      const all=(db,store)=>new Promise((res,rej)=>{const q=db.transaction(store,'readonly').objectStore(store).getAll();q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)});
      const local={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith('jd.'))local[k]=localStorage.getItem(k)}
      const docsDb=await open('jiandu-library');let docs=[];
      try{if(docsDb.objectStoreNames.contains('docs'))docs=await all(docsDb,'docs')}finally{docsDb.close()}
      const splitDb=await open('jiandu-split');let issues=[],articles=[];
      try{if(splitDb.objectStoreNames.contains('issues'))issues=await all(splitDb,'issues');if(splitDb.objectStoreNames.contains('articles'))articles=await all(splitDb,'articles')}finally{splitDb.close()}
      return {local,docs,issues,articles:articles.map(a=>('assets' in a?{...a,assets:(a.assets||[]).map(x=>({type:x.type,bytes:Array.from(x.bytes)}))}:a))};
    });

    await page.goto(origin+'/index.html');
    await page.waitForSelector('.hero');
    assert.equal(await page.evaluate(()=>typeof JDBackup),'object');

    // 1. Full export content.
    await applyState(stateA);
    const exp=await page.evaluate(()=>JDBackup.exportData());
    assert.equal(exp.metaOnly,false);
    assert.equal(exp.contentIncluded,true);
    const payload=JSON.parse(exp.json);
    assert.equal(payload.format,'jiandu-backup');
    assert.equal(payload.formatVersion,1);
    assert.equal(payload.app,'jiandu');
    assert.deepEqual(Object.keys(payload.local).sort(),Object.keys(stateA.local).sort());
    for(const k of Object.keys(stateA.local))assert.equal(payload.local[k],stateA.local[k],'raw localStorage value kept: '+k);
    assert.equal(payload.docs.length,2);
    assert.equal(payload.docs.find(d=>d.id==='doc-a').text,stateA.docs[0].text);
    assert.equal(payload.docs.find(d=>d.id==='issue-1').ebook.path,'01/x.epub');
    assert.equal(payload.split.issues.length,1);
    const exportedAlpha=payload.split.articles.find(a=>a.id==='issue-1:0');
    assert.equal(exportedAlpha.html,'<p>Alpha paragraph</p><img src="asset://0">');
    assert.equal(exportedAlpha.css,'.story{color:#222}');
    assert.equal(exportedAlpha.text,'Alpha paragraph');
    assert.equal(exportedAlpha.assets[0].type,'image/png');
    assert.equal(exportedAlpha.assets[0].bytes,PNG.toString('base64'));
    assert.equal(payload.split.articles.find(a=>a.id==='issue-1:1').assets.length,0);
    assert.equal(exp.bytes,Buffer.byteLength(exp.json,'utf8'));
    console.log('PASS backup exports jd.* settings, docs with full text, split metadata and article content with base64 assets');

    // 2. Clear → import roundtrip.
    await applyState({local:{},docs:[],issues:[],articles:[]});
    assert.equal(await page.evaluate(()=>JDBackup.hasData()),false);
    const res=await page.evaluate(json=>JDBackup.importJSON(json,{force:false}),exp.json);
    assert.equal(res.ok,true);
    assert.equal(res.metaOnly,false);
    assert.deepEqual(norm(await readState()),norm(stateA));
    const revived=await page.evaluate(async()=>{
      const db=await new Promise((res,rej)=>{const r=indexedDB.open('jiandu-split',1);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
      try{return await new Promise((res,rej)=>{const q=db.transaction('articles','readonly').objectStore('articles').getAll();q.onsuccess=()=>res(q.result.find(a=>a.id==='issue-1:0').assets[0].bytes instanceof Uint8Array);q.onerror=()=>rej(q.error)})}finally{db.close()}
    });
    assert.equal(revived,true,'assets are restored as Uint8Array');
    assert.equal(await page.evaluate(()=>JDBackup.hasData()),true);
    console.log('PASS export → clear → import roundtrip restores settings, docs, split metadata, article content and Uint8Array assets');

    // 3. Conflict confirmation & overwrite.
    await applyState(stateB);
    const expB=await page.evaluate(()=>JDBackup.exportData());
    const payloadB=JSON.parse(expB.json);
    await applyState(stateA);
    const conflict=await page.evaluate(async json=>{try{await JDBackup.importJSON(json,{force:false});return null}catch(e){return {code:e.code,message:e.message}}},expB.json);
    assert.ok(conflict&&conflict.code==='BACKUP_CONFLICT',JSON.stringify(conflict));
    assert.match(conflict.message,/已有学习数据/);
    assert.deepEqual(norm(await readState()),norm(stateA),'refused import leaves data untouched');
    const forced=await page.evaluate(json=>JDBackup.importJSON(json,{force:true}),expB.json);
    assert.equal(forced.ok,true);
    assert.deepEqual(norm(await readState()),norm(stateB));
    assert.deepEqual(Object.keys((await readState()).local),['jd.prefs'],'overwrite replaces the whole jd.* set');
    console.log('PASS import refuses to overwrite without confirmation and a forced import replaces local data exactly');

    // 4. Invalid/tampered backups are rejected before writing anything.
    await applyState(stateA);
    const before=norm(await readState());
    const noText=payload.docs.map((d,i)=>{if(i!==0)return d;const {text,...rest}=d;return rest});
    const bad=[
      ['not json','{oops',/不是有效的 JSON/],
      ['wrong app',JSON.stringify({...payload,app:'other'}),/不是笺读/],
      ['wrong format',JSON.stringify({...payload,format:'other'}),/不是笺读/],
      ['unsupported version',JSON.stringify({...payload,formatVersion:2}),/不支持的备份格式版本/],
      ['bad local key',JSON.stringify({...payload,local:{...payload.local,'evil.key':'x'}}),/无效的本地数据键/],
      ['non-string local value',JSON.stringify({...payload,local:{...payload.local,'jd.prefs':{size:1}}}),/格式无效/],
      ['duplicate docs',JSON.stringify({...payload,docs:[...payload.docs,payload.docs[0]]}),/重复的文档/],
      ['missing doc text',JSON.stringify({...payload,docs:noText}),/缺少正文/],
      ['missing issue ref',JSON.stringify({...payload,split:{...payload.split,issues:[],articles:payload.split.articles}}),/不存在的合订本/],
      ['bad asset base64',JSON.stringify({...payload,split:{...payload.split,articles:payload.split.articles.map(a=>a.id==='issue-1:0'?{...a,assets:[{type:'image/png',bytes:'@@@'}]}:a)}}),/Base64/],
      ['non-boolean content flag',JSON.stringify({...payload,contentIncluded:'yes'}),/contentIncluded/]
    ];
    for(const [name,text,re] of bad){
      const r=await page.evaluate(async text=>{try{await JDBackup.importJSON(text,{force:true});return null}catch(e){return {code:e.code,message:e.message}}},text);
      assert.ok(r&&r.code==='BACKUP_INVALID',name+' '+JSON.stringify(r));
      assert.match(r.message,re,name);
      assert.deepEqual(norm(await readState()),before,name+' leaves data untouched');
    }
    console.log('PASS invalid or tampered backups are rejected before any write ('+bad.length+' cases)');

    // 5. Metadata-only fallback.
    await applyState(stateA);
    const small=await page.evaluate(()=>JDBackup.exportData({maxBytes:200}));
    assert.equal(small.metaOnly,true);
    assert.equal(small.contentIncluded,false);
    const meta=JSON.parse(small.json);
    assert.equal(meta.contentIncluded,false);
    assert.ok(meta.docs.every(d=>!('text' in d)));
    assert.deepEqual(Object.keys(meta.split.articles[0]).sort(),['id','index','issueId','section','title']);
    assert.ok(!small.json.includes('long ebook text'));
    assert.ok(!small.json.includes('Alpha paragraph'));
    assert.ok(!small.json.includes(PNG.toString('base64')));
    const metaRes=await page.evaluate(json=>JDBackup.importJSON(json,{force:true}),small.json);
    assert.equal(metaRes.metaOnly,true);
    assert.deepEqual(norm(await readState()),norm(stateA),'metadata-only import keeps existing same-id content');
    await applyState({local:{},docs:[],issues:[],articles:[]});
    await page.evaluate(json=>JDBackup.importJSON(json,{force:true}),small.json);
    const afterMeta=await readState();
    assert.equal(afterMeta.docs.length,2);
    assert.ok(afterMeta.docs.every(d=>!('text' in d)),'no text in metadata-only docs');
    assert.equal(afterMeta.articles.length,2);
    assert.ok(afterMeta.articles.every(a=>!('html' in a)&&!('text' in a)&&!('assets' in a)),'no content fields in metadata-only articles');
    assert.deepEqual(afterMeta.articles.map(a=>a.id).sort(),['issue-1:0','issue-1:1']);
    assert.equal(afterMeta.local['jd.prefs'],stateA.local['jd.prefs']);
    console.log('PASS oversized backup falls back to metadata-only (marked in JSON), keeps same-id content and restores metadata rows');

    // 6. Rollback when the split DB write fails after docs/local were already written.
    // Start from B (empty split stores) and import A, which has split articles.
    await applyState(stateB);
    const beforeFailure=norm(await readState());
    await page.evaluate(()=>{
      window.__origPut=IDBObjectStore.prototype.put;let failed=false;
      IDBObjectStore.prototype.put=function(...args){
        if(!failed&&this.transaction.db.name==='jiandu-split'&&this.name==='articles'){failed=true;throw new DOMException('simulated write failure','QuotaExceededError')}
        return window.__origPut.apply(this,args);
      };
    });
    const dbFail=await page.evaluate(async json=>{try{await JDBackup.importJSON(json,{force:true});return null}catch(e){return {code:e.code,message:e.message}}},exp.json);
    await page.evaluate(()=>{IDBObjectStore.prototype.put=window.__origPut;delete window.__origPut});
    assert.ok(dbFail&&dbFail.code==='BACKUP_FAILED',JSON.stringify(dbFail));
    assert.match(dbFail.message,/导入失败，已恢复原有数据/);
    assert.deepEqual(norm(await readState()),beforeFailure,'docs, split stores and localStorage restored after split write failure');
    console.log('PASS failed split write rolls back localStorage, docs and split data to the pre-import snapshot');

    // 7. Rollback when localStorage rejects a write after earlier jd.* entries changed.
    await applyState(stateA);
    const beforeLocalFailure=norm(await readState());
    await page.evaluate(()=>{
      window.__origSetItem=Storage.prototype.setItem;let failed=false;
      Storage.prototype.setItem=function(k,v){
        if(!failed&&k==='jd.prefs'){failed=true;throw new DOMException('simulated quota','QuotaExceededError')}
        return window.__origSetItem.call(this,k,v);
      };
    });
    const localFail=await page.evaluate(async json=>{try{await JDBackup.importJSON(json,{force:true});return null}catch(e){return {code:e.code,message:e.message}}},expB.json);
    await page.evaluate(()=>{Storage.prototype.setItem=window.__origSetItem;delete window.__origSetItem});
    assert.ok(localFail&&localFail.code==='BACKUP_FAILED',JSON.stringify(localFail));
    assert.match(localFail.message,/导入失败，已恢复原有数据/);
    assert.deepEqual(norm(await readState()),beforeLocalFailure,'localStorage restored and IDB untouched after local write failure');
    console.log('PASS failed localStorage write rolls back settings without touching documents');

    // 8. UI flow: sheet, download, metadata note, import confirmation, reload, invalid file.
    await applyState(stateA);
    await page.reload();
    await page.waitForSelector('.hero');
    const uiStart=norm(await readState());
    await page.locator('[data-do="about"]').click();
    await page.waitForSelector('#sheet [data-do="backup"]');
    await page.locator('#sheet [data-do="backup"]').click();
    await page.waitForSelector('#sheet [data-do="backupExport"]');
    const sheetText=await page.locator('#sheet').innerText();
    assert.match(sheetText,/数据备份与迁移/);
    assert.match(sheetText,/8 MB/);
    assert.match(sheetText,/不会联网/);
    const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#sheet [data-do="backupExport"]').click()]);
    assert.match(download.suggestedFilename(),/^jiandu-backup-\d{8}-\d{4}\.json$/);
    const fileJson=fs.readFileSync(await download.path(),'utf8');
    const filePayload=JSON.parse(fileJson);
    assert.equal(filePayload.contentIncluded,true);
    assert.equal(filePayload.docs.find(d=>d.id==='issue-1').text,stateA.docs[1].text);
    assert.equal(filePayload.split.articles.find(a=>a.id==='issue-1:0').assets[0].bytes,PNG.toString('base64'));
    await page.waitForFunction(()=>/备份文件已导出/.test(document.querySelector('#notice')?.textContent||''));
    assert.match(await page.locator('#sheet').innerText(),/已导出含正文与图片的完整备份/);
    console.log('PASS UI backup sheet downloads a full JSON backup with settings, docs and split content');

    await page.evaluate(meta=>{window.__realExport=JDBackup.exportData;JDBackup.exportData=async()=>meta},small);
    const [metaDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#sheet [data-do="backupExport"]').click()]);
    await page.waitForFunction(()=>/仅导出元数据（不含正文与图片）/.test(document.querySelector('#notice')?.textContent||''));
    assert.match(await page.locator('#sheet').innerText(),/本次备份仅含元数据/);
    await page.evaluate(()=>{JDBackup.exportData=window.__realExport;delete window.__realExport});
    console.log('PASS UI explicitly states when a backup contains metadata only');

    const chooserFor=async(js)=>{
      const chooserPromise=page.waitForEvent('filechooser');
      await page.locator('#sheet [data-do="backupImport"]').click();
      const chooser=await chooserPromise;
      await chooser.setFiles({name:'backup-b.json',mimeType:'application/json',buffer:Buffer.from(js,'utf8')});
    };
    await chooserFor(expB.json);
    await page.waitForSelector('#sheet [data-do="backupConfirm"]');
    const confirmText=await page.locator('#sheet').innerText();
    assert.match(confirmText,/覆盖本机数据/);
    assert.match(confirmText,/无法撤销/);
    await page.locator('#sheet [data-do="backupCancel"]').click();
    await page.waitForSelector('#sheet [data-do="backupExport"]');
    assert.deepEqual(norm(await readState()),uiStart,'cancel keeps existing data');

    await chooserFor(expB.json);
    await page.waitForSelector('#sheet [data-do="backupConfirm"]');
    const loaded=page.waitForEvent('load',{timeout:10000});
    await page.locator('#sheet [data-do="backupConfirm"]').click();
    await loaded;
    await page.waitForSelector('.hero');
    assert.deepEqual(norm(await readState()),norm(stateB));
    assert.match(await page.locator('#shelf').innerText(),/B Note/);
    assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--size').trim()),'30px');
    console.log('PASS UI import confirms before overwrite, cancel keeps data, confirm reloads with imported settings and shelf');

    await page.locator('[data-do="about"]').click();
    await page.waitForSelector('#sheet [data-do="backup"]');
    await page.locator('#sheet [data-do="backup"]').click();
    await page.waitForSelector('#sheet [data-do="backupImport"]');
    const chooserPromise=page.waitForEvent('filechooser');
    await page.locator('#sheet [data-do="backupImport"]').click();
    const badChooser=await chooserPromise;
    await badChooser.setFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('not json','utf8')});
    await page.waitForFunction(()=>/导入未完成/.test(document.querySelector('#sheet')?.textContent||''));
    assert.match(await page.locator('#sheet').innerText(),/不是有效的 JSON/);
    assert.deepEqual(norm(await readState()),norm(stateB));
    console.log('PASS UI import rejects an invalid backup with a clear message and leaves data unchanged');

    assert.deepEqual(errors,[]);
    assert.deepEqual(external,[],'backup export/import never touches the network');
    console.log('PASS backup flow: roundtrip, conflict confirmation, validation, metadata fallback, rollback and UI');
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
