'use strict';
// 笺读 0.5.0 阶段 B · 预览选篇管线（全局）数据层：本地存储、预览构建、预选推荐与翻译队列。
// 本模块不读写 DOM，也不注册事件监听：翻译模型就绪事件由调用方监听 MODEL_EVENT 后触发 drainBook。
// 全局依赖在调用时解析：优先 window.Difficulty / window.Translation（便于测试或宿主覆写），
// 其次取经典脚本顶层词法全局 Difficulty / Translation。
const Intake=(()=>{
  const DB_NAME='jiandu-intake';
  const DB_VERSION=1;
  const MODEL_EVENT='translationmodelready';
  const MSG_STORAGE='选篇存储不可用，请检查系统 WebView 的存储空间。';
  const MSG_BLOCKED='选篇存储被其他窗口占用，请关闭占用的页面后重试。';
  const MSG_NOT_LOADED='难度词表尚未加载';

  function difficulty(){
    if(typeof window!=='undefined' && window.Difficulty)return window.Difficulty;
    if(typeof Difficulty!=='undefined')return Difficulty;
    return null;
  }
  function translation(){
    if(typeof window!=='undefined' && window.Translation)return window.Translation;
    if(typeof Translation!=='undefined')return Translation;
    return null;
  }

  // ---- IndexedDB：jiandu-intake v1（sources / books） --------------------------------
  function storageError(cause, message){
    const err=new Error(message||MSG_STORAGE);
    if(cause)err.cause=cause;
    return err;
  }

  let db=null, opening=null;

  function openDB(){
    if(db)return Promise.resolve(db);
    if(opening)return opening;
    const p=new Promise((resolve,reject)=>{
      let settled=false, upgradeFailure=null;
      const fail=(cause,message)=>{
        if(settled)return;
        settled=true;
        reject(storageError(cause,message));
      };
      let req;
      try{
        if(typeof indexedDB==='undefined'||!indexedDB)throw new Error('IndexedDB unavailable');
        req=indexedDB.open(DB_NAME,DB_VERSION);
      }catch(e){fail(e);return;}
      req.onupgradeneeded=()=>{
        try{
          const d=req.result;
          if(!d.objectStoreNames.contains('sources'))d.createObjectStore('sources',{keyPath:'id'});
          if(!d.objectStoreNames.contains('books'))d.createObjectStore('books',{keyPath:'id'});
        }catch(e){upgradeFailure=e;}
      };
      req.onblocked=()=>fail(req.error||new Error('blocked'),MSG_BLOCKED);
      req.onerror=()=>fail(req.error||upgradeFailure||new Error('open failed'));
      req.onsuccess=()=>{
        const d=req.result;
        if(settled||upgradeFailure){
          try{d.close();}catch(e){}
          if(!settled){settled=true;reject(storageError(upgradeFailure));}
          return;
        }
        settled=true;
        db=d;
        // 版本升级请求到来时立刻关闭缓存连接，避免阻塞其它页面/后续打开。
        d.onversionchange=()=>{
          if(db===d)db=null;
          try{d.close();}catch(e){}
        };
        d.onclose=()=>{if(db===d)db=null;};
        resolve(d);
      };
    });
    opening=p;
    p.then(()=>{if(opening===p)opening=null;},()=>{if(opening===p)opening=null;});
    return p;
  }

  function withStore(storeName, mode, action, allowRetry=true){
    const attempt=()=>openDB().then(d=>new Promise((resolve,reject)=>{
      let tx;
      try{tx=d.transaction(storeName,mode);}
      catch(e){
        // 连接可能因 versionchange 被关闭：清掉缓存后允许重开一次。
        if(db===d)db=null;
        const err=storageError(e);
        err.retryable=allowRetry;
        reject(err);
        return;
      }
      let result;
      tx.oncomplete=()=>resolve(result);
      tx.onabort=()=>reject(storageError(tx.error||new Error('transaction aborted')));
      tx.onerror=()=>{};
      try{
        const req=action(tx.objectStore(storeName));
        if(req)req.onsuccess=()=>{result=req.result;};
      }catch(e){
        try{tx.abort();}catch(_){}
        reject(storageError(e));
      }
    }));
    return attempt().catch(err=>{
      if(err&&err.retryable&&allowRetry){
        delete err.retryable;
        return withStore(storeName,mode,action,false);
      }
      if(err&&'retryable' in err)delete err.retryable;
      throw err;
    });
  }

  function keyOf(id,message){
    if(typeof id==='string'&&id)return id;
    if(typeof id==='number'&&Number.isFinite(id))return String(id);
    throw new Error(message);
  }

  function copyBytes(bytes){
    if(bytes instanceof Uint8Array)return bytes.slice();
    if(typeof ArrayBuffer!=='undefined'&&bytes instanceof ArrayBuffer)return new Uint8Array(bytes.slice(0));
    if(bytes&&ArrayBuffer.isView(bytes))return new Uint8Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
    if(Array.isArray(bytes))return Uint8Array.from(bytes);
    throw new TypeError('bytes must be a Uint8Array, ArrayBuffer or byte array');
  }

  async function saveSource(id,data){
    const key=keyOf(id,'选篇来源缺少有效标识。');
    const src=data&&typeof data==='object'?data:{};
    let bytes;
    try{bytes=copyBytes(src.bytes);}
    catch(e){
      const err=new Error('来源文件内容无效，无法保存。');
      err.cause=e;
      throw err;
    }
    const record={
      id:key, bytes, size:bytes.length,
      name:src.name==null?'':String(src.name),
      format:src.format==null?'':String(src.format),
      added:Date.now()
    };
    await withStore('sources','readwrite',store=>store.put(record));
    // 返回不含 bytes 的元数据，避免调用方重复持有大文件副本。
    return {id:record.id,size:record.size,name:record.name,format:record.format,added:record.added};
  }

  async function getSource(id){
    const key=keyOf(id,'选篇来源缺少有效标识。');
    return withStore('sources','readonly',store=>store.get(key));
  }

  async function deleteSource(id){
    const key=keyOf(id,'选篇来源缺少有效标识。');
    await withStore('sources','readwrite',store=>store.delete(key));
    return true;
  }

  // 默认返回完整记录（含 bytes，Uint8Array）；传 {metaOnly:true} 时省略 bytes。
  async function listSources(options={}){
    const metaOnly=!!(options&&options.metaOnly);
    const all=await withStore('sources','readonly',store=>store.getAll());
    const rows=(all||[]).map(rec=>{
      if(!metaOnly||!rec)return rec;
      const out={};
      for(const k of Object.keys(rec))if(k!=='bytes')out[k]=rec[k];
      return out;
    });
    rows.sort((a,b)=>(Number(a&&a.added)||0)-(Number(b&&b.added)||0)||String(a&&a.id).localeCompare(String(b&&b.id)));
    return rows;
  }

  async function getBook(id){
    const key=keyOf(id,'选篇数据缺少有效标识。');
    return withStore('books','readonly',store=>store.get(key));
  }

  // 浅拷贝传入的 book，写入 updated=Date.now() 后 put；不修改原对象。返回实际落库的记录。
  async function putBook(book){
    if(!book||typeof book!=='object'||Array.isArray(book))throw new Error('选篇数据无效，无法保存。');
    const id=keyOf(book.id,'选篇数据缺少有效标识。');
    const format=String(book.format==null?'epub':book.format).toLowerCase()==='pdf'?'pdf':'epub';
    const record=Object.assign({},book,{
      id,
      title:book.title==null?'':String(book.title),
      format,
      previews:Array.isArray(book.previews)?book.previews:[],
      selected:Array.isArray(book.selected)?book.selected:[],
      recommended:Array.isArray(book.recommended)?book.recommended:[],
      updated:Date.now()
    });
    await withStore('books','readwrite',store=>store.put(record));
    return record;
  }

  async function deleteBook(id){
    const key=keyOf(id,'选篇数据缺少有效标识。');
    await withStore('books','readwrite',store=>store.delete(key));
    return true;
  }

  async function listBooks(){
    const all=await withStore('books','readonly',store=>store.getAll());
    const rows=(all||[]).slice();
    rows.sort((a,b)=>(Number(a&&a.updated)||0)-(Number(b&&b.updated)||0)||String(a&&a.id).localeCompare(String(b&&b.id)));
    return rows;
  }

  // ---- 预览构建 ---------------------------------------------------------------------
  const WORD_RE=/[A-Za-z]+(?:['’][A-Za-z]+)*/g;

  function countEnglishWords(text){
    const m=String(text==null?'':text).match(WORD_RE);
    return m?m.length:0;
  }

  // 同步。调用前须 Difficulty 已 load；难度只来自文章正文（不传 summary）。
  function buildPreviews(articles){
    const D=difficulty();
    if(!D||typeof D.analyze!=='function'||(typeof D.isReady==='function'&&!D.isReady())){
      throw new Error(MSG_NOT_LOADED);
    }
    if(!Array.isArray(articles))throw new Error('文章列表无效，无法生成预览。');
    return articles.map((item,i)=>{
      const a=item&&typeof item==='object'?item:{};
      const text=typeof a.text==='string'?a.text:(a.text==null?'':String(a.text));
      const analysis=D.analyze(text);
      const words=(typeof a.words==='number'&&Number.isFinite(a.words)&&a.words>0)?a.words:countEnglishWords(text);
      const chars=(typeof a.chars==='number'&&Number.isFinite(a.chars)&&a.chars>0)?a.chars:text.length;
      const images=(typeof a.images==='number'&&Number.isFinite(a.images)&&a.images>0)?a.images:0;
      const subtitleEn=a.standfirst==null?'':String(a.standfirst);
      let introEn=a.intro==null?'':String(a.intro);
      // 简介优先导语：导语（standfirst/dek）已存入 subtitleEn 并先于 intro 入队翻译。
      // splitter 找不到首段时会把 standfirst 截成 intro 作回退；这种只是导语副本的
      // intro 不再单独翻译，避免同一段导语被截断后再译一次、在预览里重复出现。
      const lead=subtitleEn.trim(),introTrim=introEn.trim();
      if(lead&&introTrim&&(introTrim===lead||lead.startsWith(introTrim)))introEn='';
      return {
        index:i,
        spine:a.spine,
        href:a.href||'',
        title:a.title==null?'':String(a.title),
        section:a.section==null?'':String(a.section),
        subtitleEn,
        introEn,
        subtitleZh:'',
        introZh:'',
        words,
        chars,
        images,
        minutes:Math.max(1,Math.ceil(words/200)),
        difficulty:{score:analysis.score,level:analysis.level,estimated:false},
        translation:{subtitle:subtitleEn?'pending':'none',intro:introEn?'pending':'none'},
        selected:false
      };
    });
  }

  // ---- 预选推荐：纯函数、确定性（不读 DOM/存储/时间/随机数） ---------------------------
  // 冷启动评分：接近 3★ 的难度基线 + 头条 + 适中篇幅（600–2000 词）+ 较短篇目偏好 + 栏目多样性。
  const SCORE=Object.freeze({
    targetLevel:3,levelPenalty:0.9,
    headlineBonus:0.9,
    moderateMin:600,moderateMax:2000,moderateBonus:1.0,
    shortLabelBelow:1000,
    lengthPenaltyBase:0.3,lengthPenaltyScale:0.9,lengthPenaltyCap:1.2,
    shorterBonus:0.3,shorterBonusWords:2500,
    newSectionBonus:0.5,sameSectionPenalty:0.5
  });

  function previewIndexOf(p,i){
    return p&&Number.isInteger(p.index)?p.index:i;
  }

  function candidateOf(p,i){
    const index=previewIndexOf(p,i);
    let level=3;
    if(p.difficulty&&Number.isFinite(Number(p.difficulty.level))){
      level=Math.min(5,Math.max(1,Math.round(Number(p.difficulty.level))));
    }
    const words=p&&Number.isFinite(Number(p.words))&&Number(p.words)>=0?Number(p.words):0;
    const minutes=p&&Number.isFinite(Number(p.minutes))&&Number(p.minutes)>0?Math.max(1,Math.round(Number(p.minutes))):Math.max(1,Math.ceil(words/200));
    const section=p&&p.section!=null?String(p.section):'';
    return {preview:p,index,level,words,minutes,section,taken:false};
  }

  function lengthScore(words){
    if(words>=SCORE.moderateMin&&words<=SCORE.moderateMax)return SCORE.moderateBonus;
    const dist=words<SCORE.moderateMin
      ?(SCORE.moderateMin-words)/SCORE.moderateMin
      :(words-SCORE.moderateMax)/SCORE.moderateMax;
    return Math.max(-SCORE.lengthPenaltyCap,-(SCORE.lengthPenaltyBase+SCORE.lengthPenaltyScale*dist));
  }

  function shorterScore(words){
    return SCORE.shorterBonus*Math.max(0,1-words/SCORE.shorterBonusWords);
  }

  function difficultyReason(level){
    if(level===3)return '难度适中（3★）';
    if(level>=4)return '难度较高（'+level+'★）';
    return '难度较低（'+level+'★）';
  }

  // 单词测试给出个人目标星级后：理由改为对照目标星级带说明（±0.75 星以内视作匹配）。
  function targetReason(level,target){
    const t=Math.round(target*10)/10;
    if(Math.abs(level-target)<=0.75)return '难度匹配你的目标（约 '+t+'★）';
    return level>target?'难度偏高（'+level+'★，目标约 '+t+'★）':'难度偏低（'+level+'★，目标约 '+t+'★）';
  }

  function lengthReason(words,minutes){
    let label;
    if(words<SCORE.moderateMin)label='篇幅偏短';
    else if(words<SCORE.shortLabelBelow)label='篇幅较短';
    else if(words<=SCORE.moderateMax)label='篇幅适中';
    else label='篇幅较长';
    return label+'（约 '+minutes+' 分钟）';
  }

  // 返回 [{index, rank, reasons}]（按 rank 升序）。空数组/无可选项返回 []。
  function recommend(previews, options={}){
    if(!Array.isArray(previews))return [];
    const candidates=[];
    previews.forEach((p,i)=>{
      if(!p||typeof p!=='object')return;
      if(p.selected)return;
      candidates.push(candidateOf(p,i));
    });
    const opts=options&&typeof options==='object'?options:{};
    const targetRaw=Number(opts.targetLevel);
    const target=Number.isFinite(targetRaw)?Math.min(5,Math.max(1,targetRaw)):SCORE.targetLevel;
    const customTarget=target!==SCORE.targetLevel;
    const total=previews.length;
    let want;
    if(total<=4){
      want=Math.min(3,candidates.length);
    }else{
      const raw=(opts.count===undefined||opts.count===null)?5:Number(opts.count);
      const count=raw>0?Math.floor(raw):5;
      want=Math.max(0,Math.min(count,candidates.length));
    }
    const out=[];
    const chosenSections=new Set();
    for(let rank=1;rank<=want;rank++){
      let best=null;
      for(const c of candidates){
        if(c.taken)continue;
        const base=target-Math.abs(c.level-target)*SCORE.levelPenalty;
        const headline=c.index===0?SCORE.headlineBonus:0;
        const len=lengthScore(c.words);
        const shorter=shorterScore(c.words);
        let diversity=0,newSection=false;
        if(c.section){
          if(chosenSections.has(c.section))diversity=-SCORE.sameSectionPenalty;
          else{diversity=SCORE.newSectionBonus;newSection=chosenSections.size>0;}
        }
        const score=base+headline+len+shorter+diversity;
        if(!best||score>best.score+1e-9||(Math.abs(score-best.score)<=1e-9&&c.index<best.c.index)){
          best={c,score,headline,len,shorter,diversity,newSection};
        }
      }
      if(!best)break;
      best.c.taken=true;
      if(best.c.section)chosenSections.add(best.c.section);
      const reasons=[customTarget?targetReason(best.c.level,target):difficultyReason(best.c.level)];
      if(best.headline)reasons.push('头条篇目');
      reasons.push(lengthReason(best.c.words,best.c.minutes));
      if(best.newSection)reasons.push('栏目多样：'+best.c.section);
      out.push({index:best.c.index,rank,reasons});
    }
    return out;
  }

  // 纯函数：返回新数组（浅拷贝每个预览对象），不改原对象；不传 list 的预览旧 recommended 会被清除。
  // 命中项的 recommended={rank, reasons}（reasons 为副本）。
  function markRecommended(previews,list){
    if(!Array.isArray(previews))return [];
    const byIndex=new Map();
    if(Array.isArray(list)){
      for(const item of list){
        if(item&&Number.isInteger(item.index)){
          byIndex.set(item.index,{
            rank:Number.isFinite(Number(item.rank))?Number(item.rank):0,
            reasons:Array.isArray(item.reasons)?item.reasons.slice():[]
          });
        }
      }
    }
    return previews.map((p,i)=>{
      if(!p||typeof p!=='object')return p;
      const copy=Object.assign({},p);
      delete copy.recommended;
      const hit=byIndex.get(previewIndexOf(p,i));
      if(hit)copy.recommended={rank:hit.rank,reasons:hit.reasons.slice()};
      return copy;
    });
  }

  // 组合：recommended = recommend(previews, options)，previews = markRecommended(previews, recommended)。
  function applyRecommendations(previews,options={}){
    const recommended=recommend(previews,options);
    return {previews:markRecommended(previews,recommended),recommended};
  }

  // ---- 翻译队列（仅 subtitle / intro；其余字段由别的模块负责） -------------------------
  // subtitleEn 是导语（standfirst/dek），排在 introEn 之前翻译，保证简介优先得到导语译文。
  const TRANSLATION_FIELDS=[
    {kind:'subtitle',source:'subtitleEn',target:'subtitleZh'},
    {kind:'intro',source:'introEn',target:'introZh'}
  ];

  function pendingEntries(previews){
    const out=[];
    if(!Array.isArray(previews))return out;
    const rows=[];
    previews.forEach((p,i)=>{
      if(p&&typeof p==='object')rows.push({p,i,index:previewIndexOf(p,i)});
    });
    rows.sort((a,b)=>a.index-b.index||a.i-b.i);
    for(const row of rows){
      const p=row.p;
      for(const f of TRANSLATION_FIELDS){
        const src=p[f.source];
        if(typeof src!=='string'||!src.trim())continue;
        const state=p.translation&&typeof p.translation==='object'?p.translation[f.kind]:undefined;
        if(state==='done')continue;
        const zh=p[f.target];
        if(zh!=null&&String(zh).trim()!=='')continue;
        out.push({preview:p,index:row.index,field:f.kind,targetKey:f.target,text:src});
      }
    }
    return out;
  }

  // 待译字段项（不受 selected 影响）：按 preview.index 升序，同一预览内 subtitle 先于 intro。
  // 返回 [{index, field:'subtitle'|'intro', text}]。
  function queueItems(previews){
    return pendingEntries(previews).map(e=>({index:e.index,field:e.field,text:e.text}));
  }

  // 进行中的 drainBook：bookKey -> {promise, cancelled, listener}
  const activeRuns=new Map();

  function bookKeyOf(id){
    return String(id==null?'':id);
  }

  function isTranslating(id){
    return activeRuns.has(bookKeyOf(id));
  }

  // 请求停止某本书当前进行中的翻译（当前项保持待译，不回滚已成功项）。返回是否有进行中的任务。
  function cancelTranslation(id){
    const run=activeRuns.get(bookKeyOf(id));
    if(!run)return false;
    run.cancelled=true;
    return true;
  }

  // 对一本书顺序翻译待译字段。同一 book.id 同时只跑一轮：重复调用返回同一个进行中的 promise。
  // options: {download=false, onUpdate=fn, force=false, signal=AbortSignal?}
  //   download: 仅当为 true 时，第一个尚未成功的 translate 调用带下载意图（true），其成功后的调用一律 false。
  //   force:    开始时把 'failed' 字段重置为 'pending' 再重试（默认也会重试，因为 failed 仍满足待译条件）。
  //   onUpdate: 每个字段翻译成功后调用（若返回 Promise 会 await）。
  // 返回：{status:'done',pending:0} | {status:'unavailable',pending:N} |
  //       {status:'pending',pending:N,needsDownload:true} | {status:'pending',pending:N,cancelled:true} |
  //       {status:'error',failed:F,pending:N}
  function drainBook(book,options={}){
    if(!book||typeof book!=='object'||!Array.isArray(book.previews)){
      return Promise.reject(new Error('选篇数据无效，无法开始翻译。'));
    }
    const opts=options&&typeof options==='object'?options:{};
    const key=bookKeyOf(book.id);
    const existing=activeRuns.get(key);
    if(existing)return existing.promise;
    const run={cancelled:false,promise:null,listener:null};
    const onAbort=()=>{run.cancelled=true;};
    if(opts.signal){
      if(opts.signal.aborted)run.cancelled=true;
      else{
        try{opts.signal.addEventListener('abort',onAbort,{once:true});run.listener=onAbort;}catch(e){}
      }
    }
    activeRuns.set(key,run);
    run.promise=(async()=>{
      try{
        await null; // 先让 activeRuns 登记完成，任何早退都在此之后清理
        return await runDrain(book,opts,run);
      }finally{
        if(run.listener&&opts.signal){
          try{opts.signal.removeEventListener('abort',run.listener);}catch(e){}
        }
        if(activeRuns.get(key)===run)activeRuns.delete(key);
      }
    })();
    return run.promise;
  }

  async function runDrain(book,opts,run){
    const entries=pendingEntries(book.previews);
    const countPending=()=>pendingEntries(book.previews).length;
    if(entries.length===0)return {status:'done',pending:0};
    const T=translation();
    let available=false;
    if(T&&typeof T.translate==='function'&&typeof T.available==='function'){
      try{available=T.available()===true;}catch(e){available=false;}
    }
    if(!available)return {status:'unavailable',pending:countPending()};
    if(opts.force){
      for(const e of entries){
        if(e.preview.translation&&typeof e.preview.translation==='object'&&e.preview.translation[e.field]==='failed'){
          e.preview.translation[e.field]='pending';
        }
      }
    }
    const onUpdate=typeof opts.onUpdate==='function'?opts.onUpdate:null;
    const cancelled=()=>run.cancelled===true;
    let needDownload=!!opts.download;
    let failed=0;
    for(const e of entries){
      if(cancelled())return {status:'pending',pending:countPending(),cancelled:true};
      const p=e.preview;
      const valid=()=>!cancelled();
      const wantDownload=needDownload;
      let out;
      try{
        out=await T.translate(e.text,wantDownload,valid);
      }catch(err){
        const code=err&&err.message!=null?String(err.message):String(err==null?'':err);
        if(cancelled()||code==='cancelled')return {status:'pending',pending:countPending(),cancelled:true};
        if(code==='model'||code==='download')return {status:'pending',pending:countPending(),needsDownload:true};
        if(code==='unavailable')return {status:'unavailable',pending:countPending()};
        if(!p.translation||typeof p.translation!=='object')p.translation={};
        p.translation[e.field]='failed';
        failed++;
        continue;
      }
      const zh=out==null?'':String(out).trim();
      if(!zh){
        if(cancelled())return {status:'pending',pending:countPending(),cancelled:true};
        if(!p.translation||typeof p.translation!=='object')p.translation={};
        p.translation[e.field]='failed';
        failed++;
        continue;
      }
      needDownload=false;
      p[e.targetKey]=zh;
      if(!p.translation||typeof p.translation!=='object')p.translation={};
      p.translation[e.field]='done';
      if(onUpdate)await onUpdate(book);
    }
    const pending=countPending();
    if(failed>0||pending>0)return {status:'error',failed,pending};
    return {status:'done',pending:0};
  }

  return {DB_NAME,buildPreviews,recommend,markRecommended,applyRecommendations,queueItems,drainBook,isTranslating,cancelTranslation,MODEL_EVENT,saveSource,getSource,deleteSource,listSources,getBook,putBook,deleteBook,listBooks};
})();
if(typeof window!=='undefined')window.Intake=Intake;
if(typeof module!=='undefined'&&module.exports)module.exports=Intake;
