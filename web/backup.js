/* Local backup & restore for Jiandu study data.
 * Exports jd.* localStorage entries, jiandu-library/docs and jiandu-split issues/articles.
 * Everything stays on device: no network access, no dependency on app.js internals. */
(function(){
  'use strict';
  const FORMAT='jiandu-backup',FORMAT_VERSION=1,DEFAULT_MAX_BYTES=8*1024*1024;
  const LS_PREFIX='jd.';
  const DOCS_DB='jiandu-library',SPLIT_DB='jiandu-split';
  const DOCS_SCHEMA=[['docs',{keyPath:'id'}]];
  const SPLIT_SCHEMA=[['issues',{keyPath:'id'}],['articles',{keyPath:'id',indexes:[['issueId','issueId']]}]];
  const DOC_CONTENT_FIELDS=['text'];
  const SPLIT_CONTENT_FIELDS=['html','css','text','assets'];
  const encoder=new TextEncoder();

  function fail(message,code){const e=new Error(message);if(code)e.code=code;return e}
  function isPlainObject(v){return !!v&&typeof v==='object'&&!Array.isArray(v)}
  function utf8Size(text){return encoder.encode(text).length}

  function openDb(name,schema){
    return new Promise((resolve,reject)=>{
      let req;
      try{req=indexedDB.open(name,1)}catch(e){reject(e);return}
      req.onupgradeneeded=()=>{
        const db=req.result;
        for(const [store,opts] of schema){
          if(db.objectStoreNames.contains(store))continue;
          const os=db.createObjectStore(store,{keyPath:opts.keyPath});
          for(const [index,keyPath] of (opts.indexes||[])){
            if(!os.indexNames.contains(index))os.createIndex(index,keyPath,{unique:false});
          }
        }
      };
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error||fail('无法打开本机数据库。'));
      req.onblocked=()=>reject(fail('本机数据库正被占用，请稍后重试。'));
    });
  }
  function request(req){
    return new Promise((resolve,reject)=>{
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error||fail('读取本机数据失败。'));
    });
  }
  const getAll=(db,store)=>request(db.transaction(store,'readonly').objectStore(store).getAll());
  const count=(db,store)=>request(db.transaction(store,'readonly').objectStore(store).count());

  // One transaction per call; a synchronous put() failure or an async request failure both reject.
  function writeStores(db,stores){
    return new Promise((resolve,reject)=>{
      let tx;
      try{tx=db.transaction(stores.map(s=>s[0]),'readwrite')}catch(e){reject(e);return}
      let settled=false;
      const settle=err=>{if(settled)return;settled=true;if(err)reject(err);else resolve()};
      tx.oncomplete=()=>settle();
      tx.onabort=()=>settle(tx.error||fail('本机数据库写入被中止。'));
      tx.onerror=()=>{};
      try{
        for(const [name,rows] of stores){
          const store=tx.objectStore(name);
          store.clear();
          for(const row of rows)store.put(row);
        }
      }catch(e){
        try{tx.abort()}catch(_){}
        settle(e);
      }
    });
  }

  function readLocal(){
    const local={};
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(key&&key.startsWith(LS_PREFIX))local[key]=localStorage.getItem(key);
    }
    return local;
  }
  function writeLocal(local){
    const current=[];
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(key&&key.startsWith(LS_PREFIX))current.push(key);
    }
    for(const key of current)if(!Object.prototype.hasOwnProperty.call(local,key))localStorage.removeItem(key);
    for(const key of Object.keys(local))localStorage.setItem(key,local[key]);
  }

  async function openDocs(){return openDb(DOCS_DB,DOCS_SCHEMA)}
  async function openSplit(){return openDb(SPLIT_DB,SPLIT_SCHEMA)}

  // Copies everything into structured-clone-safe plain values so later writes cannot change the snapshot.
  async function snapshot(){
    const local=readLocal();
    const docsDb=await openDocs();
    let docs;
    try{docs=await getAll(docsDb,'docs')}finally{docsDb.close()}
    const splitDb=await openSplit();
    let issues,articles;
    try{issues=await getAll(splitDb,'issues');articles=await getAll(splitDb,'articles')}finally{splitDb.close()}
    return {local,docs,issues,articles};
  }

  async function restoreSnapshot(snap){
    const errors=[];
    try{writeLocal(snap.local)}catch(e){errors.push('本地设置：'+(e.message||e))}
    try{
      const db=await openDocs();
      try{await writeStores(db,[['docs',snap.docs]])}finally{db.close()}
    }catch(e){errors.push('文档库：'+(e.message||e))}
    try{
      const db=await openSplit();
      try{await writeStores(db,[['issues',snap.issues],['articles',snap.articles]])}finally{db.close()}
    }catch(e){errors.push('单篇库：'+(e.message||e))}
    return errors;
  }

  function toBytes(value){
    if(value instanceof Uint8Array)return value;
    if(value instanceof ArrayBuffer)return new Uint8Array(value);
    if(Array.isArray(value))return Uint8Array.from(value);
    if(ArrayBuffer.isView(value))return new Uint8Array(value.buffer,value.byteOffset,value.byteLength);
    throw fail('资产数据无法识别。','BACKUP_INVALID');
  }
  function bytesToB64(bytes){
    let binary='';
    const chunk=0x8000;
    for(let i=0;i<bytes.length;i+=chunk)binary+=String.fromCharCode.apply(null,bytes.subarray(i,i+chunk));
    return btoa(binary);
  }
  function b64ToBytes(b64){
    if(typeof b64!=='string'||b64.length%4!==0||!/^[A-Za-z0-9+/]*={0,2}$/.test(b64))throw fail('备份中的图片资产不是有效的 Base64 数据。','BACKUP_INVALID');
    let binary;
    try{binary=atob(b64)}catch(_){throw fail('备份中的图片资产无法解码。','BACKUP_INVALID')}
    const out=new Uint8Array(binary.length);
    for(let i=0;i<binary.length;i++)out[i]=binary.charCodeAt(i);
    return out;
  }

  function payloadFor(snap,contentIncluded){
    const docs=snap.docs.map(d=>{
      const copy=JSON.parse(JSON.stringify(d));
      if(!contentIncluded)for(const f of DOC_CONTENT_FIELDS)delete copy[f];
      return copy;
    });
    const articles=snap.articles.map(a=>{
      if(!contentIncluded)return {id:a.id,issueId:a.issueId,index:a.index,title:typeof a.title==='string'?a.title:'',section:typeof a.section==='string'?a.section:''};
      return {
        id:a.id,issueId:a.issueId,index:a.index,
        title:typeof a.title==='string'?a.title:'',section:typeof a.section==='string'?a.section:'',
        html:typeof a.html==='string'?a.html:'',css:typeof a.css==='string'?a.css:'',text:typeof a.text==='string'?a.text:'',
        assets:(Array.isArray(a.assets)?a.assets:[]).map(asset=>({type:typeof asset?.type==='string'?asset.type:'',bytes:bytesToB64(toBytes(asset?.bytes))}))
      };
    });
    return {
      format:FORMAT,app:'jiandu',formatVersion:FORMAT_VERSION,
      exportedAt:new Date().toISOString(),contentIncluded,
      local:snap.local,
      docs,
      split:{issues:JSON.parse(JSON.stringify(snap.issues)),articles}
    };
  }
  const countsOf=snap=>({local:Object.keys(snap.local).length,docs:snap.docs.length,issues:snap.issues.length,articles:snap.articles.length});

  async function exportData(options){
    const maxBytes=options&&Number.isFinite(options.maxBytes)&&options.maxBytes>0?options.maxBytes:DEFAULT_MAX_BYTES;
    const snap=await snapshot();
    let contentIncluded=true;
    let payload=payloadFor(snap,true);
    let json=JSON.stringify(payload);
    let bytes=utf8Size(json);
    if(bytes>maxBytes){
      contentIncluded=false;
      payload=payloadFor(snap,false);
      json=JSON.stringify(payload);
      bytes=utf8Size(json);
    }
    return {json,metaOnly:!contentIncluded,contentIncluded,bytes,counts:countsOf(snap),exportedAt:payload.exportedAt};
  }

  async function hasData(){
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(key&&key.startsWith(LS_PREFIX))return true;
    }
    try{
      const docsDb=await openDocs();
      let n;
      try{n=await count(docsDb,'docs')}finally{docsDb.close()}
      if(n>0)return true;
      const splitDb=await openSplit();
      let a,b;
      try{a=await count(splitDb,'issues');b=await count(splitDb,'articles')}finally{splitDb.close()}
      return a>0||b>0;
    }catch(_){return true}
  }

  function validateBackup(data){
    if(!isPlainObject(data))throw fail('备份文件内容不是有效的备份对象。','BACKUP_INVALID');
    if(data.format!==FORMAT||data.app!=='jiandu')throw fail('这不是笺读的数据备份文件。','BACKUP_INVALID');
    if(data.formatVersion!==FORMAT_VERSION)throw fail(`不支持的备份格式版本（${data.formatVersion}），当前仅支持版本 ${FORMAT_VERSION}。`,'BACKUP_INVALID');
    if(typeof data.contentIncluded!=='boolean')throw fail('备份文件缺少内容标记（contentIncluded）。','BACKUP_INVALID');
    const contentIncluded=data.contentIncluded;

    const local=data.local;
    if(!isPlainObject(local))throw fail('备份文件缺少本地设置数据。','BACKUP_INVALID');
    for(const [key,value] of Object.entries(local)){
      if(!key.startsWith(LS_PREFIX))throw fail(`备份文件包含无效的本地数据键：${key}`,'BACKUP_INVALID');
      if(typeof value!=='string')throw fail(`备份文件中的本地数据 ${key} 格式无效。`,'BACKUP_INVALID');
    }

    if(!Array.isArray(data.docs))throw fail('备份文件缺少书架文档列表。','BACKUP_INVALID');
    const docIds=new Set();
    const docs=[];
    for(const raw of data.docs){
      if(!isPlainObject(raw)||typeof raw.id!=='string'||!raw.id)throw fail('备份文件中存在无效的文档记录。','BACKUP_INVALID');
      if(docIds.has(raw.id))throw fail(`备份文件中存在重复的文档（${raw.id}）。`,'BACKUP_INVALID');
      docIds.add(raw.id);
      const doc=JSON.parse(JSON.stringify(raw));
      if(contentIncluded&&typeof doc.text!=='string')throw fail(`备份中的文档缺少正文（${doc.id}）。`,'BACKUP_INVALID');
      if(!contentIncluded)for(const f of DOC_CONTENT_FIELDS)delete doc[f];
      docs.push(doc);
    }

    const split=data.split;
    if(!isPlainObject(split)||!Array.isArray(split.issues)||!Array.isArray(split.articles))throw fail('备份文件缺少单篇拆分数据。','BACKUP_INVALID');
    const issueIds=new Set();
    const issues=[];
    for(const raw of split.issues){
      if(!isPlainObject(raw)||typeof raw.id!=='string'||!raw.id)throw fail('备份文件中存在无效的合订本记录。','BACKUP_INVALID');
      if(issueIds.has(raw.id))throw fail(`备份文件中存在重复的合订本（${raw.id}）。`,'BACKUP_INVALID');
      issueIds.add(raw.id);
      issues.push(JSON.parse(JSON.stringify(raw)));
    }
    const articleIds=new Set();
    const articles=[];
    for(const raw of split.articles){
      if(!isPlainObject(raw)||typeof raw.id!=='string'||!raw.id)throw fail('备份文件中存在无效的单篇记录。','BACKUP_INVALID');
      if(articleIds.has(raw.id))throw fail(`备份文件中存在重复的单篇（${raw.id}）。`,'BACKUP_INVALID');
      if(typeof raw.issueId!=='string'||!raw.issueId)throw fail(`单篇记录缺少所属合订本（${raw.id}）。`,'BACKUP_INVALID');
      if(!issueIds.has(raw.issueId))throw fail(`备份中的单篇记录引用了不存在的合订本（${raw.issueId}）。`,'BACKUP_INVALID');
      if(!Number.isInteger(raw.index)||raw.index<0)throw fail(`单篇记录的序号无效（${raw.id}）。`,'BACKUP_INVALID');
      articleIds.add(raw.id);
      const title=typeof raw.title==='string'?raw.title:'',section=typeof raw.section==='string'?raw.section:'';
      if(!contentIncluded){
        articles.push({id:raw.id,issueId:raw.issueId,index:raw.index,title,section});
        continue;
      }
      for(const f of ['html','css','text']){
        if(raw[f]!=null&&typeof raw[f]!=='string')throw fail(`单篇记录的内容字段 ${f} 格式无效（${raw.id}）。`,'BACKUP_INVALID');
      }
      if(raw.assets!=null&&!Array.isArray(raw.assets))throw fail(`单篇记录的图片列表格式无效（${raw.id}）。`,'BACKUP_INVALID');
      const assets=(raw.assets||[]).map(asset=>{
        if(!isPlainObject(asset)||typeof asset.bytes!=='string')throw fail(`单篇记录的图片资产格式无效（${raw.id}）。`,'BACKUP_INVALID');
        return {type:typeof asset.type==='string'?asset.type:'',bytes:b64ToBytes(asset.bytes)};
      });
      articles.push({id:raw.id,issueId:raw.issueId,index:raw.index,title,section,html:raw.html||'',css:raw.css||'',text:raw.text||'',assets});
    }
    return {contentIncluded,local,docs,issues,articles};
  }

  async function importJSON(text,options){
    if(typeof text!=='string')throw fail('备份文件内容无法读取。','BACKUP_INVALID');
    let data;
    try{data=JSON.parse(text.replace(/^\uFEFF/,''))}catch(_){throw fail('备份文件不是有效的 JSON，无法导入。','BACKUP_INVALID')}
    const parsed=validateBackup(data);
    if(await hasData()&&!(options&&options.force===true))throw fail('本机已有学习数据。导入备份会覆盖当前数据，请确认后再导入。','BACKUP_CONFLICT');

    const snap=await snapshot();
    let docs,rows;
    if(parsed.contentIncluded){
      docs=parsed.docs;rows=parsed.articles;
    }else{
      // Metadata-only backup never erases text/images already stored on this device for the same id.
      const oldDocs=new Map(snap.docs.map(d=>[d.id,d]));
      docs=parsed.docs.map(d=>{
        const old=oldDocs.get(d.id),out={...d};
        if(old&&typeof old.text==='string')out.text=old.text;
        return out;
      });
      const oldRows=new Map(snap.articles.map(a=>[a.id,a]));
      rows=parsed.articles.map(a=>{
        const old=oldRows.get(a.id);if(!old)return a;
        const out={...a};
        for(const f of SPLIT_CONTENT_FIELDS)if(f in old)out[f]=old[f];
        return out;
      });
    }

    try{
      writeLocal(parsed.local);
      const docsDb=await openDocs();
      try{await writeStores(docsDb,[['docs',docs]])}finally{docsDb.close()}
      const splitDb=await openSplit();
      try{await writeStores(splitDb,[['issues',parsed.issues],['articles',rows]])}finally{splitDb.close()}
    }catch(err){
      const rollbackErrors=await restoreSnapshot(snap);
      const reason=err&&err.message?`原因：${err.message}`:'';
      const tail=rollbackErrors.length?`；回滚未完全成功：${rollbackErrors.join('；')}`:'';
      const e=fail(`导入失败，已恢复原有数据。${reason}${tail}`,'BACKUP_FAILED');
      e.cause=err;e.rollbackErrors=rollbackErrors;
      throw e;
    }
    return {ok:true,contentIncluded:parsed.contentIncluded,metaOnly:!parsed.contentIncluded,
      counts:{local:Object.keys(parsed.local).length,docs:docs.length,issues:parsed.issues.length,articles:rows.length}};
  }

  function backupFileName(date){
    const pad=n=>String(n).padStart(2,'0'),t=date instanceof Date?date:new Date();
    return `jiandu-backup-${t.getFullYear()}${pad(t.getMonth()+1)}${pad(t.getDate())}-${pad(t.getHours())}${pad(t.getMinutes())}.json`;
  }

  window.JDBackup={exportData,importJSON,hasData,backupFileName,FORMAT,FORMAT_VERSION,DEFAULT_MAX_BYTES};
})();
