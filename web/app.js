'use strict';
(()=>{
const appVersion=(navigator.userAgent.match(/JianDu\/([0-9.]+)/)||[])[1]||'开发版';
const $=s=>document.querySelector(s),lib=$('#library'),shelf=$('#shelf'),nav=$('#nav'),reader=$('#reader'),track=$('#track'),flow=$('#flow'),bar=$('#bar'),foot=$('#foot'),scrim=$('#scrim'),sheet=$('#sheet'),file=$('#file');
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={compass:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM16.5 7.5l-3 6-6 3 3-6Z',book:'M12 6C8 3 5 3 2 4v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-3-1-6-1-10 2v15',clock:'M4 6v5h5M4 11a9 9 0 1 1 1 6M13 7v5l3 2',mark:'M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z',words:'M6 3h14v18H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Zm-3 15a3 3 0 0 1 3-3h14M8 12l3-6 3 6m-5-2h4',plus:'M12 4v16M4 12h16',sync:'M20 4v6h-6M4 20v-6h6M4 9a8.5 8.5 0 0 1 16 1M4 14a8.5 8.5 0 0 0 16 1',arrow:'M4 12h16m-6-6 6 6-6 6',back:'M20 12H4l7-7m-7 7 7 7',prev:'m15 5-7 7 7 7',next:'m9 5 7 7-7 7',x:'M6 6l12 12M6 18 18 6',more:'M5 12h.1M12 12h.1M19 12h.1',check:'m4 12 5 5L20 6',search:'M18 10A7.5 7.5 0 1 1 3 10a7.5 7.5 0 0 1 15 0Zm-2 6 5 5',doc:'M5 3h9l5 5v13H5ZM14 3v6h5M9 13h6m-6 4h5',pen:'m4 16 12-12q2-2 4 0t0 4L8 20l-5 1ZM14 6l4 4M13 20h8',trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',list:'M9 6h12M9 12h12M9 18h12M3 6h1m-1 6h1m-1 6h1',info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.5',open:'M13 4h7v7M20 4 9 15M9 5H4v15h15v-5',download:'M4 16v4h16v-4M12 3v12l-5-5m5 5 5-5'};
const icon=name=>`<svg aria-hidden="true" viewBox="0 0 24 24"${name==='more'?' style="stroke-width:3.4"':''}><path d="${paths[name]||''}"/></svg>`;
const btn=(action,label,cls='',value='',aria='')=>`<button type="button" data-do="${action}" data-v="${esc(value)}" class="${cls}"${aria?` aria-label="${esc(aria)}"`:''}>${label}</button>`;
const ib=(action,name,aria,value='',cls='')=>btn(action,icon(name),'icon '+cls,value,aria);
const head=(label,word=false)=>`<div class="heading"><h2 class="${word?'lookup':''}">${esc(label)}</h2>${ib('close','x','关闭')}</div>`;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const fmt=t=>new Date(t).toLocaleDateString('zh-CN',{month:'long',day:'numeric'});
let timer,errorUntil=0;
function toast(text,duration=2400,error=false){
  // A storage failure must remain visible instead of being overwritten by a later success toast.
  if(text&&!error&&Date.now()<errorUntil)return;
  const n=$('#notice');
  if(!text)errorUntil=0;else if(error)errorUntil=Date.now()+duration;
  clearTimeout(timer);n.hidden=!text;n.textContent=text;if(duration)timer=setTimeout(()=>n.hidden=true,duration)
}
function taskProgressHtml(task){
  const total=Number.isFinite(+task?.total)&&+task.total>0?+task.total:0,loaded=Number.isFinite(+task?.loaded)&&+task.loaded>0?+task.loaded:0;
  const pct=total>0?clamp(Math.round(Math.min(loaded,total)*100/total),0,100):0;
  return `<div class="taskProgress${total>0?'':' indeterminate'}" role="status" aria-live="polite"><div class="row"><span class="grow">${esc(task?.text||'正在处理…')}</span>${total>0?`<span class="meta">${pct}%</span>`:''}</div><div class="barline"><i style="width:${total>0?pct:35}%"></i></div></div>`;
}
// Update an on-screen progress bar in place so high-frequency callbacks never rebuild the whole sheet
// (preserving buttons, focus and click targets). Returns false when a full repaint is needed.
function patchTaskProgress(task){
  const el=sheet.querySelector('.taskProgress');
  if(!task||!el)return false;
  const total=Number.isFinite(+task.total)&&+task.total>0?+task.total:0,loaded=Number.isFinite(+task.loaded)&&+task.loaded>0?+task.loaded:0;
  const pct=total>0?clamp(Math.round(Math.min(loaded,total)*100/total),0,100):0;
  const label=el.querySelector('.row .grow'),meta=el.querySelector('.row .meta'),barEl=el.querySelector('.barline i');
  if(!label||!barEl)return false;
  el.classList.toggle('indeterminate',!(total>0));
  const text=task.text||'正在处理…';if(label.textContent!==text)label.textContent=text;
  const inline=sheet.querySelector('.ebookFile .meta[role="status"]');if(inline&&inline.textContent!==text)inline.textContent=text;
  if(total>0){if(!meta){const m=document.createElement('span');m.className='meta';label.after(m)}const m=el.querySelector('.row .meta');if(m.textContent!==`${pct}%`)m.textContent=`${pct}%`;barEl.style.width=pct+'%'}
  else{if(meta)meta.remove();barEl.style.width='35%'}
  return true;
}
function read(key,value){try{return JSON.parse(localStorage.getItem('jd.'+key))??value}catch{return value}}
function save(key,value){try{localStorage.setItem('jd.'+key,JSON.stringify(value));return true}catch{toast('本地存储空间不足或不可用，部分更改未能保存；请清理存储空间后重试。',4500,true);return false}}
let db;
async function connect(){
  db=await new Promise((resolve,reject)=>{
    const request=indexedDB.open('jiandu-library',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('docs',{keyPath:'id'});
    request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
  });
  db.onversionchange=()=>db.close();
  return transact('readonly',store=>store.getAll());
}
function transact(mode,run){return new Promise((resolve,reject)=>{
  if(!db)return reject(new Error('文档存储不可用，请检查系统 WebView 的存储空间。'));
  const tx=db.transaction('docs',mode),request=run(tx.objectStore('docs'));
  tx.oncomplete=()=>resolve(request?.result);tx.onabort=tx.onerror=()=>reject(new Error('文档未能保存，请检查剩余存储空间。'));
})}
const prefs=read('prefs',{size:21,spacing:1.76,theme:'light',mode:'scroll'}),history=read('history',{}),marks=read('marks',[]),words=read('words',[]),scores=read('scores',{});
let docs=[],tab='home',filter='全部',query='',current=null,selected=null,record=null,modal='',lookupVersion=0,readingScroll=0,saveFrame=0,wordIndex=[],pageNo=0,pages=1,position=-1,percent=0,seenWidth=0,seenHeight=0,reviewIds=[],reviewAt=0,busy=false,openSeq=0;
const study=JDStudy.create();
let studyWarned=0;
function studySaved(ok){
  if(ok){studyWarned=0;return}
  const now=Date.now();
  if(now-studyWarned<4500)return;
  studyWarned=now;
  toast('学习记录未能保存到本机，请清理存储空间后重试。',4500,true);
}
let studyPeriod=1;
let paused=false,english=[],paragraphs=[],chosen=null,studyFrame=0,translationSwipe=null,sheetStart=null;
const EBOOK_TTL=6*3600*1000,EBOOK_MAX=4,EBOOK_LIMIT=64*1024*1024;
let ebookData=read('ebooks',null);
if(!ebookData||typeof ebookData!=='object'||!ebookData.pubs||typeof ebookData.pubs!=='object')ebookData={updated:0,pubs:{}};
let ebookBusy=false,ebookError='',ebookTask=null,ebookFailure=null;
let ebookLastAttempt=0,ebookRetryTimer=null;
let manageMode=false;const manageSel=new Set();
function catalogSnapshot(){
  const s=typeof window!=='undefined'&&window.CATALOG_SNAPSHOT;
  return s&&s.pubs&&typeof s.pubs==='object'?s:null;
}
function fmtTime(t){return t?new Date(t).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}):''}
function seedFromSnapshot(){
  const snap=catalogSnapshot();if(!snap)return;
  let changed=false;
  for(const pub of Ebooks.publications){
    const have=ebookData.pubs[pub.id];
    if(have&&Object.keys(have.issues||{}).length)continue;
    const s=snap.pubs[pub.id];if(!s||!s.issues||!Object.keys(s.issues).length)continue;
    ebookData.pubs[pub.id]={dirs:Array.isArray(s.dirs)?s.dirs:[],issues:{...s.issues},at:0};changed=true;
  }
  if(changed&&!ebookData.snapshotAt)ebookData.snapshotAt=snap.generatedAt||0;
}
let splitDb=null,splitBusy=null,splitError='',splitViewId='',manageId='';
let splitDocs=read('splitDocs',{});
if(!splitDocs||typeof splitDocs!=='object'||Array.isArray(splitDocs))splitDocs={};
const splitMetas=new Map();
const intakeBooks=new Map();
let intakeState=null;
const dueCount=now=>words.filter(w=>w.due<=now).length;
function overview(){
  const periods=JDStudy.periods.map(n=>`<button type="button" data-do="studyPeriod" data-v="${n}" aria-pressed="${n===studyPeriod}">${n===1?'今天':`近${n}天`}</button>`).join('');
  return `<div class="row studyHead"><h2>学习概览</h2><div class="segment" role="group" aria-label="统计周期">${periods}</div></div><div id="studySummary">${studySummary()}</div>${wordEntryHtml()}`;
}
function wordEntryHtml(){
  if(typeof WordTest==='undefined')return '';
  const has=WordTest.hasResult(),prog=typeof WordTest.progress==='function'?WordTest.progress():null;
  if(prog){
    return `<div class="wordEntry" id="wordEntry"><div class="grow"><strong>单词水平测试 · 进行中</strong><p class="meta">已答 ${prog.answered} / ${prog.total} 题，进度已保留，随时可以继续。</p></div>${btn('wordTestResume','继续测试','primary')}</div>`;
  }
  if(has){
    const t=WordTest.targetLevel(),off=typeof WordTest.starOffset==='function'?WordTest.starOffset():0;
    return `<div class="wordEntry" id="wordEntry"><div class="grow"><strong>单词水平测试</strong><p class="meta">当前估计约 ${t} 星${off?` · 阅读难度偏移 ${off>0?'+':''}${off} 星`:''}。结果只保存在本机，可随时重测。</p></div>${btn('wordTestIntro','重测','secondary')}</div>`;
  }
  return `<div class="wordEntry" id="wordEntry"><div class="grow"><strong>单词水平测试</strong><p class="meta">约 2 分钟，校准阅读难度与选篇推荐；也可以先跳过，之后随时在这里开始。</p></div>${btn('wordTestIntro','开始测试','primary')}</div>`;
}
function studySummary(){
  const now=Date.now(),s=study.summary(now,studyPeriod),minutes=Math.floor(s.ms/60000);
  const stat=(value,label)=>`<div><strong>${value}</strong><small>${label}</small></div>`;
  return `<div class="studyStats">${stat(minutes?minutes+' 分':Math.floor(s.ms/1000)+' 秒','阅读时长')}${stat(s.words,'阅读词数')}${stat(s.completed,'完成篇数')}</div><div class="row studyBottom"><span class="grow">连续学习 ${s.streak} 天</span>${btn('tab',`待复习 ${dueCount(now)} 个 `+icon('arrow'),'link','words')}</div>`;
}
function refreshOverview(){
  const box=$('#studySummary');if(!current&&box&&!document.hidden&&!paused)box.innerHTML=studySummary();
}
// English words have stable ordinals even when the shared text anchors include non-English spans.
function visibleWords(){
  const t=track.getBoundingClientRect(),horizontal=isPaged();
  let lo=0,hi=english.length;
  while(lo<hi){
    const mid=(lo+hi)>>1,r=english[mid].getBoundingClientRect();
    if(horizontal?r.right<=t.left:r.bottom<=t.top)lo=mid+1;else hi=mid;
  }
  const ranges=[];
  for(let i=lo;i<english.length;i++){
    const rects=english[i].getClientRects(),r=rects[0];
    if(!r)continue;
    if(horizontal?r.left>=t.right:r.top>=t.bottom)break;
    if(!Array.from(rects).some(b=>b.right>t.left&&b.left<t.right&&b.bottom>t.top&&b.top<t.bottom))continue;
    const last=ranges.at(-1);if(last&&last[1]===i)last[1]++;else ranges.push([i,i+1]);
  }
  return ranges;
}
function observeStudy(done=false){
  if(!current||modal||document.hidden||paused||!track.clientHeight||!track.clientWidth)return;
  studySaved(study.observe(current.id,visibleWords(),done,Date.now()));
}
function scheduleStudy(){
  cancelAnimationFrame(studyFrame);studyFrame=requestAnimationFrame(()=>observeStudy());
}
setInterval(()=>{if(current)observeStudy()},3000);
setInterval(refreshOverview,15000);
const all=()=>[...stories,...docs];
const knownDocs=()=>[...all(),...Object.values(splitDocs)];
const byId=id=>knownDocs().find(d=>d.id===id);
const uid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);
const levelNames=['简单','较易','适中','较难','有挑战'];
// 0.5.0：难度改用阶段 A 的 Difficulty 模块（ECDICT/NAWL 词表 + 句法/篇章特征，切点 15/32/52/60）。
// 卡片只显示星级、分数与三维，不显示生词率；只有摘要/简介时向来源先验收缩并标「预估」。
function compactDiff(result){
  if(!result||!Number.isInteger(result.level))return null;
  const dims=result.dims?{vocabulary:+result.dims.vocabulary||0,syntax:+result.dims.syntax||0,discourse:+result.dims.discourse||0}:null;
  return {level:result.level,score:+result.score||0,estimated:!!result.estimated,dims};
}
function splitDiffOf(d){
  const meta=d.split&&splitMetas.get(d.split.issueId),a=meta&&Array.isArray(meta.articles)?meta.articles.find(r=>(r.index??0)===d.split.index):null;
  return a&&a.diff?a.diff:null;
}
// Recompute once from the saved text, including documents from earlier releases.
// The original document, text anchors and study records stay untouched.
const infoCache=new WeakMap();
function documentInfo(d){
  if(!infoCache.has(d)){
    const intro=d.intro||editions.find(e=>e.url===d.url)?.intro;
    const ed=editions.find(e=>e.url===d.url&&e.text);
    const text=d.text||ed?.text||'';
    const estimated=d.kind==='下载'&&!d.full&&!d.split&&!d.intake;
    let diff=compactDiff(d.diff)||compactDiff(splitDiffOf(d));
    if(!diff&&text&&typeof Difficulty!=='undefined'&&Difficulty.isReady()){
      diff=compactDiff(Difficulty.analyze(text,estimated?{summary:true,prior:Difficulty.sourcePrior(d.source||Nasa.source(d.url))}:{}));
    }
    infoCache.set(d,{...(diff?{level:diff.level,score:diff.score,estimated:diff.estimated,dims:diff.dims,n:Nasa.metrics(text).n}:{...Nasa.metrics(text),estimated}),intro:Nasa.introduction({...d,intro}),diff});
  }
  return infoCache.get(d);
}
function difficulty(result,detailed=false){
  const source=result&&result.diff&&Number.isInteger(result.diff.level)?result.diff:(result&&Number.isInteger(result.level)?result:null);
  let d=compactDiff(source);
  if(!d)return '';
  // 单词水平小测完成后按个人校准平移星级（有界 ±0.7 星）；未测过时原样显示。
  if(typeof WordTest!=='undefined'&&WordTest.personalize){const p=WordTest.personalize(d);if(p&&Number.isInteger(p.level))d={level:p.level,score:+p.score||0,estimated:d.estimated,dims:d.dims}}
  const stars='★'.repeat(d.level)+'☆'.repeat(5-d.level);
  const detail=d.dims?`词汇 ${d.dims.vocabulary} · 句法 ${d.dims.syntax} · 篇章 ${d.dims.discourse}`:'';
  return `<span class="meta difficulty"${detail?` title="${esc(detail)}"`:''}>难度 <span class="stars" aria-label="${d.level} 星">${stars}</span> ${levelNames[d.level-1]}${d.score?` · ${d.score.toFixed(1)} 分`:''}${d.estimated?' · 预估':''}${detailed&&detail?` <span class="diffDims">${detail}</span>`:''}</span>`;
}
function lengthInfo(d){
  if(d.intake)return `合订本${d.intake.count?` · 已选 ${d.intake.count} 篇`:' · 待选篇'}`;
  if(d.split&&!d.text)return d.split.words?`${d.split.words} 词 · 约 ${Math.ceil(d.split.words/100)} 分钟`:`${d.split.chars||0} 字符`;
  const {n}=documentInfo(d);
  return n?`${n} 词 · 约 ${Math.ceil(n/100)} 分钟`:`${d.text.length} 字符`;
}
function metadata(d){return [esc(d.topic),lengthInfo(d)].filter(Boolean).join(' · ')}
function theme(){const root=document.documentElement;root.dataset.theme=prefs.theme;root.style.setProperty('--size',prefs.size+'px');root.style.setProperty('--lh',prefs.spacing);reader.classList.toggle('pages',prefs.mode==='page')}
function hide(){const translated=modal==='translation';lookupVersion++;scrim.hidden=true;modal='';translationSwipe=null;sheetStart=null;selected?.classList.remove('selected');selected=null;sheet.innerHTML='';if(translated&&current)syncParagraph();if(current)scheduleStudy()}
function show(name,content){if(current)studySaved(study.pause(Date.now()));modal=name;sheet.innerHTML=content;scrim.hidden=false;sheet.scrollTop=0;sheet.focus({preventScroll:true})}
function blank(symbol,title,description,action=''){return `<div class="blank">${icon(symbol)}<h3>${title}</h3><p>${description}</p>${action}</div>`}
const navItems=[['home','book','书架'],['discover','compass','发现'],['history','clock','历史'],['marks','mark','书签'],['words','words','生词本']];
function article(d,when=false){
  const h=history[d.id],art=d.art?`<img class="art ${d.art}" alt="" src="${d.art}.svg">`:`<div class="art">${icon('doc')}</div>`;
  const info=documentInfo(d),status=h?`已读 ${h.pct}%`:d.intake?(d.intake.count?'合订本':'待选篇'):info.estimated?'旧版保存':d.kind;
  const label=[d.source||Nasa.source(d.url),d.topic,status].filter(Boolean).map(esc).join(' · ');
  const body=`<div class="grow"><div class="label">${label}</div><div class="title clamp">${esc(d.title)}</div>${d.zh?`<div class="desc single">${esc(d.zh)}</div>`:''}<div class="intro clamp">${esc(info.intro)}</div>${difficulty(info)}<div class="meta">${when?fmt(h.time)+' · ':''}${lengthInfo(d)}</div>${h?`<div class="barline"><i style="width:${h.pct}%"></i></div>`:''}</div>`;
  const manage=d.kind==='精选'&&!when?'':ib('manage','more','管理文章',d.id);
  if(manageMode){
    const can=d.kind!=='精选',on=can&&manageSel.has(d.id),box=`<span class="pickBox${on?' on':''}" aria-hidden="true">${on?icon('check'):''}</span>`;
    return can?`<div class="article hasManage manageItem${on?' on':''}">${btn('managePick',box+art+body,'story',d.id)}</div>`:`<div class="article hasManage manageItem locked"><div class="story">${box}${art}${body}</div></div>`;
  }
  return `<div class="article${manage?' hasManage':''}">${btn('read',art+body,'story',d.id)}${manage}</div>`;
}
function hero(d){
  const h=history[d.id],art=d.art||'paper';
  const title=d.id==='river'?'A River<br>Needs Room':esc(d.title);
  const info=documentInfo(d);
  const inner=`<span class="caps">${h?'继续阅读 · '+h.pct+'%':'今日精读 · '+esc(d.topic)}</span><div><h2 class="clamp">${title}</h2>${d.zh?`<p class="sub clamp">${esc(d.zh)}</p>`:''}<p class="intro clamp">${esc(info.intro)}</p>${difficulty(info)}<p class="heroMeta">${metadata(d)}</p></div><span class="contrast">${h?'接着读':'开始阅读'} ${icon('arrow')}</span>`;
  return `<button class="hero ${art==='river'?'':'other'}" data-do="read" data-v="${esc(d.id)}" style="--art:url('${art}.svg')">${inner}</button>`;
}
function shelfList(){
  const list=knownDocs().slice().sort((a,b)=>(b.added||0)-(a.added||0)).filter(d=>(filter==='全部'||d.kind===filter)&&(!query||[d.title,d.zh,d.topic,d.source,documentInfo(d).intro,d.intro||'',d.text].join(' ').toLowerCase().includes(query.toLowerCase())));
  const featured=Object.keys(history).filter(id=>byId(id)).sort((a,b)=>history[b].time-history[a].time)[0]||'river';
  const showHero=!query&&filter==='全部'&&!manageMode;
  const wordInvite=showHero&&typeof WordTest!=='undefined'&&!WordTest.hasResult()&&!WordTest.introSeen()?`<div class="levelCard"><div class="grow"><strong>2 分钟单词小测</strong><p class="meta">四选一选词，校准你的阅读难度与选篇推荐。也可以先跳过。</p></div>${btn('wordTestIntro','开始小测','primary')}${btn('wordTestSkip','跳过','link')}</div>`:'';
  let result=list.filter(d=>!showHero||d.id!==featured);
  const canManage=result.some(d=>d.kind!=='精选')||manageMode;
  const empty=query?blank('search','没有匹配的文章','试试标题、主题或正文中的另一个词。'):filter==='导入'?blank('doc','从一篇自己的文章开始','支持 EPUB、DOCX、PPTX、PDF 和 TXT。文件只在本机解析。',btn('import','导入文档','primary')):blank('compass','还没有下载文章','到「发现」挑选文章，下载全文后就能离线精读。',btn('tab','发现文章','primary','discover'));
  return `${showHero?hero(byId(featured)):''}<div class="section"><h2 class="grow">${query?'搜索结果':'文章库'}</h2>${canManage?btn('manageToggle',manageMode?'完成':'管理','link'):''}${btn('search',icon('search')+(query?'更改搜索':'搜索'),'link')}</div><div class="pills">${['全部','精选','导入','下载'].map(f=>btn('filter',f,'pill '+(f===filter?'on':''),f)).join('')}${query?btn('clearSearch',esc(query.slice(0,12))+' ×','pill on'):''}</div>${wordInvite}${manageMode?manageBarHtml(result):''}${result.length?`<div class="articles">${result.map(d=>article(d)).join('')}</div>`:empty}<div class="shelfEnd">${btn('about',icon('info')+' 关于笺读','link')}</div>`;
}
function docBytes(d){
  if(!d)return 0;
  if(d.intake)return +d.intake.size||0;
  if(d.ebook)return +d.ebook.size||0;
  if(d.split)return Math.max(0,Math.round((+d.split.chars||0)*2));
  return Math.round(String(d.text||'').length*2);
}
function manageBarHtml(list){
  const pick=list.filter(d=>d.kind!=='精选');
  const sel=pick.filter(d=>manageSel.has(d.id));
  const bytes=sel.reduce((s,d)=>s+docBytes(d),0);
  return `<div class="manageBar"><div class="row"><strong class="grow">已选 ${sel.length} 篇${sel.length?` · 预计释放约 ${ebookSize(bytes)}`:''}</strong>${btn('manageAll','全选','link','1')}${btn('manageAll','取消全选','link','0')}</div><div class="row">${btn('manageDelete',icon('trash')+'删除所选','danger grow')}</div></div>`;
}
function render(keep=false){
  const scroll=keep?shelf.scrollTop:0;
  nav.innerHTML=navItems.map(([id,symbol,name])=>btn('tab',icon(symbol)+name,id===tab?'on':'',id)).join('');
  let top=`<h1 class="grow">${navItems.find(n=>n[0]===tab)[2]}</h1>`,body='';
  if(tab==='home'){
    top=`<div class="brand grow"><img src="icon.svg" alt=""><div><h1>笺读</h1><small>外刊英语精读</small></div></div>${btn('addPublication',icon('plus')+'添加外刊','primary')}`;
    body=`<section id="overview" aria-label="学习概览">${overview()}</section>`+shelfList();
  }else if(tab==='discover'){
    top=`<h1 class="grow">发现文章</h1>${btn('ebooks',icon('book')+'外刊杂志','link')}${btn('discoverRefresh',icon('sync')+'刷新','link')}`;
    body=discovery.body();
  }else if(tab==='history'){
    const items=knownDocs().filter(d=>history[d.id]).sort((a,b)=>history[b.id].time-history[a.id].time);
    body=items.length?`<p class="meta">阅读位置会自动保存，点开文章即可继续。</p><div class="articles">${items.map(d=>article(d,true)).join('')}</div>`:blank('clock','阅读历史还是空的','读过的文章和上次停下的位置会显示在这里。',btn('tab','去书架','primary','home'));
  }else if(tab==='marks'){
    const noted=marks.filter(m=>m.note).length;
    body=marks.length?`<p class="meta">${marks.length} 个书签${noted?` · ${noted} 条笔记`:''} · 点击原文跳转</p>`+marks.map(m=>{
      const label=`<span class="label">${esc(byId(m.id)?.title)} · ${m.pct}%${m.note?' · 有笔记':''}</span><span class="clamp">${esc(m.line)}</span>${m.note?`<span class="markNote">${esc(m.note)}</span>`:''}<small>${fmt(m.time)}</small>`;
      return `<div class="row marksRow"><div class="grow">${btn('jump',label,'entry',m.uid)}</div>${ib('noteMark','pen',m.note?'修改书签笔记':'添加书签笔记',m.uid,m.note?'filled':'')}${ib('unmark','trash','移除书签',m.uid)}</div>`;
    }).join(''):blank('mark','留住值得再读的句子','在阅读页轻点右上角的书签，或在查词面板收藏原句；之后还可以给书签写笔记。',btn('tab','去书架','primary','home'));
  }else{
    const due=words.filter(w=>w.due<=Date.now()).length;
    if(words.length)top+=btn('review',due?'复习 '+due+' 个':'全部复习','primary');
    body=words.length?`<p class="meta">共 ${words.length} 个词条 · 点击查看释义与原句</p>`+words.map(w=>btn('wordDetail',`<div class="row wide"><strong class="grow">${esc(w.key)}</strong><small>${w.due<=Date.now()?'待复习':fmt(w.due)+' 复习'}</small></div><span>${esc(w.mine||w.meaning)}</span><span class="clamp">${esc(w.sentence)}</span>`,'entry',w.uid)).join(''):blank('words','从一个单词开始','点按文章中的英文单词，查看释义后加入生词本。',btn('tab','去书架','primary','home'));
  }
  shelf.innerHTML=`<div class="wrap"><header class="mast">${top}</header>${body}</div>`;shelf.scrollTop=scroll;
}
// Both layouts use the same ordered text anchors, independent of the viewport and font.
function tokenize(text,d){
  let index=0;
  paragraphs=text.split(/\n+/).filter(s=>s.trim());
  return paragraphs.map((line,p)=>{
    let html='',last=0;
    function plain(s){return esc(s).replace(/[^\s&;<>]{24,}/gu,t=>t.match(/.{1,24}/gu).map(part=>`<span data-i="${index++}">${part}</span>`).join(''))}
    for(const m of line.matchAll(/[a-zA-Z]+(?:[’'][a-zA-Z]+)*/g)){
      html+=plain(line.slice(last,m.index));const raw=m[0],note=Object.prototype.hasOwnProperty.call(d.notes||{},raw.toLowerCase());
      html+=`<w data-i="${index++}"${note?' class="note"':''}>${esc(raw)}</w>`;last=m.index+raw.length;
    }
    html+=plain(line.slice(last));if(!html.includes('data-i='))html=`<span data-i="${index++}">${html}</span>`;
    const number=p<20?String.fromCodePoint(0x2460+p):String(p+1);
    // Use a generated label so sentence ranges, word lookups and bookmarks contain only the source text.
    const marker=`<button type="button" class="paraNumber${p>=20?' large':''}" data-do="paragraph" data-v="${p}" data-number="${number}" aria-label="选择第 ${p+1} 段，查看整段译文" aria-pressed="false"></button>`;
    return `<p data-p="${p}">${marker}${html}</p>`;
  }).join('');
}
function clearParagraph(){
  if(!chosen)return;
  chosen.button.setAttribute('aria-pressed','false');chosen.button.parentElement?.classList.remove('chosenParagraph');chosen=null;
}
function syncParagraph(){
  const label=$('#readingLabel');if(!current)return;
  label.textContent=current.topic;
  if(isPaged()){
    const t=track.getBoundingClientRect();
    const visible=el=>Array.from(el.getClientRects()).some(r=>r.right>t.left&&r.left<t.right&&r.top<t.bottom&&r.bottom>t.top);
    // A paragraph can have one rectangle per column. Keep an open translation
    // alive during reflow, then recheck its selection when the sheet closes.
    if(chosen&&modal!=='translation'&&!visible(chosen.button.parentElement))clearParagraph();
    if(chosen){
      label.innerHTML=btn('paragraphStatus',`第 ${chosen.p+1} 段 · 上滑翻译`,'link',chosen.p,`取消选择第 ${chosen.p+1} 段`);
    }else if(pageNo>0){
      const paragraph=wordIndex[anchor()]?.closest('[data-p]'),marker=paragraph?.querySelector('.paraNumber');
      if(marker&&visible(paragraph)&&!visible(marker)){
        label.innerHTML=btn('paragraphStatus',`第 ${+marker.dataset.v+1} 段 · 接上页`,'link',marker.dataset.v,'选择上页延续的段落，上滑查看译文');
      }
    }
    return;
  }
  if(chosen&&chosen.doc===current){
    label.innerHTML=btn('paragraphStatus',`第 ${chosen.p+1} 段 · 左右滑动翻译`,'link',chosen.p,`取消选择第 ${chosen.p+1} 段`);
  }
}
function chooseParagraph(control){
  const p=+control.dataset.v;
  const button=control.dataset.do==='paragraph'?control:flow.querySelector(`.paraNumber[data-v="${p}"]`);
  if(!current||!button||!paragraphs[p])return;
  const same=chosen?.button===button;clearParagraph();
  if(same){syncParagraph();toast('');return}
  chosen={doc:current,p,button};button.setAttribute('aria-pressed','true');button.parentElement.classList.add('chosenParagraph');
  syncParagraph();toast(isPaged()?`已选第 ${p+1} 段 · 上滑查看译文`:`已选第 ${p+1} 段 · 左右滑动查看译文`,1800);
}
function openTranslation(direction=null){
  if(!chosen||chosen.doc!==current)return;
  translationSwipe=isPaged()?null:(direction==='left'||direction==='right'?direction:null);
  return translateParagraph();
}
async function translateParagraph(download=false){
  if(!chosen||chosen.doc!==current)return;
  const selection=chosen,{doc,p}=selection,original=paragraphs[p],version=++lookupVersion;
  const paged=isPaged(),expectedSwipe=translationSwipe;
  const valid=()=>current===doc&&chosen===selection&&version===lookupVersion&&modal==='translation'&&isPaged()===paged&&translationSwipe===expectedSwipe;
  const renderTranslation=body=>show('translation',head(`第 ${p+1} 段 · 整段翻译`)+body+`<blockquote class="quote translationSource" lang="en">${esc(original)}</blockquote>`);
  const preset=(doc.translations||storyTranslations[doc.id])?.[p];
  toast('');
  if(preset)return renderTranslation(`<p class="translationText">${esc(preset)}</p>`);
  if(!/[a-z]/i.test(original))return renderTranslation('<p class="sheetText">这段没有可翻译的英文。</p>');
  renderTranslation(`<p role="status" class="sheetText">${download?'正在下载英中模型，请稍候…':'正在本机翻译整段…'}</p>`);
  try{
    const text=await Translation.translate(original,download,valid);
    if(valid())renderTranslation(`<p class="translationText">${esc(text)}</p><small>设备翻译 · Google ML Kit</small>`);
  }catch(e){
    if(!valid())return;
    if(e.message==='model'||e.message==='download'){
      renderTranslation(`<p class="sheetText">${e.message==='download'?'模型下载未完成，请连接 Wi-Fi 后检查网络和可用空间。':''}首次使用需要联网下载 Google ML Kit 英中模型，请连接 Wi-Fi。正文在本机翻译，模型就绪后可离线使用。</p>`+btn('translateDownload','下载模型并翻译','primary wide'));
    }else{
      renderTranslation(`<p class="sheetText">${e.message==='unavailable'?'请在笺读 Android 应用中使用设备翻译。':'翻译未完成，请重试或检查设备模型是否可用。'}</p>`+btn('translateRetry','重试','secondary wide'));
    }
  }
}
function tokenizeRichText(text,ref,d){
  const frag=document.createDocumentFragment();
  function plain(s){
    let pos=0;
    for(const m of s.matchAll(/[^\s&;<>]{24,}/gu)){
      if(m.index>pos)frag.append(s.slice(pos,m.index));
      for(const part of m[0].match(/.{1,24}/gu)||[m[0]]){const span=document.createElement('span');span.dataset.i=String(ref.i++);span.textContent=part;frag.append(span)}
      pos=m.index+m[0].length;
    }
    if(pos<s.length)frag.append(s.slice(pos));
  }
  let last=0;
  for(const m of text.matchAll(/[a-zA-Z]+(?:[’'][a-zA-Z]+)*/g)){
    plain(text.slice(last,m.index));
    const raw=m[0],note=Object.prototype.hasOwnProperty.call(d.notes||{},raw.toLowerCase());
    const w=document.createElement('w');w.dataset.i=String(ref.i++);if(note)w.className='note';w.textContent=raw;frag.append(w);
    last=m.index+raw.length;
  }
  plain(text.slice(last));
  return frag;
}
function renderRichArticle(article,d,urls){
  const host=document.createElement('article');host.className='richArticle';host.lang='en';
  host.innerHTML=swapAssets(article.html||'',urls);
  guardRich(host);
  // Publisher font/colour overrides must not break user font-size, line-height or night theme.
  for(const el of host.querySelectorAll('[style]')){
    const st=el.style;
    for(const key of ['font-size','line-height','font-family','color','background','background-color'])st.removeProperty(key);
    if(st.length)el.setAttribute('style',st.cssText);else el.removeAttribute('style');
  }
  for(const el of host.querySelectorAll('[color],[face],[size],[bgcolor]'))for(const key of ['color','face','size','bgcolor'])el.removeAttribute(key);
  const ref={i:0};
  const walker=document.createTreeWalker(host,NodeFilter.SHOW_TEXT,{acceptNode(n){
    if(!n.nodeValue.trim())return NodeFilter.FILTER_REJECT;
    if(n.parentElement?.closest('a,button,select,textarea'))return NodeFilter.FILTER_REJECT;
    return NodeFilter.FILTER_ACCEPT;
  }});
  const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
  for(const node of nodes)node.replaceWith(tokenizeRichText(node.nodeValue,ref,d));
  // Bare text runs outside <p>/<li>/headings still need a non-overlapping [data-p] container.
  const SEL='p,h1,h2,h3,h4,h5,h6,li,figcaption',BLOCK='p,div,section,article,blockquote,td,th,dd,dt,caption,header,footer';
  const textNodes=(function*(root){const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;while(n=walker.nextNode())yield n})(host);
  for(const t of textNodes){
    if(!t.nodeValue.trim()||t.parentElement.closest(SEL)||t.parentElement.dataset.richWrap)continue;
    const box=t.parentElement.closest(BLOCK);
    if(box&&host.contains(box)&&!box.closest(SEL)&&!box.querySelector(SEL)){box.dataset.loose='1';continue}
    const isBreak=n=>n.nodeType===1&&n.matches(SEL+','+BLOCK);
    let start=t;while(start.previousSibling&&!isBreak(start.previousSibling))start=start.previousSibling;
    let end=t;while(end.nextSibling&&!isBreak(end.nextSibling))end=end.nextSibling;
    const p=document.createElement('p');p.dataset.richWrap='1';
    start.parentNode.insertBefore(p,start);
    for(let n=start;n;){const next=n===end?null:n.nextSibling;p.appendChild(n);if(n===end)break;n=next}
  }
  for(const el of host.querySelectorAll('[data-rich-wrap]'))delete el.dataset.richWrap;
  const found=[...host.querySelectorAll(SEL),...host.querySelectorAll('[data-loose]')].filter(el=>el.textContent.trim());
  found.sort((a,b)=>a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1);
  paragraphs=[];
  found.forEach((block,p)=>{
    const number=p<20?String.fromCodePoint(0x2460+p):String(p+1);
    const marker=document.createElement('button');marker.type='button';marker.className='paraNumber'+(p>=20?' large':'');marker.dataset.do='paragraph';marker.dataset.v=String(p);marker.dataset.number=number;marker.setAttribute('aria-label',`选择第 ${p+1} 段，查看整段译文`);marker.setAttribute('aria-pressed','false');
    delete block.dataset.loose;
    block.dataset.p=String(p);block.prepend(marker);
    if(!block.querySelector('[data-i]')){const sp=document.createElement('span');sp.dataset.i=String(ref.i++);sp.textContent='';block.appendChild(sp)}
    paragraphs.push(block.textContent);
  });
  for(const img of host.querySelectorAll('img'))img.setAttribute('decoding','async');
  host.addEventListener('error',e=>{if(e.target?.localName==='img')e.target.remove()},true);
  return host;
}
function followRichLink(a){
  const href=(a.getAttribute('href')||'').trim();
  if(!href)return;
  if(href.startsWith('#')){
    let id='';try{id=decodeURIComponent(href.slice(1))}catch(e){id=href.slice(1)}
    if(!id)return toast('未找到对应的注释或段落。');
    const byIdEl=typeof CSS!=='undefined'&&CSS.escape?flow.querySelector('#'+CSS.escape(id)):Array.from(flow.querySelectorAll('.richArticle [id]')).find(el=>el.id===id);
    const target=byIdEl&&byIdEl.closest('.richArticle')?byIdEl:null;
    if(!target)return toast('未找到对应的注释或段落。');
    const r=target.getBoundingClientRect(),t=track.getBoundingClientRect();
    if(isPaged())movePage(Math.floor((r.left-t.left)/Math.max(1,t.width)));
    else track.scrollTop=Math.max(0,track.scrollTop+r.top-t.top-12);
    position=anchor();capture();return;
  }
  const link=/^https?:/i.test(href)?Nasa.permalink(href):'';
  if(!link)return toast('仅支持打开已收录来源的原文链接。');
  const node=document.createElement('a');node.href=link;node.rel='noopener noreferrer';if(!navigator.userAgent.includes('JianDu/'))node.target='_blank';node.click();
}
function openDocObject(d,at,article){
  if(current){capture();studySaved(study.pause());if(current._assetUrls)for(const u of current._assetUrls)URL.revokeObjectURL(u)}
  clearParagraph();start=null;ignoreClick=0;
  hide();if(!current)readingScroll=shelf.scrollTop;current=d;lib.hidden=true;reader.hidden=false;theme();
  bar.innerHTML=ib('back','back','返回')+`<div id="readingLabel" class="grow single"></div>`+ib('contents','list','段落与书签')+ib('bookmark','mark','添加书签')+btn('settings','Aa','icon aa','','阅读设置');
  const external=Nasa.permalink(d.url),source=d.source||(external?Nasa.source(external):d.kind==='精选'?'笺读原创':'本地文档');
  foot.innerHTML=ib('prev','prev','上一页')+btn('progress','<div class="meta" id="percent"></div><div class="barline"><i id="line"></i></div>','meter','','跳转进度')+ib('next','next','下一页')+(d.quiz?btn('quiz',icon('pen')+'练习','quizLink'):external?btn('source',icon('open')+'原文','quizLink'):'');
  const lead=`<div class="lead"><div class="topic">${esc(d.topic)} · ${esc(source)}${d.date?' · '+fmt(d.date):''}</div><h1>${esc(d.title)}</h1>${d.zh?`<div class="zh">${esc(d.zh)}</div>`:''}<div class="meta">${metadata(d)}${d.notes?' · 点虚线词看注释':' · 点词查义'}</div></div>`;
  const ending=`<div class="ending"><p class="muted">— 全文完 —</p>${d.quiz?btn('quiz','做 2 道阅读题 '+icon('arrow'),'primary'):external?btn('source','查看原文','secondary'):''} ${btn('finish','完成阅读','secondary')}</div>`;
  if(article){
    const urls=[];
    for(const a of article.assets||[]){try{urls.push(URL.createObjectURL(new Blob([a.bytes],{type:a.type||'application/octet-stream'})))}catch(e){urls.push('')}}
    d._assetUrls=urls;
    flow.innerHTML=lead;
    flow.appendChild(renderRichArticle(article,d,urls));
    flow.insertAdjacentHTML('beforeend',ending);
  }else{
    flow.innerHTML=lead+tokenize(d.text,d)+ending;
  }
  wordIndex=Array.from(flow.querySelectorAll('[data-i]'));english=wordIndex.filter(el=>el.localName==='w');
  restore(at);
}
async function openDoc(id,at=null){
  const seq=++openSeq;
  const d=byId(id);if(!d)return toast('这篇文章已不在书架中。');
  if(d.intake)return openIntake(d.intake.bookId||d.id);
  if(!d.split)return openDocObject(d,at,null);
  let article=null;
  try{article=await splitArticle(d.id)}
  catch(e){return toast(e?.message||'读取拆分内容失败',4000)}
  if(seq!==openSeq)return;
  if(!article)return toast('这篇内容已不在本机，请重新拆分。');
  if(!article.html&&article.text)return openDocObject({...d,text:article.text},at,null);
  return openDocObject(d,at,article);
}
function isPaged(){return prefs.mode==='page'}
function rectAt(i){const node=wordIndex[clamp(i,0,wordIndex.length-1)];return node?.getClientRects()[0]||node?.getBoundingClientRect()||flow.getBoundingClientRect()}
function anchor(){
  if((isPaged()?pageNo===0:track.scrollTop<=2)||!wordIndex.length)return -1;
  const t=track.getBoundingClientRect(),horizontal=isPaged();let low=0,high=wordIndex.length;
  while(low<high){const mid=(low+high)>>1,rect=rectAt(mid);if(horizontal?rect.right<=t.left+1:rect.top<t.top-2)low=mid+1;else high=mid}
  return Math.min(low,wordIndex.length-1);
}
function measure(){
  seenWidth=track.clientWidth;seenHeight=track.clientHeight;
  pages=isPaged()?Math.max(1,Math.round(track.scrollWidth/Math.max(1,seenWidth))):1;
}
function movePage(n){pageNo=clamp(n,0,pages-1);track.scrollLeft=pageNo*track.clientWidth}
function goToEnd(){if(isPaged())movePage(pages-1);else track.scrollTop=track.scrollHeight}
function restore(at=null){
  if(!current)return;
  cancelAnimationFrame(saveFrame);
  track.scrollLeft=track.scrollTop=0;pageNo=0;measure();
  if(!seenWidth||!seenHeight)return;
  // An explicit bookmark or paragraph jump takes precedence over reading history.
  const saved=at===null?history[current.id]:null;
  position=clamp(at??saved?.at??-1,-1,wordIndex.length-1);
  const sameLayout=saved&&saved.mode===prefs.mode&&saved.size===prefs.size&&saved.spacing===prefs.spacing
    &&saved.viewWidth===seenWidth&&saved.viewHeight===seenHeight;
  if(saved?.done)goToEnd();
  else if(sameLayout&&Number.isFinite(saved.offset)){
    if(isPaged())movePage(saved.offset);else track.scrollTop=saved.offset;
  }else if(position>=0){
    const r=rectAt(position),t=track.getBoundingClientRect();
    if(isPaged())movePage(Math.floor((r.left-t.left)/Math.max(1,t.width)));
    else track.scrollTop=Math.max(0,r.top-t.top-9);
  }
  if(at!==null&&position>=0){const w=wordIndex[position];w.classList.add('found');setTimeout(()=>w.classList.remove('found'),2500)}
  savePosition(saved?.done);syncParagraph();observeStudy();
}
// Store the exact pixel offset or page for this layout, plus a text anchor for reflow.
function offset(){return isPaged()?pageNo:track.scrollTop}
function savePosition(completed=false){
  const value=offset(),max=isPaged()?pages-1:track.scrollHeight-seenHeight;
  const end=max-value<1; // scrollTop may be fractional, unlike scrollHeight and clientHeight.
  percent=completed||(max>0&&end)?100:clamp(Math.round(value*100/Math.max(1,max)),0,99);
  $('#percent').textContent=(isPaged()?`${pageNo+1} / ${pages} 页`:'纵向滚动')+' · '+percent+'%';$('#line').style.width=percent+'%';
  $('[data-do="prev"]').disabled=isPaged()?pageNo===0:track.scrollTop<=1;
  $('[data-do="next"]').disabled=end;paintBookmark();
  history[current.id]={at:position,pct:percent,time:Date.now(),done:percent===100,offset:value,
    viewWidth:seenWidth,viewHeight:seenHeight,mode:prefs.mode,size:prefs.size,spacing:prefs.spacing};
  save('history',history);
}
function capture(completed=false){
  // Back and pause can precede both the scroll event and its scheduled frame.
  cancelAnimationFrame(saveFrame);
  if(!current)return;
  if(completed){measure();goToEnd()}
  if(!seenWidth||!seenHeight||!track.clientWidth||!track.clientHeight)return;
  if(!completed&&(seenWidth!==track.clientWidth||seenHeight!==track.clientHeight)){
    // A resize can arrive before a pending scroll event. Avoid treating layout clamping as a user scroll.
    const previous=history[current.id]?.offset;
    if(isPaged()||previous===track.scrollTop||previous>=track.scrollHeight-track.clientHeight&&track.scrollTop>=track.scrollHeight-track.clientHeight-1)return;
    measure();
  }
  if(!completed&&offset()===history[current.id]?.offset)return;
  position=anchor();savePosition(completed);
  // Restoring a finished article never counts as another completion.
  observeStudy(completed||percent===100);
  if(isPaged())syncParagraph();
}
function step(delta){
  if(!current)return;
  if(isPaged())movePage(pageNo+delta);else track.scrollTop+=delta*Math.max(40,track.clientHeight-prefs.size*prefs.spacing*1.4);
  capture();
}
track.addEventListener('scroll',()=>{
  if(!current||isPaged())return;
  cancelAnimationFrame(saveFrame);saveFrame=requestAnimationFrame(()=>capture());
},{passive:true});
new ResizeObserver(()=>{if(!current||!track.clientWidth||!track.clientHeight)return;if(seenWidth!==track.clientWidth||seenHeight!==track.clientHeight){capture();restore()}}).observe(track);
let start=null,ignoreClick=0;
reader.addEventListener('touchstart',e=>{
  const t=e.touches[0],status=e.target.closest('[data-do="paragraphStatus"]');
  start=current&&!modal&&e.touches.length===1&&(status||track.contains(e.target))&&(isPaged()||chosen)?
    {x:t.clientX,y:t.clientY,id:t.identifier,selection:chosen,status,direction:'',peak:0}:null;
},{passive:true});
// Lock on the first deliberate movement. A turn or a substantial reversal
// cannot become a tap, a different gesture or a second action on release.
function movement(g,t){
  const dx=t.clientX-g.x,dy=t.clientY-g.y,x=Math.abs(dx),y=Math.abs(dy);
  if(!g.direction&&Math.max(x,y)>=16){
    if(x>y*1.2)g.direction=dx>0?'right':'left';
    else if(y>x*1.4)g.direction=dy>0?'down':'up';
    else g.direction='cancel';
  }
  if(!g.direction||g.direction==='cancel')return 0;
  const vertical=g.direction==='down'||g.direction==='up';
  const distance=vertical?(g.direction==='down'?dy:-dy):(g.direction==='left'?-dx:dx);
  g.peak=Math.max(g.peak,distance);
  if(g.peak-distance>24||(vertical?x>y:y>x))g.direction='cancel';
  return g.direction==='cancel'?0:distance;
}
reader.addEventListener('touchmove',e=>{
  if(!start)return;
  if(e.touches.length!==1||e.touches[0].identifier!==start.id){start=null;return}
  movement(start,e.touches[0]);
},{passive:true});
reader.addEventListener('touchend',e=>{
  const gesture=start;start=null;
  if(!gesture||!current||modal||e.touches.length)return;
  const t=e.changedTouches[0];if(t.identifier!==gesture.id)return;
  const distance=movement(gesture,t),direction=gesture.direction;
  const marker=gesture.status||e.target.closest('.paraNumber');
  if(!direction){
    if(marker){if(e.cancelable)e.preventDefault();chooseParagraph(marker)}
    return;
  }
  if(gesture.status){if(e.cancelable)e.preventDefault();return}
  if(isPaged()){
    // Horizontal swipes turn pages; a vertical up-swipe opens the selected
    // paragraph's translation. Swipe down is reserved for closing the sheet.
    if(e.cancelable)e.preventDefault();
    ignoreClick=Date.now()+280;
    if(direction==='up'){
      if(distance>52&&distance>Math.abs(t.clientX-gesture.x)*1.4&&chosen&&chosen===gesture.selection)openTranslation();
    }else if(direction==='left'||direction==='right'){
      if(distance>38&&distance>Math.abs(t.clientY-gesture.y)*1.2)step(direction==='right'?-1:1);
    }
    return;
  }
  // Vertical scrolling keeps native behavior. Horizontal swipes are handled
  // only while a paragraph is selected or the translation sheet is open.
  if(direction==='left'||direction==='right'){
    if(e.cancelable)e.preventDefault();
    ignoreClick=Date.now()+280;
    if(distance>52&&distance>Math.abs(t.clientY-gesture.y)*1.2&&chosen&&chosen===gesture.selection)openTranslation(direction);
  }
},{passive:false});
reader.addEventListener('touchcancel',()=>start=null,{passive:true});
// The translation sheet closes with the inverse gesture: down in paged mode,
// or the opposite horizontal swipe in scroll mode.
function sheetMovement(g,t){
  const dx=t.clientX-g.x,dy=t.clientY-g.y,x=Math.abs(dx),y=Math.abs(dy);
  if(!g.direction&&Math.max(x,y)>=16){
    if(isPaged()){
      if(y>x*1.4)g.direction=dy>0?'down':'up';else g.direction='cancel';
    }else{
      if(x>y*1.2)g.direction=dx>0?'right':'left';else g.direction='cancel';
    }
  }
  if(!g.direction||g.direction==='cancel')return 0;
  const vertical=g.direction==='down'||g.direction==='up';
  const distance=vertical?(g.direction==='down'?dy:-dy):(g.direction==='left'?-dx:dx);
  g.peak=Math.max(g.peak,distance);
  if(g.peak-distance>24||(vertical?x>y:y>x))g.direction='cancel';
  return g.direction==='cancel'?0:distance;
}
function sheetCloseDirection(){return translationSwipe==='left'?'right':translationSwipe==='right'?'left':null}
function sheetCloses(direction){return isPaged()?direction==='down':(direction==='left'||direction==='right')&&direction===sheetCloseDirection()}
scrim.addEventListener('touchstart',e=>{
  if(modal!=='translation'||e.touches.length!==1){sheetStart=null;return}
  // In paged mode, start dragging down only when the sheet is already at its top.
  if(isPaged()&&sheet.contains(e.target)&&sheet.scrollTop>0){sheetStart=null;return}
  const t=e.touches[0];
  sheetStart={x:t.clientX,y:t.clientY,id:t.identifier,direction:'',peak:0};
},{passive:true});
scrim.addEventListener('touchmove',e=>{
  if(!sheetStart)return;
  if(e.touches.length!==1||e.touches[0].identifier!==sheetStart.id){sheetStart=null;return}
  const distance=sheetMovement(sheetStart,e.touches[0]);
  if(distance&&sheetCloses(sheetStart.direction)&&e.cancelable)e.preventDefault();
},{passive:false});
scrim.addEventListener('touchend',e=>{
  const gesture=sheetStart;sheetStart=null;
  if(!gesture||modal!=='translation'||e.touches.length)return;
  const t=e.changedTouches[0];if(t.identifier!==gesture.id)return;
  const distance=sheetMovement(gesture,t),direction=gesture.direction;
  if(!direction||!sheetCloses(direction))return;
  const cross=isPaged()?Math.abs(t.clientX-gesture.x)*1.4:Math.abs(t.clientY-gesture.y)*1.2;
  if(distance<=52||distance<=cross)return;
  if(e.cancelable)e.preventDefault();
  ignoreClick=Date.now()+280;
  hide();
},{passive:false});
scrim.addEventListener('touchcancel',()=>sheetStart=null,{passive:true});
function exitReader(forceDone=false){
  if(!current)return;
  capture(forceDone);studySaved(study.pause());clearParagraph();start=null;if(current._assetUrls){for(const u of current._assetUrls)URL.revokeObjectURL(u);delete current._assetUrls}current=null;hide();
  wordIndex=[];english=[];paragraphs=[];flow.replaceChildren();reader.hidden=true;lib.hidden=false;render();shelf.scrollTop=readingScroll;
}
function back(){if(!scrim.hidden){const was=modal;hide();if(was==='wordtest'&&typeof WordTest!=='undefined'&&typeof WordTest.hasProgress==='function'&&WordTest.hasProgress())toast('已退出小测，进度已保留；可在首页「学习概览」或「阅读设置」继续。',4200);return true}if(current){exitReader();return true}if(tab==='discover'&&discovery.cancelPick())return true;if(tab!=='home'||query||filter!=='全部'){tab='home';filter='全部';query='';render();return true}return false}
function suspend(){capture();start=null;sheetStart=null;studySaved(study.pause())}
function resume(){if(current)observeStudy();else refreshOverview()}
window.jianduBack=back;
window.jianduSave=()=>{suspend();paused=true};
window.jianduResume=()=>{paused=false;resume()};
window.addEventListener('pagehide',suspend);window.addEventListener('pageshow',resume);
document.addEventListener('visibilitychange',()=>document.hidden?suspend():resume());
function currentMark(){return marks.find(m=>m.id===current.id&&m.at===position)}
function paintBookmark(){if(!current)return;const b=$('[data-do="bookmark"]'),on=!!currentMark();b.classList.toggle('active',on);b.setAttribute('aria-label',on?'移除书签':'添加书签')}
function sentenceOf(w){
  if(!w)return {sentence:current.title,before:''};
  const p=w.closest('[data-p]');if(!p)return {sentence:current.title,before:''};
  const range=document.createRange();range.selectNodeContents(p);range.setEndBefore(w);
  const pre=range.toString(),after=p.textContent.slice(pre.length+w.textContent.length),before=pre.split(/(?<=[.!?。？！])\s+/).pop().slice(-200),tail=after.split(/(?<=[.!?。？！])\s+/)[0].slice(0,240);
  return {sentence:(before+w.textContent+tail).trim(),before};
}
function bookmark(at){
  const existing=marks.find(m=>m.id===current.id&&m.at===at);
  if(existing)marks.splice(marks.indexOf(existing),1);
  else marks.unshift({id:current.id,at,pct:percent,time:Date.now(),line:sentenceOf(wordIndex[Math.max(0,at)]).sentence,uid:uid()});
  save('marks',marks);paintBookmark();toast(existing?'书签已移除':'已收藏到书签');
}
function settings(){
  const group=(label,html)=>`<div class="block"><span class="label">${label}</span><div class="segment">${html}</div></div>`;
  const options=(key,list)=>list.map(([v,text])=>btn('pref',text,String(prefs[key])===String(v)?'on':'',key+':'+v)).join('');
  show('settings',head('阅读设置')+group('翻页方式',options('mode',[['scroll','上下滚动'],['page','左右翻页']]))+group('正文字号',btn('size','A−','zoom','-1','缩小字号')+`<span class="value">${prefs.size}</span>`+btn('size','A+','zoom','1','放大字号'))+group('行距',options('spacing',[[1.48,'紧凑'],[1.76,'标准'],[2.02,'宽松']]))+group('纸张',options('theme',[['light','暖白'],['sepia','羊皮纸'],['night','夜间']]))+wordTestSettings()+btn('backup',icon('download')+'数据备份与迁移','secondary wide')+btn('close','完成','primary wide'));
}
function contents(){
  const ms=marks.filter(m=>m.id===current.id),lines=Array.from(flow.querySelectorAll('[data-p]')),skip=Math.max(1,Math.ceil(lines.length/100));
  const links=lines.filter((_,i)=>i%skip===0).map(p=>btn('toAnchor',`<span class="label">第 ${Number(p.dataset.p)+1} 段</span><span class="clamp">${esc(p.textContent.slice(0,110))}</span>`,'entry',p.querySelector('[data-i]')?.dataset.i??-1)).join('');
  const markNotes=ms.map(m=>`<div class="row marksRow"><div class="grow">${btn('jump',`<span class="label">${m.pct}%${m.note?' · 有笔记':''}</span><span class="clamp">${esc(m.line)}</span>${m.note?`<span class="markNote">${esc(m.note)}</span>`:''}`,'entry',m.uid)}</div>${ib('noteMark','pen',m.note?'修改书签笔记':'添加书签笔记',m.uid,m.note?'filled':'')}</div>`).join('');
  show('contents',head('段落与书签')+btn('toAnchor','回到开头','secondary wide',-1)+(ms.length?'<div class="section"><h3>本篇书签</h3></div>'+markNotes:'')+`<div class="section"><h3>全文 ${lines.length} 段</h3>${skip>1?`<small>每 ${skip} 段一个入口</small>`:''}</div>`+links);
}
async function lookup(w){
  if(!current||Date.now()<ignoreClick||!getSelection().isCollapsed)return;
  hide();const version=lookupVersion,d=current;selected=w;selected.classList.add('selected');
  const {sentence,before}=sentenceOf(w);const raw=w.textContent;
  try{const result=await Dictionary.lookup(raw,sentence,before,d.notes);if(version!==lookupVersion||current!==d)return;
    record={...result,id:d.id,at:+w.dataset.i,uid:uid(),due:Date.now(),level:0};
    record=words.find(r=>r.key===result.key&&r.sentence===sentence&&r.id===d.id)||record;
    try{if(typeof WordTest!=='undefined'&&WordTest.recordLookup)WordTest.recordLookup(result.key)}catch(e){}
    wordPanel();
  }catch(e){hide();toast(e.message)}
}
function wordPanel(){
  const w=record,saved=words.some(x=>x.uid===w.uid),reading=!!current,marked=reading&&marks.some(m=>m.id===w.id&&m.at===w.at);
  show('word',head(w.key,true)+`<div class="lookupHead">${w.sound?`<span class="sound">/${esc(w.sound)}/</span> `:''}<small>${[w.lemma!==w.key?'原形 '+esc(w.lemma):'',esc(w.parts)].filter(Boolean).join(' · ')}</small></div><div class="sense"><div class="label">语境义 · ${esc(w.source)}</div><strong>${esc(w.meaning)}</strong><p class="meta">${esc(w.why)}</p></div><div class="block"><span class="label">词典义 · ECDICT</span><p class="gloss">${esc(w.gloss||'暂无离线释义')}</p></div><blockquote class="quote">${esc(w.sentence)}</blockquote>`+(w.mine?`<p class="after">我的笔记　${esc(w.mine)}</p>`:'')+`<div class="row">${btn('toggleWord',icon(saved?'check':'plus')+(saved?'已加入生词本':'加入生词本'),'primary grow')}${reading?ib('markWord',marked?'check':'mark',marked?'移除原句书签':'收藏原句','',marked?'filled':''):byId(w.id)?ib('wordJump','book','回到原文'):''}${ib('note','pen','写笔记')}</div>`);
}
function quiz(q=0,answer=-1){
  const id=current.id,[question,choices,correct,explain]=current.quiz[q],done=answer>=0;
  if(done){scores[id]??={};scores[id][q]=answer;save('scores',scores)}
  const choicesHtml=choices.map((text,i)=>`<button class="answer ${done ? (i===correct?'good':i===answer?'bad':'') : ''}" data-do="answer" data-v="${q},${i}" ${done?'disabled':''}><b>${'ABCD'[i]}</b>${esc(text)}</button>`).join('');
  const total=current.quiz.filter((item,i)=>scores[id]?.[i]===item[2]).length;
  show('quiz',head(`阅读理解　${q+1} / ${current.quiz.length}`)+`<h3 class="quizQ">${esc(question)}</h3><div class="answers">${choicesHtml}</div>`+(done?`<div class="sense"><div class="label">${answer===correct?'回答正确':'正确答案为 '+('ABCD'[correct])}</div><p class="after">${esc(explain)}</p></div>`+(q+1<current.quiz.length?btn('quiz','下一题 '+icon('arrow'),'primary wide',q+1):`<div class="row">${btn('retry','再练一次','secondary')}${btn('close',`答对 ${total} / ${current.quiz.length} · 回到原文`,'primary grow')}</div>`):'<p class="meta">选一项查看解析，进度自动保存。</p>'));
}
function review(reveal=false){
  const w=words.find(r=>r.uid===reviewIds[reviewAt]);
  if(!w){show('result',head('本轮完成')+`<p class="sheetText">已复习 ${reviewAt} 个词。生词本会根据每次的熟悉程度安排下一次复习。</p>`+btn('close','完成','primary wide'));render(true);return}
  show('review',head(`生词复习　${reviewAt+1} / ${reviewIds.length}`)+`<h2 class="review">${esc(w.key)}</h2><blockquote class="quote">${esc(w.sentence)}</blockquote>`+(reveal?`<div class="sense"><strong>${esc(w.mine||w.meaning)}</strong><p class="meta">${esc(w.why)}</p></div><div class="row">${btn('rate','还不熟','secondary grow',0)}${btn('rate','记住了','primary grow',1)}</div>`:btn('reveal','显示释义','primary wide')));
}
async function importFile(input){
  if(!input||busy)return;busy=true;hide();toast('正在提取正文…',0);
  try{
    const name=input.name||'',lower=name.toLowerCase(),type=input.type||'';
    if(lower.endsWith('.epub')||type==='application/epub+zip'){
      const bytes=new Uint8Array(await input.arrayBuffer());
      if(bytes.length>20*1024*1024)throw new Error('文件超过 20 MB，暂不支持导入。');
      if(typeof Splitter==='undefined'||typeof Splitter.indexEpub!=='function')throw new Error('EPUB 解析组件未加载，请更新应用后重试。');
      const alias='intake-import:'+name+':'+bytes.length;
      const old=docs.find(d=>d.aliases?.includes(alias));
      if(old&&old.intake){toast('这份文档已在选篇预览中');await openIntakePreview(old.id);return}
      toast('正在解析 EPUB 目录…',0);
      const index=Splitter.indexEpub(bytes);
      const articles=(index.articles||[]).filter(a=>a&&(a.text||'').trim());
      if(!articles.length)throw new Error('这本电子书没有可提取的文字。');
      const totalChars=articles.reduce((s,a)=>s+(+a.chars||(a.text||'').length),0);
      if(totalChars>650000)throw new Error('文件正文超过 65 万字符，暂不支持导入。');
      const applied=await intakePreviews(articles);
      const title=(index.title||name.replace(/\.epub$/i,'')||'未命名文档').slice(0,220);
      const id='intake-'+uid();
      const doc={id,title,kind:'导入',topic:'导入',source:'本地文档',url:'',aliases:[alias],text:'',full:false,added:Date.now(),date:0,intake:{bookId:id,count:0,size:bytes.length,format:'epub',origin:'import'}};
      const book={id,title,format:'epub',origin:'import',previews:applied.previews,selected:[],recommended:applied.recommended,updated:Date.now()};
      await intakePersist(doc,book,{bytes,name,format:'epub'});
      docs.unshift(doc);
      tab='home';filter='导入';query='';if(!current)render();
      toast('已解析目录，请选择要加入书架的篇目',2600);
      await openIntakePreview(id);
      return;
    }
    if(lower.endsWith('.pdf')||type==='application/pdf'){
      if(typeof PdfSplit==='undefined')throw new Error('PDF 解析组件未加载，请更新应用后重试。');
      const bytes=new Uint8Array(await input.arrayBuffer());
      if(bytes.length>20*1024*1024)throw new Error('文件超过 20 MB，暂不支持导入。');
      const alias='intake-import:'+name+':'+bytes.length;
      const old=docs.find(d=>d.aliases?.includes(alias));
      if(old&&old.intake){toast('这份文档已在选篇预览中');await openIntakePreview(old.id);return}
      toast('正在解析 PDF 大纲目录…',0);
      let insp;
      try{insp=await PdfSplit.inspect(bytes,{maxPages:400,maxChars:650000},t=>toast(t,0))}
      catch(e){throw importPdfError(e)}
      if(insp&&insp.reliable&&Array.isArray(insp.sections)&&insp.sections.length){
        const applied=await intakePreviews(insp.sections);
        const title=(insp.title||name.replace(/\.pdf$/i,'')||'未命名文档').slice(0,220);
        const id='intake-'+uid();
        const doc={id,title,kind:'导入',topic:'导入',source:'本地文档',url:'',aliases:[alias],text:'',full:false,added:Date.now(),date:0,intake:{bookId:id,count:0,size:bytes.length,format:'pdf',origin:'import'}};
        const book={id,title,format:'pdf',origin:'import',previews:applied.previews,selected:[],recommended:applied.recommended,updated:Date.now()};
        await intakePersist(doc,book,{bytes,name,format:'pdf'});
        docs.unshift(doc);
        tab='home';filter='导入';query='';if(!current)render();
        toast('已解析大纲，请选择要加入书架的篇目',2600);
        await openIntakePreview(id);
        return;
      }
      // 没有可用大纲：整本保存，明确提示未拆分。
      toast('正在提取正文…',0);
      const d=await Importer.parse(new File([bytes],name||'document.pdf',{type:'application/pdf'}),t=>toast(t,0),{
        maxBytes:20*1024*1024,maxChars:650000,maxPages:400,
        sizeError:'文件超过 20 MB，暂不支持导入。',
        charError:'文件正文超过 65 万字符，暂不支持导入。'
      });
      let item=docs.find(r=>r.title===d.title&&r.text===d.text&&r.kind==='导入');
      if(!item){item={...d,id:'doc-'+uid(),added:Date.now()};await transact('readwrite',s=>s.put(item));docs.unshift(item)}
      tab='home';filter='导入';query='';render();openDoc(item.id);
      toast('未检测到可用大纲，已整本保存，未拆分'+(d.warning?`（${d.warning}）`:''),4200);
      return;
    }
    const d=await Importer.parse(input,t=>toast(t,0));let item=docs.find(r=>r.title===d.title&&r.text===d.text&&r.kind==='导入');
    if(!item){item={...d,id:'doc-'+uid(),added:Date.now()};await transact('readwrite',s=>s.put(item));docs.unshift(item)}
    tab='home';filter='导入';query='';render();openDoc(item.id);toast(d.warning||'已保存到本机书架',d.warning?5500:1900);
  }catch(e){show('error',head('导入未完成')+`<p class="sheetText">${esc(e.message)}</p>`+btn('choose','重新选择文件','primary wide'));toast('')}
  finally{busy=false;file.value=''}
}
file.addEventListener('change',()=>importFile(file.files[0]));
const backupFile=document.getElementById('backupFile');
let backupNote='',pendingBackup=null;
function backup(){
  show('backup',head('数据备份与迁移')+`<p class="sheetText">可将本机的设置、阅读进度、书签、生词、成绩、书架文档与单篇拆分内容导出为一个 JSON 备份文件，也可从备份文件恢复。导出和导入都在本机完成，不会联网。</p><p class="sheetText">文档正文、单篇正文与图片会随备份一同导出；若备份整体超过 8 MB，则只导出元数据（标题、目录、进度与设置等），并在完成后提示。导入前会先校验文件；本机已有数据时需确认覆盖，失败时会恢复原有数据。</p>`+(backupNote?`<p class="meta" role="status">${esc(backupNote)}</p>`:'')+`<div class="row">${btn('backupExport',icon('download')+'导出备份','secondary grow')}${btn('backupImport',icon('doc')+'导入备份','secondary grow')}</div>`+btn('close','完成','primary wide'));
}
async function exportBackup(){
  try{
    const result=await JDBackup.exportData();
    const url=URL.createObjectURL(new Blob([result.json],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download=JDBackup.backupFileName();document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),4000);
    backupNote=result.metaOnly?'本次备份仅含元数据（不含正文与图片）。导出时数据超过 8 MB，导入后本机已有的同篇正文与图片会保留。':'已导出含正文与图片的完整备份，请在设备的下载目录中查看。';
    backup();
    toast(result.metaOnly?'仅导出元数据（不含正文与图片）':'备份文件已导出');
  }catch(e){
    pendingBackup=null;
    show('backup',head('导出未完成')+`<p class="sheetText" role="alert">${esc(e.message||'备份文件无法导出。')}</p>`+btn('backup','返回','primary wide'));
  }
}
function backupImportConfirm(text){
  let meta=false;
  try{meta=JSON.parse(text).contentIncluded===false}catch(_){}
  pendingBackup=text;
  show('backup',head('覆盖本机数据？')+`<p class="sheetText" role="alert">本机已有学习数据。导入备份将覆盖当前的设置、学习记录、书架文档与单篇拆分内容，且无法撤销。${meta?'该备份仅含元数据（不含正文与图片）：导入后本机已有的同篇正文与图片会保留。':''}</p>`+`<div class="row">${btn('backupCancel','取消','secondary grow')}${btn('backupConfirm','确认覆盖导入','primary grow')}</div>`);
}
function backupFailed(message){
  pendingBackup=null;
  show('backup',head('导入未完成')+`<p class="sheetText" role="alert">${esc(message||'备份文件无法导入。')}</p><p class="sheetText">本机原有数据保持不变。</p><div class="row">${btn('backup','重新选择备份','secondary grow')}${btn('close','完成','primary grow')}</div>`);
}
async function readBackupFile(f){
  if(!f)return;
  let text;
  try{text=await f.text()}catch(e){backupFailed('无法读取备份文件。');return}
  pendingBackup=null;
  try{
    await JDBackup.importJSON(text,{force:false});
    toast('已导入备份，正在刷新…');
    setTimeout(()=>location.reload(),350);
  }catch(e){
    if(e&&e.code==='BACKUP_CONFLICT'){backupImportConfirm(text);return}
    backupFailed(e&&e.message);
  }
}
async function confirmBackupImport(){
  if(!pendingBackup)return;
  const text=pendingBackup;
  try{
    await JDBackup.importJSON(text,{force:true});
    pendingBackup=null;
    toast('已导入备份，正在刷新…');
    setTimeout(()=>location.reload(),350);
  }catch(e){backupFailed(e&&e.message)}
}
backupFile.addEventListener('change',()=>{const f=backupFile.files[0];backupFile.value='';if(f)readBackupFile(f)});
const ebookPub=id=>Ebooks.publications.find(p=>p.id===id);
const ebookIssues=pub=>Object.values(ebookData.pubs[pub.id]?.issues||{}).filter(issue=>issue&&Array.isArray(issue.files)).sort((a,b)=>b.time-a.time);
const ebookSaved=path=>docs.find(d=>d.kind==='下载'&&d.ebook?.path===path);
const ebookSize=n=>n>=1048576?`${(n/1048576).toFixed(n>=10485760?0:1)} MB`:`${Math.max(1,Math.round(n/1024))} KB`;
function ebookFile(path){
  for(const pub of Ebooks.publications){
    for(const issue of ebookIssues(pub)){
      for(const file of issue.files){
        if(file.path===path)return {...file,pub,issue};
      }
    }
  }
  return null;
}
function ebookSheet(){
  const sections=Ebooks.publications.map(pub=>{
    const state=ebookData.pubs[pub.id]||{dirs:[],issues:{}},issues=ebookIssues(pub);
    const list=issues.map(issue=>{
      const files=(issue.files||[]).map(file=>{
        const saved=ebookSaved(file.path),active=ebookTask?.path===file.path,failure=ebookFailure?.path===file.path;
        let control;
        if(saved){
          if(saved.intake){
            control=btn('ebookRead',icon('check')+`已保存 · ${saved.intake.count?`已选 ${saved.intake.count} 篇`:'选择篇目'}`,'primary',saved.id);
            control+=btn('intakeAdd',icon('list')+(saved.intake.count?'调整选篇':'选篇预览'),'link',saved.id);
          }else{
            control=btn('ebookRead',icon('check')+`已保存 · 阅读 ${file.ext.toUpperCase()}`,'primary',saved.id);
            if(file.ext==='epub'){const m=splitMetas.get(saved.id);control+=btn('splitOpen',icon('list')+(m?`单篇阅读 · ${m.articles.length} 篇`:'拆分为单篇'),'link',saved.id);}
          }
        }
        else if(active)control=`<span class="meta" role="status">${esc(ebookTask.text)}</span>`;
        else{
          const big=file.size>EBOOK_LIMIT;
          control=btn('ebookDownload',icon('download')+`下载 ${file.ext.toUpperCase()}${file.size?' · '+ebookSize(file.size):''}`,'secondary',file.path,big?'文件过大，暂不支持本机保存':'下载 '+file.ext.toUpperCase());
        }
        return `<div class="ebookFile">${control}${failure?`<small class="failed">${esc(ebookFailure.msg)}</small>`:''}</div>`;
      }).join('');
      return `<div class="ebookIssue"><div class="row"><strong class="grow">${esc(issue.date)} 期</strong><small>${esc(pub.zh)}</small></div><div class="ebookActions">${files}</div></div>`;
    }).join('');
    const dirs=Array.isArray(state.dirs)?state.dirs:[];
    const canOlder=issues.length<EBOOK_MAX&&dirs.some(dir=>!issues.some(issue=>issue.dir===dir));
    return `<section class="ebookPub"><div class="label">${esc(pub.name)} · ${esc(pub.zh)}</div><p class="meta">${esc(pub.focus)} · 支持 ${pub.formats.map(ext=>ext.toUpperCase()).join(' / ')}</p>${list||`<p class="meta">${ebookBusy?'正在获取最新一期…':'暂无目录，请刷新重试。'}</p>`}${canOlder?`<button type="button" data-do="ebookOlder" data-v="${pub.id}" class="link"${ebookBusy?' disabled':''}>${icon('clock')}加载往期</button>`:''}</section>`;
  }).join('');
  const task=ebookTask||splitBusy;
  const cacheAt=ebookData.updated||0,snapAt=ebookData.snapshotAt||0;
  const sourceLine=cacheAt?`本机缓存更新于 ${fmtTime(cacheAt)}${snapAt?` · 内置快照 ${fmtTime(snapAt)}`:''}`:(snapAt?`内置目录快照（生成于 ${fmtTime(snapAt)}）`:'');
  return head('外刊杂志')+(task?taskProgressHtml(task):'')+`<p class="sheetText">从公开仓库 awesome-english-ebooks 获取《经济学人》《纽约客》《大西洋月刊》《连线》的合订本。EPUB 与带可用大纲的 PDF 会先展示篇目预览与阅读难度，勾选要加入书架的篇目后再提取保存；EPUB 保留原文、配图与版式，无可用大纲的 PDF 整本保存并提示未拆分。</p>`+(sourceLine?`<p class="meta">${sourceLine}</p>`:'')+(ebookError?`<p class="meta failed" role="alert">${esc(ebookError)}</p>`:'')+(ebookBusy?'<p class="meta" role="status">正在获取外刊目录…</p>':'')+`<div class="ebookList">${sections}</div>`+`<p class="meta">目录与下载共用 GitHub 匿名请求限额（约每小时 60 次）；刷新失败时会保留缓存或内置快照，并稍后自动重试。电子书版权归原出版方所有，请遵守所在地法律与授权范围。</p>`+`<div class="row"><button type="button" data-do="ebookRefresh" class="secondary grow"${ebookBusy?' disabled':''}>${icon('sync')}刷新目录</button><button type="button" data-do="close" class="primary grow">完成</button></div>`;
}
function paintEbooks(){
  if(modal!=='ebooks')return;
  if(patchTaskProgress(ebookTask||splitBusy))return;
  const top=sheet.scrollTop;
  sheet.innerHTML=ebookSheet();
  sheet.scrollTop=top;
}
function openEbooks(){
  ebookError='';ebookFailure=null;seedFromSnapshot();
  show('ebooks',ebookSheet());
  hydrateSplits().then(()=>paintEbooks()).catch(()=>{});
  loadEbooks(false).catch(()=>toast('外刊目录加载未完成，请稍后重试。'));
}
function ebookFailMessage(rate){
  const cached=Ebooks.publications.some(pub=>ebookIssues(pub).length>0),cacheAt=ebookData.updated||0,snapAt=ebookData.snapshotAt||0;
  const using=cached?(cacheAt?`上次保存的目录（更新于 ${fmtTime(cacheAt)}）`:'已保存的目录'):(snapAt?`内置目录快照（生成于 ${fmtTime(snapAt)}）`:'');
  if(rate){
    return using?`GitHub 的匿名目录接口暂时限流了（未登录时每小时约 60 次），当前显示${using}；稍后会自动重试，不影响已下载的阅读内容。`:'GitHub 的匿名目录接口暂时限流了（未登录时每小时约 60 次），暂时没有可用目录；请稍后点「刷新目录」重试。';
  }
  return using?`外刊目录暂时没有刷新成功，当前显示${using}；请检查网络，稍后会自动重试。`:'外刊目录暂时获取失败，请检查网络后点「刷新目录」重试。';
}
function scheduleEbookRetry(ms){
  if(ebookRetryTimer)clearTimeout(ebookRetryTimer);
  ebookRetryTimer=setTimeout(()=>{ebookRetryTimer=null;if(modal==='ebooks')loadEbooks(false).catch(()=>{});},Math.max(1000,ms));
}
async function loadEbooks(force=false){
  if(ebookBusy)return;
  const now=Date.now();
  if(force){
    if(now-ebookLastAttempt<1500){toast('目录正在刷新，请稍候…');return}
  }else if(now<(ebookData.backoffUntil||0)){return}
  const due=Ebooks.publications.filter(pub=>force||now-(ebookData.pubs[pub.id]?.at||0)>=EBOOK_TTL||!ebookIssues(pub).length);
  if(!due.length)return;
  ebookLastAttempt=now;
  ebookBusy=true;ebookError='';ebookFailure=null;paintEbooks();
  let failed=0,rate=false,savedAny=false;
  try{
    for(const pub of due){
      const old=ebookData.pubs[pub.id]||{dirs:[],issues:{}};
      try{
        const dirs=await Ebooks.listDirs(pub,{nocache:force});
        if(!dirs.length)throw new Error('目录为空');
        let issue=null,dir=null,lastError=null;
        for(const candidate of dirs.slice(0,4)){
          try{issue=await Ebooks.fetchIssue(pub,candidate,{nocache:force});dir=candidate;break}
          catch(e){lastError=e;if(e?.status===429||e?.status===403||e?.message==='rate')throw e}
        }
        if(!issue)throw lastError||new Error('目录为空');
        const issues=old.at?{...(old.issues||{}),[dir]:issue}:{[dir]:issue};
        const trimmed=Object.fromEntries(Object.entries(issues).sort((a,b)=>b[1].time-a[1].time).slice(0,EBOOK_MAX));
        ebookData.pubs[pub.id]={dirs,issues:trimmed,at:Date.now()};
        savedAny=true;
      }catch(e){
        failed++;
        if(e?.status===429||e?.status===403||e?.message==='rate')rate=true;
        if(!ebookIssues(pub).length)ebookData.pubs[pub.id]=old;
      }
      paintEbooks();
    }
    if(savedAny){ebookData.updated=Date.now();ebookData.failCount=0;ebookData.backoffUntil=0}
    if(failed){
      ebookLastAttempt=0;
      const failCount=(ebookData.failCount||0)+1;
      ebookData.failCount=failCount;
      const delay=Math.min(15*60*1000,60000*Math.pow(2,Math.min(failCount-1,4)));
      ebookData.backoffUntil=Date.now()+delay;
      ebookError=ebookFailMessage(rate);
      scheduleEbookRetry(delay);
    }else if(force)toast('外刊目录已更新');
    save('ebooks',ebookData);
  }finally{ebookBusy=false;paintEbooks()}
}
async function loadOlderEbooks(id){
  if(ebookBusy)return;
  const pub=ebookPub(id),state=ebookData.pubs[id];
  if(!pub||!state)return;
  const used=new Set(Object.keys(state.issues||{}));
  const dir=(state.dirs||[]).find(name=>!used.has(name));
  if(!dir||used.size>=EBOOK_MAX)return;
  ebookBusy=true;ebookError='';ebookFailure=null;paintEbooks();
  try{
    const issue=await Ebooks.fetchIssue(pub,dir);
    ebookData.pubs[id]={...state,issues:{...(state.issues||{}),[dir]:issue},at:state.at||Date.now()};
    save('ebooks',ebookData);
  }catch(e){
    ebookError=(e?.status===429||e?.status===403||e?.message==='rate')?'GitHub 的匿名目录接口暂时限流了（未登录时每小时约 60 次），请稍后再试；当前目录仍可正常使用。':'往期目录获取失败，请稍后重试。';
  }finally{ebookBusy=false;paintEbooks()}
}
async function downloadEbook(path){
  if(ebookTask)return toast('还有一本外刊正在处理，请稍候');
  if(splitBusy)return toast('还有一本外刊正在处理，请稍候');
  const info=ebookFile(path);
  if(!info)return toast('找不到这本外刊的信息，请刷新目录。');
  const {pub,issue,ext,name,size}=info;
  const existing=ebookSaved(path);
  if(existing)return openDoc(existing.id);
  if(size>EBOOK_LIMIT)return toast('文件超过 64 MB，暂不支持本机保存。',4000);
  ebookTask={path,text:'正在下载…',loaded:0,total:-1};ebookFailure=null;ebookError='';paintEbooks();
  try{
    const bytes=await Ebooks.download(path,p=>{
      if(!ebookTask||ebookTask.path!==path)return;
      ebookTask.loaded=+p?.loaded||0;ebookTask.total=+p?.total||-1;
      ebookTask.text=ebookTask.total>0?`正在下载… ${Math.min(100,Math.round(ebookTask.loaded*100/ebookTask.total))}%`:'正在下载…';
      paintEbooks();
    });
    let articles=null,parsedTitle='',reliable=false;
    if(ext==='epub'){
      ebookTask={path,text:'正在读取 EPUB 目录…',loaded:0,total:-1};paintEbooks();
      if(typeof Splitter==='undefined'||typeof Splitter.indexEpub!=='function')throw new Error('EPUB 解析组件未加载，请更新应用后重试。');
      const index=Splitter.indexEpub(bytes);
      articles=(index.articles||[]).filter(a=>a&&(a.text||'').trim());
      parsedTitle=index.title||'';
      if(!articles.length)throw new Error('这本外刊没有可提取的文字。');
      reliable=true;
    }else{
      ebookTask={path,text:'正在解析 PDF 大纲目录…',loaded:0,total:-1};paintEbooks();
      if(typeof PdfSplit==='undefined')throw new Error('PDF 解析组件未加载，请更新应用后重试。');
      const insp=await PdfSplit.inspect(bytes,{maxPages:400,maxChars:1500000},t=>{ebookTask={path,text:t,loaded:0,total:-1};paintEbooks()});
      if(insp&&insp.reliable&&Array.isArray(insp.sections)&&insp.sections.length){articles=insp.sections;parsedTitle=insp.title||'';reliable=true}
    }
    const savedNow=ebookSaved(path);
    if(savedNow){ebookTask=null;paintEbooks();openDoc(savedNow.id);return}
    if(reliable){
      const applied=await intakePreviews(articles);
      const title=(parsedTitle||`${pub.name} ${issue.date}`).slice(0,220),id='ebook-'+uid();
      const doc={id,title,kind:'下载',topic:pub.topic,source:pub.name,
        url:`https://github.com/hehonghui/awesome-english-ebooks/blob/master/${path}`,
        aliases:['ebook:'+path],text:'',full:false,added:Date.now(),date:issue.time||0,
        ebook:{pub:pub.id,issue:issue.dir,path,format:ext,size:size||bytes.length},
        intake:{bookId:id,count:0,size:size||bytes.length,format:ext,origin:'download'}};
      const book={id,title,format:ext,origin:'download',previews:applied.previews,selected:[],recommended:applied.recommended,updated:Date.now()};
      await intakePersist(doc,book,{bytes,name:name||`${title}.${ext}`,format:ext});
      docs.unshift(doc);ebookTask=null;
      if(!current&&(tab==='home'||tab==='history'))render(true);
      paintEbooks();
      await openIntakePreview(id);
      return;
    }
    // 没有可用大纲的 PDF：整本保存，明确提示未拆分。
    ebookTask={path,text:'正在提取正文…',loaded:0,total:-1};paintEbooks();
    const file=new File([bytes],name,{type:'application/pdf'});
    const result=await Importer.parse(file,text=>{ebookTask={path,text,loaded:0,total:-1};paintEbooks();},{
      maxBytes:EBOOK_LIMIT,maxChars:1500000,maxPages:400,
      sizeError:'文件超过 64 MB，暂不支持本机保存。',
      charError:'本期正文超过 150 万字符，暂不支持保存。'
    });
    const title=(result.title||`${pub.name} ${issue.date}`).slice(0,220);
    const doc={id:'ebook-'+uid(),title,kind:'下载',topic:pub.topic,source:pub.name,
      url:`https://github.com/hehonghui/awesome-english-ebooks/blob/master/${path}`,
      aliases:['ebook:'+path],text:result.text,full:true,added:Date.now(),date:issue.time||0,
      ebook:{pub:pub.id,issue:issue.dir,path,format:ext,size:size||bytes.length}};
    await transact('readwrite',store=>store.put(doc));
    docs.unshift(doc);ebookTask=null;
    if(!current&&(tab==='home'||tab==='history'))render(true);
    paintEbooks();
    toast(`《${title}》已整本保存；未检测到可用大纲，未拆分`,4200);
  }catch(e){
    ebookTask=null;
    let msg;
    if(e?.status===429)msg='GitHub 的匿名下载接口暂时限流了（未登录时每小时约 60 次）。请稍等一会儿再试；如果已下载过，可直接在书架中阅读。';
    else if(e?.status===404){
      msg='文件已不在仓库中，请刷新目录后重试。';
      const state=ebookData.pubs[pub.id];
      if(state&&state.issues?.[issue.dir]){
        const issues={...state.issues};delete issues[issue.dir];
        ebookData.pubs[pub.id]={...state,issues,at:0};
        save('ebooks',ebookData);
      }
    }
    else if(e?.aborted||e?.status===504)msg='下载超时，请检查网络后重试。';
    else if(e?.status===502||e?.message==='http'||e?.message==='rate'||e?.message==='network')msg='下载失败，请检查网络后重试。';
    else msg=e?.message||'下载未完成，请重试。';
    ebookFailure={path,msg};paintEbooks();
    toast(msg,4500);
  }
}
function splitStore(){
  if(splitDb)return splitDb;
  splitDb=new Promise((resolve,reject)=>{
    const request=indexedDB.open('jiandu-split',1);
    request.onupgradeneeded=()=>{
      const db=request.result;
      if(!db.objectStoreNames.contains('issues'))db.createObjectStore('issues',{keyPath:'id'});
      if(!db.objectStoreNames.contains('articles')){
        const store=db.createObjectStore('articles',{keyPath:'id'});
        store.createIndex('issueId','issueId');
      }
    };
    request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>{db.close();splitDb=null};resolve(db)};
    request.onerror=()=>reject(request.error||new Error('系统 WebView 的拆分存储不可用。'));
    request.onblocked=()=>reject(new Error('拆分存储暂时不可用，请关闭其它页面后重试。'));
  }).catch(e=>{splitDb=null;throw e});
  return splitDb;
}
function splitGet(store,key){
  return splitStore().then(db=>new Promise((resolve,reject)=>{
    const tx=db.transaction(store,'readonly'),request=tx.objectStore(store).get(key);
    tx.oncomplete=()=>resolve(request.result||null);
    tx.onabort=tx.onerror=()=>reject(tx.error||new Error('读取拆分内容失败，请检查系统 WebView 的存储空间。'));
  }));
}
const splitIssue=id=>splitGet('issues',id);
const splitArticle=id=>splitGet('articles',id);
function splitIssuesAll(){
  return splitStore().then(db=>new Promise((resolve,reject)=>{
    const tx=db.transaction('issues','readonly'),request=tx.objectStore('issues').getAll();
    tx.oncomplete=()=>resolve(request.result||[]);
    tx.onabort=tx.onerror=()=>reject(tx.error||new Error('读取拆分记录失败'));
  }));
}
function splitPutMeta(meta){
  return splitStore().then(db=>new Promise((resolve,reject)=>{
    const tx=db.transaction('issues','readwrite');
    tx.objectStore('issues').put(meta);
    tx.oncomplete=()=>resolve();
    tx.onabort=tx.onerror=()=>reject(tx.error||new Error('更新拆分明细失败'));
  }));
}
function diffFromArticle(row){
  if(!row||typeof Difficulty==='undefined'||!Difficulty.isReady())return null;
  const text=row.text||String(row.html||'').replace(/<[^>]*>/g,' ');
  if(!text.trim())return null;
  return compactDiff(Difficulty.analyze(text));
}
async function hydrateSplits(){
  const list=await splitIssuesAll();
  for(const meta of list){
    if(!meta?.id||!Array.isArray(meta.articles))continue;
    let changed=false;
    // 旧记录（0.4.x 及更早）没有难度：用同样分析器从已保存正文回算；记录本身与阅读进度不动。
    for(const a of meta.articles){
      if(a.diff)continue;
      const idx=a.index??0;
      let row=null;
      try{row=await splitArticle(`${meta.id}:${idx}`)}catch(e){}
      const diff=diffFromArticle(row);
      if(diff){a.diff=diff;changed=true}
    }
    if(changed){try{await splitPutMeta(meta)}catch(e){}}
    splitMetas.set(meta.id,meta);
    // 原刊被移除后留下的孤儿拆分记录也要回到书架：单篇是独立内容，不依赖原刊文档是否存在。
    registerSplitDocs(meta.id,meta);
  }
}
async function splitDelete(id){
  try{
    const db=await splitStore();
    await new Promise((resolve,reject)=>{
      const tx=db.transaction(['issues','articles'],'readwrite');
      tx.objectStore('issues').delete(id);
      const request=tx.objectStore('articles').index('issueId').openCursor(IDBKeyRange.only(id));
      request.onsuccess=()=>{const cursor=request.result;if(cursor){cursor.delete();cursor.continue()}};
      tx.oncomplete=()=>resolve();tx.onabort=tx.onerror=()=>reject(tx.error||new Error('删除拆分内容失败'));
    });
  }catch(e){}
}
async function splitSave(meta,rows){
  const db=await splitStore();
  await new Promise((resolve,reject)=>{
    const tx=db.transaction(['issues','articles'],'readwrite');
    const issues=tx.objectStore('issues'),store=tx.objectStore('articles');
    const request=store.index('issueId').openCursor(IDBKeyRange.only(meta.id));
    // Delete old rows first: a cursor's continue() is queued behind pending put() requests,
    // so putting before the cursor finishes would let the cursor delete the freshly written rows.
    request.onsuccess=()=>{
      const cursor=request.result;
      if(cursor){cursor.delete();cursor.continue();return}
      issues.put(meta);
      for(const row of rows)store.put(row);
    };
    tx.oncomplete=()=>resolve();
    tx.onabort=tx.onerror=()=>{
      const quota=tx.error&&tx.error.name==='QuotaExceededError';
      reject(new Error(quota?'本机存储空间不足，拆分结果未保存；请清理存储空间或移除旧合订本后重试。':'拆分结果未能保存，请检查剩余存储空间。'));
    };
  });
}
async function splitInfo(id){
  if(splitMetas.has(id))return splitMetas.get(id);
  const meta=await splitIssue(id);
  splitMetas.set(id,meta);
  return meta;
}
function registerSplitDocs(issueId,meta){
  if(!meta||!Array.isArray(meta.articles))return;
  const parent=byId(issueId),pub=ebookPub(meta.pub||parent?.ebook?.pub||'');
  const source=meta.source||pub?.name||parent?.source||'外刊杂志',topic=meta.topic||pub?.topic||parent?.topic||'',url=meta.url||parent?.url||'',date=meta.date||parent?.date||0;
  let changed=false;
  meta.articles.forEach((a,i)=>{
    const idx=a.index??i,id=`${issueId}:${idx}`,prev=splitDocs[id];
    const item={id,kind:meta.kind||'下载',topic,source,url,title:a.title||`第 ${idx+1} 篇`,zh:a.subtitleZh||prev?.zh||a.section||'',intro:a.introZh||prev?.intro||'',text:'',full:true,added:prev?.added||meta.added||parent?.added||Date.now(),date,
      diff:a.diff||prev?.diff||null,
      split:{issueId,index:idx,chars:+a.chars||0,words:+a.words||0,images:+a.images||0,pub:meta.pub||parent?.ebook?.pub||'',section:a.section||''}};
    if(!prev||prev.title!==item.title||prev.zh!==item.zh||prev.intro!==item.intro||prev.kind!==item.kind||prev.topic!==item.topic||prev.source!==item.source||prev.url!==item.url||prev.split?.chars!==item.split.chars||prev.split?.words!==item.split.words||prev.split?.issueId!==issueId||prev.split?.index!==idx||prev.split?.pub!==item.split.pub||prev.split?.section!==item.split.section||prev.diff?.score!==item.diff?.score||prev.diff?.level!==item.diff?.level){splitDocs[id]=item;changed=true}
  });
  const ids=new Set(meta.articles.map((a,i)=>`${issueId}:${a.index??i}`));
  for(const key of Object.keys(splitDocs)){
    const s=splitDocs[key]?.split;
    if(s&&s.issueId===issueId&&!ids.has(key)){delete splitDocs[key];changed=true}
  }
  if(changed)save('splitDocs',splitDocs);
}
function ebookMessage(e){
  if(e?.status===429)return 'GitHub 请求过于频繁，请稍后重试。';
  if(e?.status===404)return '文件已不在仓库中，请刷新目录后重试。';
  if(e?.aborted||e?.status===504)return '下载超时，请检查网络后重试。';
  if(e?.status===502||e?.message==='http'||e?.message==='rate'||e?.message==='network')return '下载失败，请检查网络后重试。';
  return e?.message||'操作未完成，请重试。';
}
async function splitEbook(id,options={}){
  const auto=!!options.auto;
  if(splitBusy||ebookTask)return toast('还有一本外刊正在处理，请稍候');
  const d=byId(id);
  if(!d||!d.ebook||d.ebook.format!=='epub')return toast('仅支持拆分 EPUB 外刊。');
  if(!window.Splitter)return toast('拆分组件未加载，请更新应用后重试。');
  if((+d.ebook.size||0)>EBOOK_LIMIT)return toast('文件超过 64 MB，暂不支持本机拆分。',4000);
  const task={id,text:'正在下载本期 EPUB…',loaded:0,total:-1,cancelled:false};
  const stop=()=>{const e=new Error('拆分已取消');e.cancelled=true;throw e};
  const check=()=>{if(task.cancelled||!byId(id))stop()};
  const paint=()=>{paintManage(id);paintEbooks()};
  splitBusy=task;splitError='';
  paint();
  try{
    let bytes=options.bytes||null;
    if(!bytes){
      bytes=await Ebooks.download(d.ebook.path,p=>{
        if(splitBusy!==task)return;
        task.loaded=+p?.loaded||0;task.total=+p?.total||-1;
        task.text=task.total>0?`正在下载 EPUB（阶段 1/2）… ${Math.min(100,Math.round(task.loaded*100/task.total))}%`:'正在下载 EPUB（阶段 1/2）…';
        paint();
      });
    }
    check();
    task.text='正在解压 EPUB（阶段 2/2）…';task.loaded=0;task.total=-1;paint();
    const result=await Splitter.splitEpubAsync(bytes,p=>{
      if(p.phase==='unzip'){task.text='正在解压 EPUB（阶段 2/2）…';task.loaded=0;task.total=-1}
      else if(p.phase==='parse'){task.text='正在解析目录与章节（阶段 2/2）…';task.loaded=0;task.total=+p.total||-1}
      else if(p.phase==='split'){task.loaded=+p.loaded||0;task.total=+p.total||0;task.text=`正在拆分文章 ${Math.min(task.loaded+1,Math.max(1,task.total))}/${Math.max(1,task.total)}（阶段 2/2）…`}
      paint();
    },()=>task.cancelled||!byId(id));
    if(!result.articles.length)throw new Error('这本外刊没有可拆分出的文章。');
    const now=Date.now();
    const meta={id,title:d.title,pub:d.ebook.pub||'',updated:now,count:result.articles.length,
      articles:result.articles.map((a,i)=>({index:i,title:a.title,section:a.section||'',chars:a.chars||0,images:(a.assets||[]).length}))};
    const rows=result.articles.map((a,i)=>({id:`${id}:${i}`,issueId:id,index:i,title:a.title,section:a.section||'',html:a.html||'',css:a.css||'',text:a.text||'',assets:a.assets||[]}));
    check();
    await splitSave(meta,rows);
    if(splitBusy===task)splitBusy=null;
    if(task.cancelled||!byId(id)){await splitDelete(id).catch(()=>{});paintEbooks();return}
    splitMetas.set(id,meta);registerSplitDocs(id,meta);
    paintEbooks();
    const stillHere=!auto&&(modal==='ebooks'||(modal==='manage'&&manageId===id)||(modal==='splitList'&&splitViewId===id));
    if(stillHere)await openSplitList(id);
    toast(`已${auto?'自动':''}拆分为 ${rows.length} 篇，可在书架「下载」或「单篇阅读」中打开`,3200);
  }catch(e){
    if(splitBusy===task)splitBusy=null;
    if(task.cancelled||e?.cancelled||!byId(id)){paintEbooks();return}
    splitError=ebookMessage(e);
    if(modal==='manage'&&manageId===id)paintManage(id);
    paintEbooks();
    toast(splitError,4500);
  }
}
async function splitOpen(id){
  if(splitBusy)return toast('还有一本外刊正在处理，请稍候');
  let meta=null;
  try{meta=await splitInfo(id)}
  catch(e){splitError=e?.message||'拆分存储不可用，请检查系统 WebView 的存储空间。';paintManage(id);return toast(splitError,4000)}
  if(meta){registerSplitDocs(id,meta);return openSplitList(id)}
  return splitEbook(id);
}
async function openSplitList(id){
  const d=byId(id);
  let meta=null;
  try{meta=await splitInfo(id)}
  catch(e){return toast(e?.message||'拆分存储不可用，请检查系统 WebView 的存储空间。',4000)}
  if(!meta){if(!d)return;hide();return toast('这本外刊还没有拆分。')}
  registerSplitDocs(id,meta);
  splitViewId=id;
  const files=(meta.articles||[]).map((a,i)=>({...a,index:a.index??i})).sort((a,b)=>a.index-b.index);
  const list=files.map((a,i)=>{
    const sub=a.subtitleZh||'',intro=a.introZh||'';
    return `<div class="splitRow"><button type="button" class="splitArticle" data-do="read" data-v="${esc(id+':'+a.index)}"><span class="no">${i+1}</span><span class="st"><strong>${esc(a.title)}</strong><small>${[a.section,difficulty({diff:a.diff}),a.words?`${a.words} 词 · 约 ${Math.ceil(a.words/100)} 分钟`:(a.chars?Math.round(a.chars/1000)+'k 字符':''),a.images?a.images+' 张图':''].filter(Boolean).map(esc).join(' · ')}</small>${sub?`<span class="sub">${esc(sub)}</span>`:''}${intro?`<span class="intro">${esc(intro)}</span>`:''}</span>${icon('arrow')}</button>${ib('confirmDelete','trash','移除这一篇',id+':'+a.index)}</div>`;
  }).join('');
  show('splitList',head('单篇阅读')+`<div class="splitHead"><h2>${esc(meta.title||d?.title||'合订本')}</h2><p>共 ${files.length} 篇 · 可离线阅读原文、配图与版式</p></div><div class="splitList">${list}</div>`);
}
// ---- 0.5.0 选篇预览 / 按篇提取 / 整本保存 --------------------------------------------
async function intakePreviews(articles){
  if(typeof Difficulty==='undefined'||typeof Intake==='undefined')throw new Error('选篇预览组件未加载，请更新应用后重试。');
  try{await Difficulty.load()}catch(e){throw new Error('难度词表加载失败，请稍后重试。')}
  if(!Difficulty.isReady())throw new Error('难度词表加载失败，请稍后重试。');
  const previews=Intake.buildPreviews(articles);
  // PdfSplit 的章节序号是原始大纲序号，可能因跳过空章节而与结果数组位置不同；EPUB 无此字段。
  previews.forEach((p,i)=>{const a=articles[i];if(a&&Number.isInteger(a.index))p.sectionIndex=a.index;p.diff=compactDiff(p.difficulty);});
  const targetLevel=typeof WordTest!=='undefined'&&WordTest.hasResult&&WordTest.hasResult()?WordTest.targetLevel():undefined;
  return Intake.applyRecommendations(previews,{count:5,targetLevel});
}
async function intakePersist(doc,book,src){
  if(typeof Intake==='undefined')throw new Error('选篇数据组件未加载，请更新应用后重试。');
  await Intake.saveSource(doc.id,src);
  try{
    await Intake.putBook(book);
    await transact('readwrite',s=>s.put(doc));
  }catch(e){
    await Intake.deleteBook(doc.id).catch(()=>{});
    await Intake.deleteSource(doc.id).catch(()=>{});
    throw e;
  }
}
function importPdfError(e){
  const msg=e&&e.message?e.message:'';
  if(/150 万字符/.test(msg))return new Error('文件正文超过 65 万字符，暂不支持导入。');
  return e;
}
function intakePending(book){
  let n=0;
  for(const p of (book&&book.previews)||[]){
    if(!p)continue;
    if(p.subtitleEn&&!String(p.subtitleZh||'').trim())n++;
    if(p.introEn&&!String(p.introZh||'').trim())n++;
  }
  return n;
}
function intakePreviewOf(book,index){
  return ((book&&book.previews)||[]).find(p=>p&&p.index===index)||null;
}
async function intakeSyncTranslated(book){
  if(!book||!book.id)return;
  const meta=splitMetas.get(book.id);
  if(!meta||!Array.isArray(meta.articles))return;
  let changed=false;
  for(const a of meta.articles){
    const p=intakePreviewOf(book,a.index??0);
    if(!p)continue;
    if(p.subtitleZh&&p.subtitleZh!==a.subtitleZh){a.subtitleZh=p.subtitleZh;changed=true}
    if(p.introZh&&p.introZh!==a.introZh){a.introZh=p.introZh;changed=true}
  }
  if(!changed)return;
  try{await splitPutMeta(meta);splitMetas.set(book.id,meta);registerSplitDocs(book.id,meta)}catch(e){}
}
function intakeResume(id,download=false){
  if(typeof Intake==='undefined'||!id)return Promise.resolve(null);
  const book=intakeBooks.get(id);
  if(!book||Intake.isTranslating(id))return Promise.resolve(null);
  if(!intakePending(book)&&!download)return Promise.resolve(null);
  const p=Intake.drainBook(book,{download,onUpdate:async b=>{
    const rec=await Intake.putBook(b).catch(()=>b);
    intakeBooks.set(id,rec);
    await intakeSyncTranslated(rec);
    if(intakeState&&intakeState.bookId===id)intakeState.book=rec;
    if(intakeState&&intakeState.bookId===id&&!intakeState.busy)paintIntake();
    if(modal==='intakeList'&&splitViewId===id)paintIntakeList();
  }}).catch(()=>({status:'error',failed:1,pending:intakePending(book)}));
  return p.then(res=>{
    if(intakeState&&intakeState.bookId===id&&modal==='intake'){intakeState.translating=false;if(!intakeState.busy)paintIntake()}
    if(modal==='intakeList'&&splitViewId===id)paintIntakeList();
    return res;
  });
}
async function intakeTranslate(v){
  const id=(typeof v==='string'&&v)?v:(intakeState?intakeState.bookId:'');
  if(!id)return;
  const book=intakeBooks.get(id);
  if(!book)return toast('选篇数据不存在，请重新打开。',3500);
  if(!intakePending(book))return toast('副题与简介已全部翻译');
  if(intakeState&&intakeState.bookId===id){intakeState.translating=true;intakeState.note='';if(!intakeState.busy)paintIntake()}
  if(modal==='intakeList'&&splitViewId===id)paintIntakeList();
  const res=await intakeResume(id,true);
  let note='';
  if(res){
    if(res.status==='done')note='副题与简介已翻译。';
    else if(res.status==='pending'&&res.needsDownload)note='翻译模型尚未就绪，请稍后重试。';
    else if(res.status==='pending'&&res.cancelled)note='翻译已取消，可稍后重试。';
    else if(res.status==='unavailable')note='翻译服务当前不可用，请稍后重试。';
    else if(res.status==='error'||res.status==='pending')note='部分副题或简介翻译未完成，可稍后重试。';
  }
  if(intakeState&&intakeState.bookId===id){
    intakeState.translating=false;intakeState.note=note;
    if(!intakeState.busy&&modal==='intake')paintIntake();
  }
  if(modal==='intakeList'&&splitViewId===id)paintIntakeList();
  if(note)toast(note,3000);
  return res;
}
function intakeSheet(){
  const st=intakeState;if(!st)return '';
  const b=st.book||{},doc=byId(st.bookId)||{};
  const previews=Array.isArray(b.previews)?b.previews:[];
  const origin=b.origin||doc.intake?.origin||'download';
  const translating=st.translating||(typeof Intake!=='undefined'&&Intake.isTranslating(st.bookId));
  const chosen=[...st.selected].filter(i=>previews.some(p=>p.index===i)).sort((x,y)=>x-y);
  const minutes=chosen.reduce((s,i)=>{const p=previews.find(q=>q.index===i);return s+(+p?.minutes||0)},0);
  const totalPending=intakePending(b);
  const rows=previews.map((p,i)=>{
    const idx=Number.isInteger(p.index)?p.index:i,locked=st.locked.has(idx),on=locked||st.selected.has(idx),rec=p.recommended;
    const badges=(locked?'<span class="badge">已入库</span>':'')+(!locked&&rec?'<span class="badge">推荐</span>':'');
    const diff=difficulty(p.difficulty);
    const sub=String(p.subtitleZh||p.subtitleEn||''),intro=String(p.introZh||p.introEn||'');
    const lines=[];
    if(sub)lines.push(`<span class="sub">${esc(sub)}${p.subtitleEn&&!p.subtitleZh?' <span class="badge warn">待译</span>':''}</span>`);
    if(intro)lines.push(`<span class="intro">${esc(intro)}${p.introEn&&!p.introZh?' <span class="badge warn">简介待译</span>':''}</span>`);
    if(rec&&Array.isArray(rec.reasons)&&rec.reasons.length&&!locked)lines.push(`<span class="intro">推荐理由：${esc(rec.reasons.join('；'))}</span>`);
    return `<button type="button" class="intakeRow${on?' chosen':''}" data-do="intakeToggle" data-v="${idx}" aria-pressed="${on}"${locked||st.busy?' disabled':''}><span class="box">${icon('check')}</span><span class="st"><strong>${esc(p.title||'未命名篇目')}${badges}</strong><small>${[p.section?esc(p.section):'',diff,`${+p.words||0} 词 · 约 ${Math.max(1,+p.minutes||1)} 分钟`].filter(Boolean).join(' · ')}</small>${lines.join('')}</span></button>`;
  }).join('');
  const newCount=chosen.filter(i=>!st.locked.has(i)).length;
  const counter=`已选 ${chosen.length} / ${previews.length} 篇${chosen.length?` · 合计约 ${minutes||Math.max(1,chosen.length)} 分钟`:''}${totalPending?` · ${totalPending} 项副题/简介待译`:''}`;
  let body='';
  if(st.task)body+=taskProgressHtml(st.task);
  if(st.error)body+=`<p class="meta failed" role="alert">${esc(st.error)}</p>`;
  if(st.note)body+=`<p class="intakeHint" role="status">${esc(st.note)}</p>`;
  let actions='';
  if(st.busy){
    actions=`<div class="row">${btn('intakeCancel','取消提取','secondary wide')}</div>`;
  }else{
    const label=icon('check')+(newCount?`加入书架 · 新增 ${newCount} 篇`:'加入书架');
    actions=`<div class="row">${btn('intakeConfirm',label,'primary grow')}</div>`;
    const links=[];
    if(totalPending)links.push(btn('intakeTranslate',icon('sync')+(translating?'正在翻译副题与简介…':'翻译副题与简介'),'link'));
    if(origin==='import')links.push(btn('intakeSaveAll',icon('doc')+'整本保存（不拆分）','link'));
    if(!chosen.length&&!st.locked.size)links.push(btn('intakeRemoveSource',icon('trash')+'删除原刊与预览','link'));
    if(links.length)actions+=`<div class="row">${links.join('')}</div>`;
  }
  const tip=origin==='import'?'未勾选的篇目不会保存到书架；「整本保存」会把原文件解析为一篇整本文章，不保留篇目划分。':'未勾选的篇目不会提取；原刊文件与预览会保留在本机，之后可从外刊列表或书架管理再次调整选篇。';
  return head('选择要加入书架的篇目')+`<div class="intakeTitle">${esc(b.title||doc.title||'合订本')}</div><p class="intakeHint">${esc(tip)}</p>`+body+`<div class="intakeList intakeRows">${rows||'<p class="meta">没有可选的篇目。</p>'}</div><div class="intakeFoot"><div class="intakeSummary"><span>${counter}</span></div>${actions}</div>`;
}
function paintIntake(){
  if(modal!=='intake'||!intakeState)return;
  if(intakeState.task&&patchTaskProgress(intakeState.task))return;
  const top=sheet.scrollTop;
  sheet.innerHTML=intakeSheet();sheet.scrollTop=top;
}
async function openIntakePreview(id){
  if(typeof Intake==='undefined')return toast('选篇数据组件未加载，请更新应用后重试。',4000);
  const doc=byId(id);
  if(!doc)return toast('这本原刊已不在书架中，请重新下载或导入。',4000);
  let book=null;
  try{book=await Intake.getBook(id)}
  catch(e){return toast('读取选篇数据失败，请检查系统 WebView 的存储空间。',4000)}
  if(!book){return toast('选篇预览数据不存在，请移除这本原刊后重新下载或导入。',4000)}
  if(!Array.isArray(book.previews))book.previews=[];
  if(!Array.isArray(book.recommended))book.recommended=[];
  if(!Array.isArray(book.selected))book.selected=[];
  if(typeof Intake.cancelTranslation==='function')Intake.cancelTranslation(id);
  const locked=new Set(book.selected.map(Number));
  const selected=new Set(locked);
  if(!locked.size){for(const r of book.recommended)if(Number.isInteger(r?.index))selected.add(r.index)}
  intakeBooks.set(id,book);
  intakeState={bookId:id,book,locked,selected,task:null,busy:false,cancelled:false,translating:Intake.isTranslating(id),error:'',note:''};
  splitViewId='';
  show('intake',intakeSheet());
  intakeResume(id,false);
}
function intakeToggle(v){
  const st=intakeState;if(!st||st.busy)return;
  const idx=+v;if(!Number.isInteger(idx)||st.locked.has(idx))return;
  if(st.selected.has(idx))st.selected.delete(idx);else st.selected.add(idx);
  paintIntake();
}
function intakeDeleteConfirm(){
  const st=intakeState,doc=st&&byId(st.bookId);
  if(!st||!doc)return;
  const size=doc.intake?.size?`，释放约 ${ebookSize(doc.intake.size)}`:'';
  show('intakeRemove',head('移除原刊与选篇预览？')+`<p class="sheetText">将删除这本原刊的本机文件与篇目预览${size}。不会影响其它文章与生词本；已经加入书架的篇目仍会保留在书架，可继续离线阅读。</p><p class="sheetText">移除后无法再补选或重拆，如需其它篇目请重新下载或导入原刊。</p><div class="row">${btn('intakeBack','取消','secondary grow')}${btn('intakeRemoveConfirm','确认移除','primary grow')}</div>`);
}
async function intakeRemoveSource(){
  const st=intakeState;if(!st)return;
  const id=st.bookId;
  try{
    await transact('readwrite',s=>s.delete(id));
    await Intake.deleteBook(id).catch(()=>{});
    await Intake.deleteSource(id).catch(()=>{});
  }catch(e){return toast(e?.message||'移除未完成，请重试。',4500)}
  docs=docs.filter(d=>d.id!==id);
  intakeBooks.delete(id);intakeState=null;
  if(manageId===id)manageId='';
  hide();if(!current)render(true);
  toast('已移除原刊与选篇预览');
}
async function intakeConfirm(){
  const st=intakeState;if(!st||st.busy)return;
  const id=st.bookId,book=st.book,doc=byId(id);
  if(!doc)return toast('这本原刊已不在书架中，请重新下载或导入。',4000);
  const want=[...st.selected].filter(i=>!st.locked.has(i)).sort((x,y)=>x-y);
  if(!want.length)return toast(st.locked.size?'没有新增篇目；已入库的篇目不会重复保存。':'请先勾选要加入书架的篇目。');
  if(book.format==='epub'&&typeof Splitter==='undefined')return toast('拆分组件未加载，请更新应用后重试。',4000);
  if(book.format!=='epub'&&typeof PdfSplit==='undefined')return toast('PDF 解析组件未加载，请更新应用后重试。',4000);
  st.busy=true;st.cancelled=false;st.error='';st.note='';st.task={text:'正在准备原刊文件…',loaded:0,total:-1};paintIntake();
  const stop=()=>{const e=new Error('已取消提取');e.cancelled=true;throw e};
  try{
    const src=await Intake.getSource(id);
    if(!src||!src.bytes)throw new Error('原刊文件已不在本机，请移除后重新下载或导入。');
    const bytes=src.bytes,cancelled=()=>st.cancelled===true;
    const rowsNew=[];
    if(book.format==='epub'){
      if(typeof Splitter.splitEpubSelectedAsync!=='function')throw new Error('当前版本不支持按篇提取，请更新应用后重试。');
      const picks=want.map(i=>({p:intakePreviewOf(book,i)}));
      if(picks.some(x=>!x.p||!x.p.href))throw new Error('选篇数据缺少篇目位置，请重新打开预览后再试。');
      const res=await Splitter.splitEpubSelectedAsync(bytes,picks.map(x=>x.p.href),prog=>{
        if(prog.phase==='unzip')st.task={text:'正在解压 EPUB…',loaded:0,total:-1};
        else if(prog.phase==='parse')st.task={text:`正在解析目录与章节…`,loaded:+prog.loaded||0,total:+prog.total||-1};
        else{const total=Math.max(1,+prog.total||picks.length);st.task={text:`正在提取所选篇目 ${Math.min((+prog.loaded||0)+1,total)}/${total}…`,loaded:Math.min(+prog.loaded||0,total),total}};
        paintIntake();
      },cancelled);
      if(cancelled())stop();
      const byHref=new Map(((res&&res.articles)||[]).map(a=>[a.href,a]));
      for(const i of want){
        const p=intakePreviewOf(book,i),a=byHref.get(p.href);
        if(!a)throw new Error(`未能提取《${p.title||'未命名篇目'}》，请重试。`);
        rowsNew.push({p,a});
      }
    }else{
      const picks=want.map(i=>intakePreviewOf(book,i));
      if(picks.some(p=>!p||!Number.isInteger(p.sectionIndex)))throw new Error('选篇数据缺少章节范围，请重新打开预览后再试。');
      let res;
      try{res=await PdfSplit.extract(bytes,picks.map(p=>p.sectionIndex),{maxPages:400,maxChars:doc.kind==='导入'?650000:1500000},t=>{st.task={text:t,loaded:0,total:-1};paintIntake()})}
      catch(e){if(doc.kind==='导入')throw importPdfError(e);throw e}
      if(cancelled())stop();
      const byIdx=new Map(((res&&res.sections)||[]).map(s=>[s.index,s]));
      for(let k=0;k<want.length;k++){
        const p=picks[k],s=byIdx.get(p.sectionIndex);
        if(!s)throw new Error(`未能提取《${p.title||'未命名篇目'}》，请重试。`);
        if(!String(s.text||'').trim())throw new Error(`《${p.title||'未命名篇目'}》没有可提取的文字，请改选其它篇目。`);
        rowsNew.push({p,a:{title:p.title||'',section:p.section||'',href:'',chars:+s.chars||0,words:+s.words||0,images:0,text:s.text||'',html:'',css:'',assets:[]}});
      }
    }
    if(cancelled())stop();
    let oldMeta=splitMetas.get(id)||null;
    if(!oldMeta){try{oldMeta=await splitIssue(id)}catch(e){}}
    const oldArticles=(oldMeta&&Array.isArray(oldMeta.articles)?oldMeta.articles:[]).map((a,i)=>({...a,index:a.index??i}));
    const oldRows=[];
    for(const a of oldArticles){const row=await splitArticle(`${id}:${a.index}`).catch(()=>null);if(row)oldRows.push(row)}
    const now=Date.now();
    const newArticles=rowsNew.map(({p,a})=>({index:p.index,title:p.title||a.title||'未命名篇目',section:a.section||p.section||'',chars:+a.chars||+p.chars||0,words:+a.words||+p.words||0,images:+a.images||(a.assets||[]).length||+p.images||0,diff:compactDiff(p.difficulty),subtitleZh:p.subtitleZh||'',introZh:p.introZh||'',href:p.href||a.href||''}));
    const merged=oldArticles.concat(newArticles).sort((x,y)=>x.index-y.index);
    const meta={id,title:doc.title,pub:doc.ebook?.pub||'',source:doc.source||'',topic:doc.topic||'',url:doc.url||'',date:doc.date||0,kind:doc.kind||'下载',added:doc.added||now,updated:now,count:merged.length,articles:merged};
    const newRows=rowsNew.map(({p,a})=>({id:`${id}:${p.index}`,issueId:id,index:p.index,title:p.title||a.title||'未命名篇目',section:a.section||p.section||'',href:p.href||a.href||'',html:a.html||'',css:a.css||'',text:a.text||'',assets:a.assets||[]}));
    await splitSave(meta,oldRows.concat(newRows));
    const selected=[...st.selected].sort((x,y)=>x-y);
    book.selected=selected;book.updated=Date.now();
    const bookRec=await Intake.putBook(book);
    intakeBooks.set(id,bookRec);
    const updated={...doc,intake:{...(doc.intake||{}),bookId:id,count:merged.length,size:doc.intake?.size||src.size||bytes.length,format:book.format,origin:book.origin||doc.intake?.origin||'download'}};
    await transact('readwrite',s=>s.put(updated));
    docs=docs.map(d=>d.id===id?updated:d);
    splitMetas.set(id,meta);registerSplitDocs(id,meta);
    st.busy=false;st.task=null;
    if(!current&&(tab==='home'||tab==='history'))render(true);
    toast(`已加入 ${newArticles.length} 篇，共 ${merged.length} 篇`,2800);
    await openIntakeList(id);
  }catch(e){
    st.busy=false;st.task=null;st.cancelled=false;
    if(e?.cancelled){paintIntake();toast('已取消提取');return}
    st.error=e?.message||'提取未完成，请重试。';
    paintIntake();toast(st.error,4500);
  }
}
async function intakeSaveAll(){
  const st=intakeState;if(!st||st.busy)return;
  const id=st.bookId,book=st.book,doc=byId(id);
  if(!doc)return toast('这本原刊已不在书架中，请重新导入。',4000);
  if((book.origin||doc.intake?.origin)!=='import')return toast('整本保存仅用于导入的文档。');
  st.busy=true;st.error='';st.note='';st.task={text:'正在整本保存…',loaded:0,total:-1};paintIntake();
  try{
    const src=await Intake.getSource(id);
    if(!src||!src.bytes)throw new Error('原刊文件已不在本机，请重新导入。');
    let d;
    if(book.format==='pdf'){
      try{d=await Importer.parse(new File([src.bytes],src.name||'document.pdf',{type:'application/pdf'}),t=>{st.task={text:t,loaded:0,total:-1};paintIntake()},{maxBytes:20*1024*1024,maxChars:650000,maxPages:400,sizeError:'文件超过 20 MB，暂不支持导入。',charError:'文件正文超过 65 万字符，暂不支持导入。'})}
      catch(e){throw importPdfError(e)}
    }else{
      if(typeof Ebooks==='undefined'||typeof Ebooks.parseEpub!=='function')throw new Error('EPUB 解析组件未加载，请更新应用后重试。');
      d=Ebooks.parseEpub(src.bytes);
    }
    const item={...doc,title:(d.title||doc.title||'未命名文档').slice(0,220),text:d.text||'',full:true};
    delete item.intake;delete item.ebook;
    if(d.warning)item.warning=d.warning;
    await transact('readwrite',s=>s.put(item));
    docs=docs.map(x=>x.id===id?item:x);
    await Intake.deleteBook(id).catch(()=>{});
    await Intake.deleteSource(id).catch(()=>{});
    intakeBooks.delete(id);intakeState=null;
    if(!current){tab='home';filter='导入';query='';render(true)}
    hide();
    toast('已整本保存，未拆分'+(d.warning?`（${d.warning}）`:''),4200);
    openDoc(item.id);
  }catch(e){
    st.busy=false;st.task=null;st.error=e?.message||'整本保存未完成，请重试。';
    paintIntake();toast(st.error,4500);
  }
}
function intakeListSheet(id){
  const d=byId(id),meta=splitMetas.get(id),book=intakeBooks.get(id);
  const files=(meta&&Array.isArray(meta.articles)?meta.articles:[]).map((a,i)=>({...a,index:a.index??i})).sort((x,y)=>x.index-y.index);
  const title=meta?.title||d?.title||'合订本';
  const pending=book?intakePending(book):0;
  const translating=typeof Intake!=='undefined'&&Intake.isTranslating(id);
  const list=files.map((a,i)=>{
    const p=intakePreviewOf(book,a.index);
    const sub=a.subtitleZh||p?.subtitleZh||p?.subtitleEn||'';
    const intro=a.introZh||p?.introZh||p?.introEn||'';
    const metaBits=[a.section?esc(a.section):'',difficulty({diff:a.diff}),a.words?`${a.words} 词 · 约 ${Math.max(1,Math.ceil(a.words/100))} 分钟`:`${a.chars||0} 字符`].filter(Boolean).join(' · ');
    return `<div class="splitRow"><button type="button" class="splitArticle" data-do="read" data-v="${esc(id+':'+a.index)}"><span class="no">${i+1}</span><span class="st"><strong>${esc(a.title)}</strong><small>${metaBits}</small>${sub?`<span class="sub">${esc(sub)}</span>`:''}${intro?`<span class="intro">${esc(intro)}</span>`:''}</span>${icon('arrow')}</button>${ib('confirmDelete','trash','移除这一篇',id+':'+a.index)}</div>`;
  }).join('');
  const trans=pending?`<div class="row"><span class="meta grow">${pending} 项副题/简介${translating?'正在翻译…':'待翻译'}</span>${btn('intakeTranslate',icon('sync')+(translating?'翻译中…':'翻译副题与简介'),'link',id,'')}</div>`:'';
  const adjust=d?`<div class="row">${btn('intakeAdd',icon('list')+'调整选篇','secondary wide',id)}</div>`:'';
  return head('合订本选篇')+`<div class="splitHead"><h2>${esc(title)}</h2><p>共 ${files.length} 篇 · 可离线阅读所选篇目${book?.format==='epub'?'原文、配图与版式':''}</p></div>`+trans+adjust+`<div class="splitList">${list||'<p class="meta">还没有加入任何篇目。</p>'}</div>`;
}
function paintIntakeList(){
  if(modal!=='intakeList'||!splitViewId)return;
  const top=sheet.scrollTop;
  sheet.innerHTML=intakeListSheet(splitViewId);sheet.scrollTop=top;
}
async function openIntakeList(id){
  const d=byId(id);
  if(!d)return toast('这篇内容已不在本机，请重新下载或导入。',4000);
  let meta=null;
  try{meta=await splitInfo(id)}
  catch(e){return toast(e?.message||'拆分存储不可用，请检查系统 WebView 的存储空间。',4000)}
  if(!meta){hide();return toast('选篇记录已不存在，请移除原刊后重新下载或导入。',4000)}
  if(typeof Intake!=='undefined'&&!intakeBooks.has(id)){
    try{const b=await Intake.getBook(id);if(b)intakeBooks.set(id,b)}catch(e){}
  }
  registerSplitDocs(id,meta);
  splitViewId=id;intakeState=null;
  show('intakeList',intakeListSheet(id));
  intakeResume(id,false);
}
function openIntake(id){
  const d=byId(id);
  if(!d)return toast('这篇内容已不在本机，请重新下载或导入。',4000);
  if(d.intake&&d.intake.count)return openIntakeList(id);
  return openIntakePreview(id);
}
function intakeOnTranslated(){
  if(typeof Intake==='undefined')return;
  const ids=new Set([...intakeBooks.keys()]);
  if(intakeState)ids.add(intakeState.bookId);
  if(splitViewId)ids.add(splitViewId);
  for(const id of ids){
    const b=intakeBooks.get(id);
    if(b&&intakePending(b)>0&&!Intake.isTranslating(id))intakeResume(id,false).then(res=>{
      if(!res)return;
      if(intakeState&&intakeState.bookId===id&&modal==='intake'&&!intakeState.busy)paintIntake();
    });
  }
}
window.addEventListener('translationmodelready',intakeOnTranslated);
window.addEventListener('translationready',intakeOnTranslated);
function guardRich(root){
  for(const el of Array.from(root.querySelectorAll('*'))){
    const tag=el.localName;
    if(/^(script|style|iframe|object|embed|form|input|button|select|textarea|link|meta|base|audio|video|source|track|canvas)$/.test(tag)){el.remove();continue}
    for(const attr of Array.from(el.attributes)){
      const name=attr.name.toLowerCase(),value=(attr.value||'').trim();
      if(name.startsWith('on')||name==='srcdoc'||name==='srcset'||name==='formaction'||name==='action'||name==='ping'||name==='background'||name==='poster'){el.removeAttribute(attr.name);continue}
      if(name==='style'&&/url\s*\(|expression\s*\(|javascript\s*:|@import/i.test(value)){el.removeAttribute(attr.name);continue}
      if(name==='src'||name==='href'||name==='xlink:href'){
        if(tag==='img'&&name==='src'&&/^blob:/i.test(value))continue;
        if(tag==='image'&&(name==='href'||name==='xlink:href')&&/^blob:/i.test(value))continue;
        if(tag==='a'&&name==='href'&&/^(?:https?:|mailto:|tel:|#)/i.test(value))continue;
        if(tag==='use'&&name==='href'&&value.startsWith('#'))continue;
        el.removeAttribute(attr.name);
      }
    }
    if(tag==='img')el.setAttribute('decoding','async');
    if(tag==='a'){el.removeAttribute('target');el.removeAttribute('download')}
  }
}
const swapAssets=(text,urls)=>String(text||'').replace(/jd-asset:(\d+)/g,(m,n)=>urls[+n]||'');
function manageSheet(id){
  const d=byId(id);if(!d)return '';
  let extra='',progress='';
  if(d.intake){
    if(splitBusy?.id===id)progress=taskProgressHtml(splitBusy);
    extra=btn('intakeAdd',icon('list')+(d.intake.count?'调整选篇':'选择要加入书架的篇目'),'',id)+(d.intake.count?btn('intakeList',icon('book')+'合订本选篇','',id):'');
    if(splitError&&splitBusy?.id!==id)extra+=`<p class="meta failed" role="alert">${esc(splitError)}</p>`;
  }else if(d.ebook?.format==='epub'){
    const meta=splitMetas.get(id);
    if(splitBusy?.id===id)progress=taskProgressHtml(splitBusy);
    else if(meta)extra=btn('splitList',icon('book')+`单篇阅读 · ${meta.articles.length} 篇`,'',id)+btn('splitEbook',icon('sync')+'重新拆分','link',id);
    else extra=btn('splitOpen',icon('list')+'拆分为单篇阅读','',id)+'<p class="meta">首次拆分需重新下载本期 EPUB，之后可离线按篇阅读原文与配图；图片较多时会占用本机存储。</p>';
    if(splitError&&splitBusy?.id!==id)extra+=`<p class="meta failed" role="alert">${esc(splitError)}</p>`;
  }else if(d.split){
    extra='<p class="meta">移除这一篇不会影响原刊和其它篇目，也不会删除生词本；之后可在原刊选篇中重新加入。</p>';
  }
  const readLabel=d.intake?(d.intake.count?'继续阅读已选篇目':'选择要加入书架的篇目'):'继续阅读';
  return head(d.title)+progress+'<div class="smallMenu">'+btn('read',icon(d.intake?'list':'book')+readLabel,'',id)+(d.kind==='下载'&&!d.full&&!d.intake&&Nasa.permalink(d.url)?btn('discoverPreview',icon('download')+'补全正文','',Nasa.permalink(d.url)):'')+(history[id]?btn('clearHistory',icon('clock')+'清除阅读进度','',id):'')+(d.kind!=='精选'?btn('confirmDelete',icon('trash')+(d.intake?'移除原刊':'从书架移除'),'danger',id):'')+'</div>'+extra;
}
function paintManage(id){
  if(modal!=='manage'||manageId!==id)return;
  if(splitBusy&&patchTaskProgress(splitBusy))return;
  const top=sheet.scrollTop;sheet.innerHTML=manageSheet(id);sheet.scrollTop=top;
}
async function manage(id){
  if(!byId(id))return;
  manageId=id;splitError='';
  show('manage',manageSheet(id));
  if(byId(id).ebook?.format==='epub'&&!byId(id).intake&&!splitMetas.has(id)){
    try{const meta=await splitIssue(id);splitMetas.set(id,meta);if(meta)registerSplitDocs(id,meta)}
    catch(e){splitError=e?.message||'拆分存储不可用，请检查系统 WebView 的存储空间。'}
    paintManage(id);
  }
}
function findDocument(url){
  return docs.find(d=>d.kind==='下载'&&(d.url===url||Nasa.permalink(d.url)===url||d.aliases?.includes(url)));
}
async function putDocument(article,requested){
  const old=findDocument(article.url)||findDocument(requested);
  const aliases=[...new Set([...(old?.aliases||[]),Nasa.permalink(old?.url),requested].filter(u=>u&&u!==article.url))];
  const item=old?.full?{...old,aliases}:{...article,aliases,id:old?.id||'news-'+uid(),added:Date.now()};
  await transact('readwrite',store=>store.put(item));
  docs=[item,...docs.filter(d=>d.id!==item.id)];
  return !old?.full;
}
const discovery=createDiscovery({$,esc,icon,btn,head,blank,show,hide,toast,read,save,findDocument,putDocument,documentInfo,difficulty,levelNames,
  goDiscover(){if(current)exitReader();if(tab!=='discover'){tab='discover';render()}},
  refreshShelf(){if(!current&&(tab==='home'||tab==='history'))render(true)}
});

function splitArticleDelete(id){
  return splitStore().then(db=>new Promise((resolve,reject)=>{
    const tx=db.transaction('articles','readwrite');tx.objectStore('articles').delete(id);
    tx.oncomplete=()=>resolve();tx.onabort=tx.onerror=()=>reject(tx.error||new Error('删除单篇内容失败'));
  }));
}
async function removeDoc(id,opts={}){
  const d=byId(id);if(!d||d.kind==='精选')return false;
  const nextHistory={...history};delete nextHistory[id];
  const nextMarks=marks.filter(m=>m.id!==id);
  if(!save('history',nextHistory)||!save('marks',nextMarks)){save('history',history);save('marks',marks);return false}
  try{await transact('readwrite',s=>s.delete(id))}
  catch(e){save('history',history);save('marks',marks);if(!opts.batch)toast(e?.message||'未能从书架移除，请重试。',4500);return false}
  delete history[id];marks.length=0;marks.push(...nextMarks);docs=docs.filter(doc=>doc.id!==id);
  if(splitBusy?.id===id)splitBusy.cancelled=true;
  let msg='已从书架移除，生词仍保留';
  if(d.split){
    const issueId=d.split.issueId,idx=d.split.index,docId=d.id;
    delete splitDocs[docId];save('splitDocs',splitDocs);
    try{await splitArticleDelete(docId)}catch(e){}
    let meta=splitMetas.get(issueId)||null;
    if(!meta){try{meta=await splitIssue(issueId)}catch(e){}}
    let remaining=0;
    if(meta&&Array.isArray(meta.articles)){
      meta.articles=meta.articles.filter(a=>(a.index??0)!==idx);
      remaining=meta.articles.length;meta.count=remaining;meta.updated=Date.now();
      try{
        if(remaining){await splitPutMeta(meta);splitMetas.set(issueId,meta)}
        else{await splitDelete(issueId);splitMetas.delete(issueId)}
      }catch(e){}
    }
    try{
      let book=intakeBooks.get(issueId)||null;
      if(!book&&typeof Intake!=='undefined')book=await Intake.getBook(issueId).catch(()=>null);
      if(book){
        book.selected=(book.selected||[]).filter(x=>+x!==+idx);book.updated=Date.now();
        await Intake.putBook(book).catch(()=>{});intakeBooks.set(issueId,book);
      }
    }catch(e){}
    const parent=docs.find(x=>x.id===issueId);
    if(parent&&parent.intake){
      const updated={...parent,intake:{...parent.intake,count:remaining}};
      try{await transact('readwrite',s=>s.put(updated));docs=docs.map(x=>x.id===issueId?updated:x)}catch(e){}
    }
    msg='已从单篇书架移除，原刊与其它篇目仍保留，之后可在原刊选篇中重新加入';
  }else if(d.intake){
    intakeBooks.delete(id);if(intakeState?.bookId===id)intakeState=null;
    Intake.deleteBook(id).catch(()=>{});Intake.deleteSource(id).catch(()=>{});
    if(splitViewId===id)splitViewId='';
    msg='已移除原刊，已选篇目仍保留在书架';
  }else if(d.ebook){
    msg='已从书架移除，已拆出的单篇与生词仍保留';
  }
  if(manageId===id)manageId='';
  if(!opts.batch){hide();render(true);toast(msg)}
  return true;
}
// ---- 0.5.0 单词水平小测（阶段 C）：自陈先验 → 自适应选题 → 端上校准与个性化 --------
let wordSession=null;
function wordTestSettings(){
  if(typeof WordTest==='undefined')return '';
  const has=WordTest.hasResult();
  const prog=typeof WordTest.progress==='function'?WordTest.progress():null;
  let html='';
  if(prog)html+=`<p class="meta">单词水平测试进行中：已答 ${prog.answered} / ${prog.total} 题，进度已保留。</p>`+btn('wordTestResume',icon('words')+'继续单词水平测试','secondary wide');
  if(has)html+=`<p class="meta">当前单词水平约 ${WordTest.targetLevel()} 星 · 阅读难度偏移 ${WordTest.starOffset()>0?'+':''}${WordTest.starOffset()} 星</p>`;
  return html+btn('wordTest',icon('words')+'单词水平小测'+(has?' · 重测':''),'secondary wide');
}
function wordTestIntro(){
  if(typeof WordTest==='undefined')throw new Error('单词小测组件未加载，请更新应用后重试。');
  try{WordTest.markIntroSeen()}catch(e){}
  const st=WordTest.result(),prior=WordTest.PRIORS||{},keys=Object.keys(prior);
  const desc={cet4:'大学英语四级',cet6:'大学英语六级',kaoyan:'考研英语'};
  const priorBtns=keys.map(k=>btn('wordTestStart',`我是${esc(desc[k]||prior[k].label)}水平`,'primary wide',k)).join('');
  const hist=st&&Array.isArray(st.history)&&st.history.length?`<p class="meta">已测 ${st.history.length} 次，上次能力估计 θ=${Number(st.thetaTest).toFixed(2)}。</p>`:'';
  const prog=typeof WordTest.progress==='function'?WordTest.progress():null;
  const resume=prog?`<p class="meta">上次进度已保留：已答 ${prog.answered} / ${prog.total} 题。</p>`+btn('wordTestResume',icon('words')+'继续上次测试','primary wide'):'';
  show('wordtestIntro',head('单词水平小测')+`<p class="sheetText">用约 2 分钟做一组四选一选词题（最多 30 题，信息足够时会提前结束）。题目会自动挑在与你水平相近的词，用来估算你的外刊阅读词汇水平。结果只保存在本机，用于微调文章难度星级与选篇推荐，不会上传，也不需要账号。中途退出会保留进度，可在首页「学习概览」或「阅读设置」里继续。</p>${resume}<p class="sheetText">先选一个最接近的起点：</p><div class="column">${priorBtns}</div>${hist}<div class="row">${btn('close','返回','secondary wide')}${st?btn('wordTestForget','清除记录','link wide'):''}</div>`);
}
async function wordTestResume(){
  if(typeof WordTest==='undefined')throw new Error('单词小测组件未加载，请更新应用后重试。');
  if(typeof WordTest.resume!=='function')return wordTestIntro();
  try{await WordTest.loadBank()}catch(e){throw new Error(e&&e.message?e.message:'题库加载失败，请稍后重试。')}
  let r;try{r=WordTest.resume()}catch(e){r=null}
  if(!r){toast('没有可继续的测试进度');return wordTestIntro()}
  if(r.done){wordSession=null;return wordTestResultView()}
  if(!r.question){wordSession=null;return wordTestIntro()}
  wordSession={question:r.question,startedAt:Date.now()};
  wordTestQuestionView();
}
async function wordTestStart(prior){
  if(typeof WordTest==='undefined')throw new Error('单词小测组件未加载，请更新应用后重试。');
  try{await WordTest.loadBank()}catch(e){throw new Error(e&&e.message?e.message:'题库加载失败，请稍后重试。')}
  let r;try{r=WordTest.start(prior)}catch(e){throw new Error(e&&e.message?e.message:'题库加载失败，请稍后重试。')}
  if(r.done){wordSession=null;return wordTestResultView()}
  wordSession={question:r.question,startedAt:Date.now()};
  wordTestQuestionView();
}
function wordTestQuestionView(){
  const q=wordSession&&wordSession.question;if(!q)return wordTestIntro();
  const opts=q.options.map((text,i)=>`<button type="button" class="answer wordOption" data-do="wordAnswer" data-v="${i}"><b>${'ABCD'[i]}</b><span>${esc(text)}</span></button>`).join('');
  const pct=q.total?Math.round(q.answered*100/q.total):0;
  show('wordtest',head('单词小测')+`<div class="wordProgress" role="progressbar" aria-label="小测进度" aria-valuemin="0" aria-valuemax="${q.total}" aria-valuenow="${q.answered}"><i style="width:${pct}%"></i></div><div class="row wordMeta"><span class="meta grow">第 ${q.number} / ${q.total} 题</span><span class="meta">${q.prior?esc('起点：'+q.prior.label):'自适应'}</span></div><p class="sheetText">选出与单词意思最接近的一项；不认识也可以选最后一项。</p><div class="wordBig">${esc(q.word)}</div><div class="answers">${opts}<button type="button" class="answer wordOption skip" data-do="wordAnswer" data-v="-1"><b>?</b><span>不认识 / 没把握</span></button></div><p class="meta">退出会保留进度，可在首页「学习概览」或「阅读设置」里继续。</p><div class="row">${btn('wordTestQuit','退出小测','link wide')}</div>`);
}
function wordAnswer(choice){
  if(!wordSession||!wordSession.question||typeof WordTest==='undefined')return wordTestIntro();
  const elapsed=Date.now()-(wordSession.startedAt||Date.now());
  let r;try{r=WordTest.answer(Number(choice),elapsed)}catch(e){wordSession=null;throw e}
  if(r.done){wordSession=null;return wordTestResultView()}
  wordSession={question:r.question,startedAt:Date.now()};
  wordTestQuestionView();
}
function wordTestResultView(){
  if(typeof WordTest==='undefined')throw new Error('单词小测组件未加载，请更新应用后重试。');
  const r=WordTest.result();if(!r){wordTestIntro();return}
  const t=Number(r.targetLevel)||3,b=r.band||WordTest.recommendBand(),off=Number(r.offsetStars)||0;
  const rounded=Math.max(1,Math.min(5,Math.round(t)));
  const stars='★'.repeat(rounded)+'☆'.repeat(5-rounded);
  const conf=r.se<0.3?'较高':r.se<0.6?'中等':'偏低';
  const pseudo=r.pseudoAsked?` · 伪词识别 ${r.pseudoAsked-r.pseudoWrong} / ${r.pseudoAsked}`:'';
  show('wordtestResult',head('单词水平小测结果')+`<div class="wordResult"><div class="label">你的外刊阅读词汇水平</div><div class="stars big" aria-label="约 ${t} 星">${stars}</div><div class="wordScore">约 ${t} 星</div><p class="meta">建议选篇目标星级带：${b.low}–${b.high} 星 · 能力估计 θ=${Number(r.theta).toFixed(2)}（标准误 ${Number(r.se).toFixed(2)}，置信${conf}）</p><p class="meta">答对 ${r.real} 题 · 共 ${r.total} 题${pseudo}</p></div><p class="sheetText">阅读难度已按你的水平微调：较原始星级偏移 ${off>0?'+':''}${off} 星（上限 ±0.7 星）；选篇推荐会优先挑接近 ${b.low}–${b.high} 星的文章。之后查词与读后反馈会继续小幅校准。${r.guess?'本次检测到较多猜测，结果偏保守，仅供参考。':''}记录只保存在本机。</p><div class="row">${btn('wordTestIntro','重新测试','secondary grow')}${btn('close','完成','primary grow')}</div><div class="row">${btn('wordTestForget','清除测试记录','link wide')}</div>`);
  if(!current)render(true);
}
function wordTestForgetConfirmView(){
  show('wordTestForget',head('清除单词小测记录？')+'<p class="sheetText">将删除本机上的测试结果与答题校准记录，文章难度将恢复为原始星级，选篇推荐也会回到默认目标。此操作不影响生词本、书签与阅读进度。</p><div class="row">'+btn('close','取消','secondary grow')+btn('wordTestForgetDo','确认清除','primary grow')+'</div>');
}
function wordTestForgetDo(){
  if(typeof WordTest!=='undefined')WordTest.forget();
  wordSession=null;hide();render(true);toast('已清除单词小测记录');
}
function wordTestQuit(){
  wordSession=null;hide();if(!current)render(true);
  const prog=typeof WordTest!=='undefined'&&typeof WordTest.hasProgress==='function'&&WordTest.hasProgress();
  toast(prog?'已退出小测，进度已保留；可在首页「学习概览」或「阅读设置」里继续。':'已退出小测；可在首页「学习概览」或「阅读设置」里重新开始。',4200);
}
function wordTestSkip(){
  if(typeof WordTest!=='undefined'){try{WordTest.markIntroSeen()}catch(e){}}
  hide();if(!current)render(true);
}
function wordFeedbackPrompt(){
  show('wordFeedback',head('这篇读起来怎么样？')+'<p class="sheetText">你的反馈会小幅调整阅读难度（只保存在本机）。</p><div class="row">'+btn('wordFeedback','太简单','secondary grow','easy')+btn('wordFeedback','刚好','primary grow','just')+btn('wordFeedback','太难','secondary grow','hard')+'</div><div class="row">'+btn('close','跳过','link wide')+'</div>');
}
function wordFeedback(kind){
  if(typeof WordTest==='undefined'||!WordTest.hasResult()){hide();return}
  const ok=WordTest.recordFeedback(kind);
  hide();
  if(ok)toast(kind==='easy'?'已记录：太简单':kind==='hard'?'已记录：太难':'已记录：刚刚好');
  if(!current)render(true);
}
function about(){show('about',head('笺读 · 外刊英语精读')+`<p class="sheetText">试用版 ${appVersion}　·　${lexCount.toLocaleString()} 个离线词头<br>三篇原创练习与六道题。带虚线的词有精选注释，其他词显示本地规则提示或常用词典义。</p><div class="label">阅读难度</div><p class="sheetText">所有来源都按统一的英文难度模型分为一到五星，星越多越难：以 ECDICT 考试大纲词表与 NAWL 学术词表统计纲外词率、学术词率，结合平均句长、长句率与篇章衔接词综合评分（切点 15 / 32 / 52 / 60）。标有「预估」时仅依据摘要、标题或旧版片段，下载全文后会重新计算。</p><div class="label">单词水平小测</div><p class="sheetText">可选的端上自适应选词小测（最多 30 题，约 2 分钟）：从自选的四级、六级或考研起点开始，用四选一三参数 IRT 模型（猜测率 0.25、EAP 能力估计、Fisher 信息选题）估算词汇水平；完成后以有界偏移（±0.7 星）微调文章难度星级，并调整选篇推荐的目标星级带，答题用时、查词与读后反馈会继续小幅校准。结果只保存在本机，可在首页「学习概览」或「阅读设置」中开始、继续、重测或清除。</p><div class="label">本机数据</div><p class="sheetText">导入文档、下载的外刊合订本、选篇预览与原刊文件、已选篇目、学习记录与笔记保存在当前应用内。下载或导入 EPUB 与带可用大纲的 PDF 时会先显示篇目预览：只有勾选的篇目会提取并加入书架；没有可用大纲的 PDF 会整本保存并提示未拆分。移除原刊只删除原刊文件与选篇预览，已加入书架的篇目、进度与书签不受影响；删除单篇不影响原刊与其它篇目。书架的「管理」模式支持多选批量删除并显示预计释放空间。外刊目录会缓存在本机，并在 GitHub 匿名接口限流时回退到缓存或内置目录快照，稍后自动重试。清除应用数据或卸载会删除全部本机数据。仅在刷新目录或确认下载时访问外刊来源。目录缓存标题、摘要和阅读指标，全文保存后可离线精读。点段号后可呼出整段译文：左右翻页时上滑查看、下滑关闭；上下滚动时左滑或右滑呼出，反向滑回关闭。精选与笺读双语使用配套译文，其他文章通过 Google ML Kit 在本机翻译，首次下载模型需要联网。查看原文时交给浏览器打开。</p><div class="label">开源组件与文章来源</div><p class="sheetText">ECDICT · MIT，NAWL · CC BY-SA 4.0，fflate · MIT，PDF.js · Apache 2.0。难度词表及其派生分片随安装包与源码提供，许可文件也随附。外刊文章来自 ${Nasa.sources.map(s=>s.name).join('、')} 的公开页面；外刊杂志合订本通过 GitHub 公开仓库 awesome-english-ebooks 获取，版权归原出版方所有。</p>`+`<div class="row">${btn('backup',icon('download')+'数据备份与迁移','secondary grow')}${btn('close','知道了','primary grow')}</div>`)}
function manageToggle(){manageMode=!manageMode;manageSel.clear();render(true)}
function managePick(id){const d=byId(id);if(!d||d.kind==='精选')return;if(manageSel.has(id))manageSel.delete(id);else manageSel.add(id);render(true)}
function manageAll(v){
  const list=knownDocs().filter(d=>(filter==='全部'||d.kind===filter)&&(!query||[d.title,d.zh,d.topic,d.source,documentInfo(d).intro,d.intro||'',d.text].join(' ').toLowerCase().includes(query.toLowerCase())));
  if(v==='1'){manageSel.clear();for(const d of list)if(d.kind!=='精选')manageSel.add(d.id)}
  else manageSel.clear();
  render(true);
}
function manageDeleteView(){
  const ids=[...manageSel].filter(id=>byId(id));
  if(!ids.length)return toast('请先勾选要删除的文章');
  const bytes=ids.reduce((s,id)=>s+docBytes(byId(id)),0);
  show('batchDelete',head('删除所选文章？')+`<p class="sheetText">将删除所选 ${ids.length} 篇的本机正文、进度和书签，预计释放约 ${ebookSize(bytes)}。若包含原刊，只移除原刊文件与选篇预览，已加入书架的篇目仍保留；删除单篇不影响原刊及其它篇目，之后可在原刊选篇中重新加入。生词本不受影响。</p><div class="row">${btn('close','取消','secondary grow')}${btn('manageDeleteConfirm','确认删除','primary grow')}</div>`);
}
async function manageDeleteRun(){
  const ids=[...manageSel].filter(id=>byId(id));
  if(!ids.length){hide();return toast('没有可删除的文章')}
  let n=0;
  for(const id of ids){const ok=await removeDoc(id,{batch:true}).catch(()=>false);if(ok)n++}
  manageSel.clear();manageMode=false;hide();if(!current)render(true);
  toast(`已删除 ${n} 篇`+(n<ids.length?`，${ids.length-n} 篇未能删除`:''));
}
async function action(a,v,b){
  if(a.startsWith('discover'))return discovery.action(a,v);
  switch(a){
    case 'close':hide();break;
    case 'back':back();break;
    case 'tab':hide();manageMode=false;manageSel.clear();tab=v;render();break;
    case 'addPublication':show('addPublication',head('添加外刊')+
      `<p class="sheetText">从「发现」选文，粘贴或分享 ${Nasa.sources.map(s=>s.name).join('、')} 的公开英文文章链接，或下载外刊杂志合订本。确认下载后，EPUB 与带大纲的 PDF 会先显示选篇预览，勾选并加入书架的篇目可在「书架 · 下载」离线阅读；没有可用大纲的 PDF 会整本保存并提示未拆分。</p>`+
      '<div class="smallMenu">'+btn('tab',icon('compass')+'从发现选文','','discover')+btn('discoverPaste',icon('plus')+'粘贴文章链接')+btn('ebooks',icon('book')+'外刊杂志')+btn('import',icon('doc')+'导入本地文档')+'</div><p class="meta">也可导入 EPUB、TXT、DOCX、PPTX 和文字型 PDF，保存在「书架 · 导入」；EPUB 与带大纲的 PDF 会先选择篇目。</p>');break;
    case 'ebooks':openEbooks();break;
    case 'ebookRefresh':return loadEbooks(true);
    case 'ebookOlder':return loadOlderEbooks(v);
    case 'ebookDownload':return downloadEbook(v);
    case 'ebookRead':{const d=byId(v);if(d)return openDoc(d.id);break}
    case 'splitOpen':return splitOpen(v);
    case 'splitEbook':return splitEbook(v);
    case 'splitList':return openSplitList(v);
    case 'intakeOpen':case 'intakeAdd':return openIntakePreview(v);
    case 'intakeList':return openIntakeList(v);
    case 'intakeToggle':intakeToggle(v);break;
    case 'intakeConfirm':return intakeConfirm();
    case 'intakeCancel':if(intakeState){intakeState.cancelled=true;toast('正在取消提取…')}break;
    case 'intakeTranslate':return intakeTranslate(v);
    case 'intakeSaveAll':return intakeSaveAll();
    case 'intakeRemoveSource':intakeDeleteConfirm();break;
    case 'intakeRemoveConfirm':return intakeRemoveSource();
    case 'intakeBack':if(intakeState)openIntakePreview(intakeState.bookId);break;
    case 'studyPeriod':
      if(!JDStudy.periods.includes(+v))break;
      studyPeriod=+v;
      for(const button of document.querySelectorAll('#overview [data-do="studyPeriod"]'))button.setAttribute('aria-pressed',String(button===b));
      refreshOverview();break;
    case 'paragraph':case 'paragraphStatus':chooseParagraph(b);break;
    case 'translateDownload':case 'translateRetry':return translateParagraph(a==='translateDownload');
    case 'filter':filter=v;if(manageMode){manageMode=false;manageSel.clear()}render();break;
    case 'read':openDoc(v);break;
    case 'about':about();break;
    case 'wordTest':case 'wordTestIntro':wordTestIntro();break;
    case 'wordTestResume':return wordTestResume();
    case 'wordTestSkip':wordTestSkip();break;
    case 'wordTestStart':return wordTestStart(v);
    case 'wordAnswer':wordAnswer(v);break;
    case 'wordTestQuit':wordTestQuit();break;
    case 'wordTestForget':wordTestForgetConfirmView();break;
    case 'wordTestForgetDo':wordTestForgetDo();break;
    case 'wordFeedback':wordFeedback(v);break;
    case 'backup':backupNote='';pendingBackup=null;backup();break;
    case 'backupExport':return exportBackup();
    case 'backupImport':backupFile.value='';backupFile.click();break;
    case 'backupCancel':pendingBackup=null;backup();break;
    case 'backupConfirm':return confirmBackupImport();
    case 'manage':manage(v);break;
    case 'manageToggle':manageToggle();break;
    case 'managePick':managePick(v);break;
    case 'manageAll':manageAll(v);break;
    case 'manageDelete':manageDeleteView();break;
    case 'manageDeleteConfirm':return manageDeleteRun();
    case 'clearHistory':delete history[v];save('history',history);hide();render(true);toast('阅读进度已清除');break;
    case 'confirmDelete':{
      const d=byId(v),size=docBytes(d),split=!!d?.split,isIntake=!!d?.intake,isBook=!!(isIntake||d?.ebook),cnt=d?.intake?.count||0;
      const title=split?'移除这一篇？':(isBook?'移除原刊？':'从书架移除？');
      const text=split?`将移除这篇的本机正文、阅读进度和书签，预计释放约 ${ebookSize(size)}。原刊与其它篇目不受影响，之后可在原刊选篇中重新加入；生词本不受影响。`
        :(isIntake?`将删除这本原刊的本机文件与选篇预览，预计释放约 ${ebookSize(size)}，并清除它的阅读进度。${cnt?`已加入书架的 ${cnt} 篇仍会保留，可继续离线阅读。`:'不会影响其它文章与生词本。'}移除后无法再补选或重拆，如需其它篇目请重新下载或导入原刊。`
        :(isBook?`将删除这本外刊的本机文件，预计释放约 ${ebookSize(size)}，并清除它的阅读进度。${d?.ebook?.format==='epub'?'已拆出的单篇仍保留在书架。':''}生词本不受影响。`
        :`将清除这篇文章的本机正文、进度和书签${size?`，预计释放约 ${ebookSize(size)}`:''}。生词本不受影响。`));
      show('delete',head(title)+`<p class="sheetText">${text}</p><div class="row">${btn('close','取消','secondary grow')}${btn('delete','确认移除','primary grow',v)}</div>`);break;
    }
    case 'delete':await removeDoc(v);break;
    case 'import':show('import',head('导入文档')+'<p class="sheetText">支持 EPUB、DOCX、PPTX、PDF、TXT。每份不超过 20 MB、65 万字符，PDF 和幻灯片最多 400 页。EPUB 与带大纲的 PDF 会先给出篇目预览：勾选要加入书架的篇目后提取，也可整本保存；没有可用大纲的 PDF 会整本入库并提示未拆分。扫描件请先做 OCR。</p>'+btn('choose',icon('doc')+'从设备选择文件','primary wide'));break;
    case 'choose':hide();file.value='';file.click();break;
    case 'search':show('search',head('搜索书架')+`<div class="searchbox"><input id="q" placeholder="标题、主题或正文" type="search" maxlength="80" value="${esc(query)}">${btn('doSearch','搜索','primary')}</div>`);$('#q').focus();break;
    case 'doSearch':query=$('#q').value.trim();filter='全部';if(manageMode){manageMode=false;manageSel.clear()}hide();render();break;
    case 'clearSearch':query='';if(manageMode){manageMode=false;manageSel.clear()}render();break;
    case 'next':case 'prev':step(a==='next'?1:-1);break;
    case 'finish':{exitReader(true);if(typeof WordTest!=='undefined'&&WordTest.hasResult())wordFeedbackPrompt();else toast('已完成阅读');break}
    case 'contents':contents();break;
    case 'toAnchor':clearParagraph();hide();restore(+v);break;
    case 'bookmark':bookmark(position);break;
    case 'markWord':bookmark(record.at);hide();break;
    case 'noteMark':{const m=marks.find(m=>m.uid===v);if(m)show('markNote',head('书签笔记')+`<blockquote class="quote">${esc(m.line)}</blockquote><textarea id="markNote" maxlength="500" placeholder="写下这句话给你的想法、疑问或译文…">${esc(m.note||'')}</textarea><p class="sheetText">笔记只保存在本机，和这条书签放在一起。</p><div class="row">${btn('close','取消','secondary grow')}${btn('saveMarkNote','保存笔记','primary grow',m.uid)}</div>`);break}
    case 'saveMarkNote':{const m=marks.find(m=>m.uid===v);if(!m)break;const note=$('#markNote').value.trim();if(note)m.note=note;else delete m.note;save('marks',marks);hide();if(!current)render(true);toast(note?'书签笔记已保存':'已清除书签笔记');break}
    case 'unmark':{const i=marks.findIndex(m=>m.uid===v);if(i>=0)marks.splice(i,1);save('marks',marks);render(true);toast('书签已移除');break}
    case 'jump':{const m=marks.find(m=>m.uid===v);if(m)openDoc(m.id,m.at);break}
    case 'progress':show('progress',head('跳转进度')+`<div class="block"><span class="label" id="pv">${percent}%</span><input aria-label="阅读百分比" type="range" id="seek" min="0" max="100" value="${percent}"></div>`+btn('seek','跳转','primary wide'));$('#seek').oninput=e=>$('#pv').textContent=e.target.value+'%';break;
    case 'seek':{const value=+$('#seek').value/100;hide();if(isPaged())movePage(Math.round(value*(pages-1)));else track.scrollTop=value*(track.scrollHeight-track.clientHeight);capture();break}
    case 'settings':settings();break;
    case 'pref':case 'size':{
      capture();
      if(a==='size')prefs.size=clamp(prefs.size+(+v),15,34);else{const [key,value]=v.split(':');prefs[key]=key==='spacing'?+value:value}
      if(v.startsWith('mode:')){clearParagraph();start=null}
      theme();restore();save('prefs',prefs);settings();break}
    case 'toggleWord':{
      const i=words.findIndex(w=>w.uid===record.uid);
      if(i>=0){words.splice(i,1);toast('已移出生词本')}else{words.unshift(record);toast('已加入生词本')}
      save('words',words);if(!current){hide();render(true)}else wordPanel();break}
    case 'wordDetail':record=words.find(x=>x.uid===v);if(record)wordPanel();break;
    case 'wordJump':openDoc(record.id,record.at);break;
    case 'note':show('note',head('记下自己的理解')+`<textarea id="mine" maxlength="500" placeholder="这个词在本句中指……">${esc(record.mine||'')}</textarea><p class="sheetText">笔记会和原句一起保存在生词本。</p>`+btn('saveNote','保存笔记','primary wide'));break;
    case 'saveNote':record.mine=$('#mine').value.trim();if(!words.some(w=>w.uid===record.uid))words.unshift(record);save('words',words);if(!current)render(true);wordPanel();break;
    case 'review':reviewIds=words.filter(w=>w.due<=Date.now()).map(w=>w.uid);if(!reviewIds.length)reviewIds=words.map(w=>w.uid);reviewAt=0;review();break;
    case 'reveal':review(true);break;
    case 'rate':{const w=words.find(x=>x.uid===reviewIds[reviewAt++]);w.level=+v?Math.min(6,w.level+1):0;w.due=Date.now()+[10/1440,1,3,7,14,30,60][w.level]*86400000;save('words',words);review();break}
    case 'source':{
      const link=Nasa.permalink(v||current?.url);
      if(link){
        const a=document.createElement('a');a.href=link;a.rel='noopener noreferrer';if(!navigator.userAgent.includes('JianDu/'))a.target='_blank';a.click();
      }
      break}
    case 'quiz':{const q=v===''?Math.max(0,current.quiz.findIndex((_,i)=>scores[current.id]?.[i]==null)):+v;quiz(q,scores[current.id]?.[q]??-1);break}
    case 'answer':{const [q,answer]=v.split(',').map(Number);quiz(q,answer);break}
    case 'retry':delete scores[current.id];save('scores',scores);quiz();break;
  }
}
document.addEventListener('click',e=>{
  if(e.target===scrim){hide();return}
  const b=e.target.closest('[data-do]');if(b){action(b.dataset.do,b.dataset.v||'',b).catch(e=>toast(e.message||'操作未完成'));return}
  const link=e.target.closest('#flow .richArticle a');if(link){e.preventDefault();followRichLink(link);return}
  const w=e.target.closest('w');if(w)lookup(w);
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){back();return}
  if(modal==='search'&&e.key==='Enter'){action('doSearch');return}
  if(current&&!modal){if(['ArrowRight','PageDown'].includes(e.key)){e.preventDefault();step(1)}else if(['ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();step(-1)}}
});
theme();
const ready=(typeof Difficulty!=='undefined'&&Difficulty.load?Difficulty.load().catch(()=>false):Promise.resolve(false)).then(()=>connect()).then(rows=>{
  docs=rows.map(d=>d.kind==='更新'?{...d,kind:'下载'}:d).sort((a,b)=>b.added-a.added);
  seedFromSnapshot();
  return hydrateSplits().catch(()=>{});
}).catch(()=>toast('无法打开本地文档库，仍可阅读精选文章。',5000)).finally(()=>render());
window.jianduShare=text=>ready.then(()=>{hide();discovery.receive(text)});
})();
