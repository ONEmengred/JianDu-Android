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
let splitDb=null,splitBusy=null,splitError='',splitViewId='',manageId='';
let splitDocs=read('splitDocs',{});
if(!splitDocs||typeof splitDocs!=='object'||Array.isArray(splitDocs))splitDocs={};
const splitMetas=new Map();
const dueCount=now=>words.filter(w=>w.due<=now).length;
function overview(){
  const periods=JDStudy.periods.map(n=>`<button type="button" data-do="studyPeriod" data-v="${n}" aria-pressed="${n===studyPeriod}">${n===1?'今天':`近${n}天`}</button>`).join('');
  return `<div class="row studyHead"><h2>学习概览</h2><div class="segment" role="group" aria-label="统计周期">${periods}</div></div><div id="studySummary">${studySummary()}</div>`;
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
function difficulty({level,estimated}){
  if(!level)return '';
  const stars='★'.repeat(level)+'☆'.repeat(5-level);
  return `<span class="meta difficulty">难度 <span class="stars" aria-label="${level} 星">${stars}</span> ${levelNames[level-1]}${estimated?' · 预估':''}</span>`;
}
// Recompute once from the saved text, including documents from earlier releases.
// The original document, text anchors and study records stay untouched.
const infoCache=new WeakMap();
function documentInfo(d){
  if(!infoCache.has(d)){
    const intro=d.intro||editions.find(e=>e.url===d.url)?.intro;
    infoCache.set(d,{...Nasa.metrics(d.text),intro:Nasa.introduction({...d,intro}),estimated:d.kind==='下载'&&!d.full});
  }
  return infoCache.get(d);
}
function lengthInfo(d){
  if(d.split&&!d.text)return `${d.split.chars||0} 字符`;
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
  const info=documentInfo(d),status=h?`已读 ${h.pct}%`:info.estimated?'旧版保存':d.kind;
  const label=[d.source||Nasa.source(d.url),d.topic,status].filter(Boolean).map(esc).join(' · ');
  const body=`<div class="grow"><div class="label">${label}</div><div class="title clamp">${esc(d.title)}</div>${d.zh?`<div class="desc single">${esc(d.zh)}</div>`:''}<div class="intro clamp">${esc(info.intro)}</div>${difficulty(info)}<div class="meta">${when?fmt(h.time)+' · ':''}${lengthInfo(d)}</div>${h?`<div class="barline"><i style="width:${h.pct}%"></i></div>`:''}</div>`;
  const manage=d.kind==='精选'&&!when?'':d.split?'':ib('manage','more','管理文章',d.id);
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
  const list=knownDocs().slice().sort((a,b)=>(b.added||0)-(a.added||0)).filter(d=>(filter==='全部'||d.kind===filter)&&(!query||[d.title,d.zh,d.topic,d.source,documentInfo(d).intro,d.text].join(' ').toLowerCase().includes(query.toLowerCase())));
  const featured=Object.keys(history).filter(id=>byId(id)).sort((a,b)=>history[b].time-history[a].time)[0]||'river';
  const showHero=!query&&filter==='全部';
  let result=list.filter(d=>!showHero||d.id!==featured);
  const empty=query?blank('search','没有匹配的文章','试试标题、主题或正文中的另一个词。'):filter==='导入'?blank('doc','从一篇自己的文章开始','支持 DOCX、PPTX、PDF 和 TXT。文件只在本机解析。',btn('import','导入文档','primary')):blank('compass','还没有下载文章','到「发现」挑选文章，下载全文后就能离线精读。',btn('tab','发现文章','primary','discover'));
  return `${showHero?hero(byId(featured)):''}<div class="section"><h2>${query?'搜索结果':'文章库'}</h2>${btn('search',icon('search')+(query?'更改搜索':'搜索'),'link')}</div><div class="pills">${['全部','精选','导入','下载'].map(f=>btn('filter',f,'pill '+(f===filter?'on':''),f)).join('')}${query?btn('clearSearch',esc(query.slice(0,12))+' ×','pill on'):''}</div>${result.length?`<div class="articles">${result.map(d=>article(d)).join('')}</div>`:empty}<div class="shelfEnd">${btn('about',icon('info')+' 关于笺读','link')}</div>`;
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
  if(!d.split)return openDocObject(d,at,null);
  let article=null;
  try{article=await splitArticle(d.id)}
  catch(e){return toast(e?.message||'读取拆分内容失败',4000)}
  if(seq!==openSeq)return;
  if(!article)return toast('这篇内容已不在本机，请重新拆分。');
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
function back(){if(!scrim.hidden){hide();return true}if(current){exitReader();return true}if(tab==='discover'&&discovery.cancelPick())return true;if(tab!=='home'||query||filter!=='全部'){tab='home';filter='全部';query='';render();return true}return false}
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
  show('settings',head('阅读设置')+group('翻页方式',options('mode',[['scroll','上下滚动'],['page','左右翻页']]))+group('正文字号',btn('size','A−','zoom','-1','缩小字号')+`<span class="value">${prefs.size}</span>`+btn('size','A+','zoom','1','放大字号'))+group('行距',options('spacing',[[1.48,'紧凑'],[1.76,'标准'],[2.02,'宽松']]))+group('纸张',options('theme',[['light','暖白'],['sepia','羊皮纸'],['night','夜间']]))+btn('backup',icon('download')+'数据备份与迁移','secondary wide')+btn('close','完成','primary wide'));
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
  try{const d=await Importer.parse(input,t=>toast(t,0));let item=docs.find(r=>r.title===d.title&&r.text===d.text&&r.kind==='导入');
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
          control=btn('ebookRead',icon('check')+`已保存 · 阅读 ${file.ext.toUpperCase()}`,'primary',saved.id);
          if(file.ext==='epub'){const m=splitMetas.get(saved.id);control+=btn('splitOpen',icon('list')+(m?`单篇阅读 · ${m.articles.length} 篇`:'拆分为单篇'),'link',saved.id);}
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
  return head('外刊杂志')+(task?taskProgressHtml(task):'')+`<p class="sheetText">从公开仓库 awesome-english-ebooks 获取《经济学人》《纽约客》《大西洋月刊》《连线》的合订本，解析为文字后保存到本机书架，可离线精读。仅支持 EPUB 与 PDF，图片和原版式不保留。</p>`+(ebookError?`<p class="meta failed" role="alert">${esc(ebookError)}</p>`:'')+(ebookBusy?'<p class="meta" role="status">正在获取外刊目录…</p>':'')+`<div class="ebookList">${sections}</div>`+`<p class="meta">目录与下载共用 GitHub 匿名请求限额（约每小时 60 次），超限时请稍后重试。电子书版权归原出版方所有，请遵守所在地法律与授权范围。</p>`+`<div class="row"><button type="button" data-do="ebookRefresh" class="secondary grow"${ebookBusy?' disabled':''}>${icon('sync')}刷新目录</button><button type="button" data-do="close" class="primary grow">完成</button></div>`;
}
function paintEbooks(){
  if(modal!=='ebooks')return;
  if(patchTaskProgress(ebookTask||splitBusy))return;
  const top=sheet.scrollTop;
  sheet.innerHTML=ebookSheet();
  sheet.scrollTop=top;
}
function openEbooks(){
  ebookError='';ebookFailure=null;
  show('ebooks',ebookSheet());
  hydrateSplits().then(()=>paintEbooks()).catch(()=>{});
  loadEbooks(false).catch(()=>toast('外刊目录加载未完成，请稍后重试。'));
}
async function loadEbooks(force=false){
  if(ebookBusy)return;
  const now=Date.now();
  const due=Ebooks.publications.filter(pub=>force||now-(ebookData.pubs[pub.id]?.at||0)>=EBOOK_TTL||!ebookIssues(pub).length);
  if(!due.length)return;
  ebookBusy=true;ebookError='';ebookFailure=null;paintEbooks();
  let failed=0,rate=false,savedAny=false;
  try{
    for(const pub of due){
      const old=ebookData.pubs[pub.id]||{dirs:[],issues:{}};
      try{
        const dirs=await Ebooks.listDirs(pub);
        if(!dirs.length)throw new Error('目录为空');
        const issue=await Ebooks.fetchIssue(pub,dirs[0]);
        const issues={...(old.issues||{}),[dirs[0]]:issue};
        const trimmed=Object.fromEntries(Object.entries(issues).sort((a,b)=>b[1].time-a[1].time).slice(0,EBOOK_MAX));
        ebookData.pubs[pub.id]={dirs,issues:trimmed,at:Date.now()};
        savedAny=true;
      }catch(e){
        failed++;
        if(e?.status===429||e?.status===403)rate=true;
        if(!ebookIssues(pub).length)ebookData.pubs[pub.id]=old;
      }
      paintEbooks();
    }
    if(savedAny)ebookData.updated=Date.now();
    save('ebooks',ebookData);
    if(failed){
      const cached=Ebooks.publications.some(pub=>ebookIssues(pub).length>0);
      ebookError=rate?'GitHub 目录接口请求过于频繁，请稍后再试。'+(cached?'已保留上次的目录。':''):(cached?'部分来源刷新失败，已保留上次的目录。':'暂时无法获取外刊目录，请检查网络后重试。');
    }else if(force)toast('外刊目录已更新');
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
    ebookError=(e?.status===429||e?.status===403)?'GitHub 目录接口请求过于频繁，请稍后再试。':'往期目录获取失败，请稍后重试。';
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
    ebookTask={path,text:'正在提取正文…',loaded:0,total:-1};paintEbooks();
    let parsed;
    if(ext==='epub'){
      parsed=Ebooks.parseEpub(bytes);
    }else{
      const file=new File([bytes],name,{type:'application/pdf'});
      const result=await Importer.parse(file,text=>{ebookTask={path,text,loaded:0,total:-1};paintEbooks();},{
        maxBytes:EBOOK_LIMIT,maxChars:1500000,maxPages:400,
        sizeError:'文件超过 64 MB，暂不支持本机保存。',
        charError:'本期正文超过 150 万字符，暂不支持保存。'
      });
      parsed={title:result.title,text:result.text};
    }
    const saved=ebookSaved(path);
    if(saved){ebookTask=null;paintEbooks();openDoc(saved.id);return}
    const title=(parsed.title||`${pub.name} ${issue.date}`).slice(0,220);
    const doc={id:'ebook-'+uid(),title,kind:'下载',topic:pub.topic,source:pub.name,
      url:`https://github.com/hehonghui/awesome-english-ebooks/blob/master/${path}`,
      aliases:['ebook:'+path],text:parsed.text,full:true,added:Date.now(),date:issue.time||0,
      ebook:{pub:pub.id,issue:issue.dir,path,format:ext,size:size||bytes.length}};
    await transact('readwrite',store=>store.put(doc));
    docs.unshift(doc);ebookTask=null;
    if(!current&&(tab==='home'||tab==='history'))render(true);
    paintEbooks();
    if(ext!=='epub')toast(`《${title}》已保存到书架`);
    // EPUB 保存成功后直接拆分，避免用户再次下载同一期；失败只提示拆分错误，不影响已保存的合订本。
    if(ext==='epub')await splitEbook(doc.id,{auto:true,bytes});
  }catch(e){
    ebookTask=null;
    let msg;
    if(e?.status===429)msg='GitHub 请求过于频繁，请稍后重试。';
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
async function hydrateSplits(){
  const list=await splitIssuesAll(),live=new Set(docs.map(d=>d.id));
  for(const meta of list){
    if(!meta?.id||!live.has(meta.id))continue;
    splitMetas.set(meta.id,meta);registerSplitDocs(meta.id,meta);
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
  let changed=false;
  meta.articles.forEach((a,i)=>{
    const id=`${issueId}:${i}`,prev=splitDocs[id];
    const item={id,kind:'下载',topic:pub?.topic||parent?.topic||'',source:pub?.name||parent?.source||'外刊杂志',
      url:parent?.url||'',title:a.title||`第 ${i+1} 篇`,zh:a.section||'',text:'',full:true,added:parent?.added||Date.now(),date:parent?.date||0,
      split:{issueId,index:i,chars:+a.chars||0,images:+a.images||0,pub:meta.pub||parent?.ebook?.pub||''}};
    if(!prev||prev.title!==item.title||prev.zh!==item.zh||prev.split?.chars!==item.split.chars||prev.split?.issueId!==issueId||prev.split?.pub!==item.split.pub){splitDocs[id]=item;changed=true}
  });
  for(const key of Object.keys(splitDocs)){
    const s=splitDocs[key]?.split;
    if(s&&s.issueId===issueId&&(+s.index>=meta.articles.length)){delete splitDocs[key];changed=true}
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
  if(!d)return;
  let meta=null;
  try{meta=await splitInfo(id)}
  catch(e){return toast(e?.message||'拆分存储不可用，请检查系统 WebView 的存储空间。',4000)}
  if(!meta){hide();return toast('这本外刊还没有拆分。')}
  registerSplitDocs(id,meta);
  splitViewId=id;
  const files=meta.articles||[];
  const list=files.map((a,i)=>`<button type="button" class="splitArticle" data-do="read" data-v="${esc(id+':'+i)}"><span class="no">${i+1}</span><span class="st"><strong>${esc(a.title)}</strong><small>${[a.section,a.chars?Math.round(a.chars/1000)+'k 字符':'',a.images?a.images+' 张图':''].filter(Boolean).map(esc).join(' · ')}</small></span>${icon('arrow')}</button>`).join('');
  show('splitList',head('单篇阅读')+`<div class="splitHead"><h2>${esc(meta.title)}</h2><p>共 ${files.length} 篇 · 可离线阅读原文、配图与版式</p></div><div class="splitList">${list}</div>`);
}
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
  if(d.ebook?.format==='epub'){
    const meta=splitMetas.get(id);
    if(splitBusy?.id===id)progress=taskProgressHtml(splitBusy);
    else if(meta)extra=btn('splitList',icon('book')+`单篇阅读 · ${meta.articles.length} 篇`,'',id)+btn('splitEbook',icon('sync')+'重新拆分','link',id);
    else extra=btn('splitOpen',icon('list')+'拆分为单篇阅读','',id)+'<p class="meta">首次拆分需重新下载本期 EPUB，之后可离线按篇阅读原文与配图；图片较多时会占用本机存储。</p>';
    if(splitError&&splitBusy?.id!==id)extra+=`<p class="meta failed" role="alert">${esc(splitError)}</p>`;
  }
  return head(d.title)+progress+'<div class="smallMenu">'+btn('read',icon('book')+'继续阅读','',id)+(d.kind==='下载'&&!d.full&&Nasa.permalink(d.url)?btn('discoverPreview',icon('download')+'补全正文','',Nasa.permalink(d.url)):'')+(history[id]?btn('clearHistory',icon('clock')+'清除阅读进度','',id):'')+(d.kind!=='精选'?btn('confirmDelete',icon('trash')+'从书架移除','danger',id):'')+'</div>'+extra;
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
  if(byId(id).ebook?.format==='epub'&&!splitMetas.has(id)){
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

async function removeDoc(id){
  const d=byId(id);if(!d||d.kind==='精选')return;
  // Keep cross-store removals consistent: write the small local indexes first, remove the
  // document body next, and roll the indexes back if either step fails.
  const nextHistory={...history};delete nextHistory[id];
  const nextMarks=marks.filter(m=>m.id!==id);
  if(!save('history',nextHistory)||!save('marks',nextMarks)){save('history',history);save('marks',marks);return}
  try{await transact('readwrite',s=>s.delete(id))}
  catch(e){save('history',history);save('marks',marks);toast(e?.message||'未能从书架移除，请重试。',4500);return}
  delete history[id];marks.length=0;marks.push(...nextMarks);docs=docs.filter(doc=>doc.id!==id);
  if(d.ebook?.format==='epub'){
    if(splitBusy?.id===id)splitBusy.cancelled=true;
    splitMetas.delete(id);if(manageId===id)manageId='';
    const affected=Object.keys(splitDocs).filter(k=>splitDocs[k]?.split?.issueId===id);
    if(affected.length){for(const k of affected)delete splitDocs[k];save('splitDocs',splitDocs)}
    splitDelete(id).catch(()=>{});
  }
  hide();render(true);toast('已从书架移除，生词仍保留');
}
function about(){show('about',head('笺读 · 外刊英语精读')+`<p class="sheetText">试用版 ${appVersion}　·　${lexCount.toLocaleString()} 个离线词头<br>三篇原创练习与六道题。带虚线的词有精选注释，其他词显示本地规则提示或常用词典义。</p><div class="label">阅读难度</div><p class="sheetText">所有来源都按英文平均句长和长词占比分为一到五星，星越多越难。标有「预估」时仅依据摘要、标题或旧版片段，下载全文后会重新计算。</p><div class="label">本机数据</div><p class="sheetText">导入文档、下载的外刊合订本及其单篇拆分内容、学习记录与笔记保存在当前应用内。清除应用数据或卸载会删除它们。仅在刷新目录或确认下载时访问外刊来源。目录缓存标题、摘要和阅读指标，全文保存后可离线精读。点段号后可呼出整段译文：左右翻页时上滑查看、下滑关闭；上下滚动时左滑或右滑呼出，反向滑回关闭。精选与笺读双语使用配套译文，其他文章通过 Google ML Kit 在本机翻译，首次下载模型需要联网。查看原文时交给浏览器打开。</p><div class="label">开源组件与文章来源</div><p class="sheetText">ECDICT · MIT，fflate · MIT，PDF.js · Apache 2.0。许可文件随安装包与源码提供。外刊文章来自 ${Nasa.sources.map(s=>s.name).join('、')} 的公开页面；外刊杂志合订本通过 GitHub 公开仓库 awesome-english-ebooks 获取，版权归原出版方所有。</p>`+`<div class="row">${btn('backup',icon('download')+'数据备份与迁移','secondary grow')}${btn('close','知道了','primary grow')}</div>`)}
async function action(a,v,b){
  if(a.startsWith('discover'))return discovery.action(a,v);
  switch(a){
    case 'close':hide();break;
    case 'back':back();break;
    case 'tab':hide();tab=v;render();break;
    case 'addPublication':show('addPublication',head('添加外刊')+
      `<p class="sheetText">从「发现」选文，粘贴或分享 ${Nasa.sources.map(s=>s.name).join('、')} 的公开英文文章链接，或下载外刊杂志合订本。确认下载后，可在「书架 · 下载」离线阅读。</p>`+
      '<div class="smallMenu">'+btn('tab',icon('compass')+'从发现选文','','discover')+btn('discoverPaste',icon('plus')+'粘贴文章链接')+btn('ebooks',icon('book')+'外刊杂志')+btn('import',icon('doc')+'导入本地文档')+'</div><p class="meta">也可导入 TXT、DOCX、PPTX 和文字型 PDF，保存在「书架 · 导入」。</p>');break;
    case 'ebooks':openEbooks();break;
    case 'ebookRefresh':return loadEbooks(true);
    case 'ebookOlder':return loadOlderEbooks(v);
    case 'ebookDownload':return downloadEbook(v);
    case 'ebookRead':{const d=byId(v);if(d)return openDoc(d.id);break}
    case 'splitOpen':return splitOpen(v);
    case 'splitEbook':return splitEbook(v);
    case 'splitList':return openSplitList(v);
    case 'studyPeriod':
      if(!JDStudy.periods.includes(+v))break;
      studyPeriod=+v;
      for(const button of document.querySelectorAll('#overview [data-do="studyPeriod"]'))button.setAttribute('aria-pressed',String(button===b));
      refreshOverview();break;
    case 'paragraph':case 'paragraphStatus':chooseParagraph(b);break;
    case 'translateDownload':case 'translateRetry':return translateParagraph(a==='translateDownload');
    case 'filter':filter=v;render();break;
    case 'read':openDoc(v);break;
    case 'about':about();break;
    case 'backup':backupNote='';pendingBackup=null;backup();break;
    case 'backupExport':return exportBackup();
    case 'backupImport':backupFile.value='';backupFile.click();break;
    case 'backupCancel':pendingBackup=null;backup();break;
    case 'backupConfirm':return confirmBackupImport();
    case 'manage':manage(v);break;
    case 'clearHistory':delete history[v];save('history',history);hide();render(true);toast('阅读进度已清除');break;
    case 'confirmDelete':show('delete',head('从书架移除？')+'<p class="sheetText">将清除这篇文章的本机正文、进度和书签。原文件与生词本不受影响。</p><div class="row">'+btn('close','取消','secondary grow')+btn('delete','确认移除','primary grow',v)+'</div>');break;
    case 'delete':await removeDoc(v);break;
    case 'import':show('import',head('导入文档')+'<p class="sheetText">支持 DOCX、PPTX、PDF、TXT。每份不超过 20 MB、65 万字符，PDF 和幻灯片最多 400 页。仅提取正文，扫描件请先做 OCR。</p>'+btn('choose',icon('doc')+'从设备选择文件','primary wide'));break;
    case 'choose':hide();file.value='';file.click();break;
    case 'search':show('search',head('搜索书架')+`<div class="searchbox"><input id="q" placeholder="标题、主题或正文" type="search" maxlength="80" value="${esc(query)}">${btn('doSearch','搜索','primary')}</div>`);$('#q').focus();break;
    case 'doSearch':query=$('#q').value.trim();filter='全部';hide();render();break;
    case 'clearSearch':query='';render();break;
    case 'next':case 'prev':step(a==='next'?1:-1);break;
    case 'finish':exitReader(true);toast('已完成阅读');break;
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
const ready=connect().then(rows=>{
  docs=rows.map(d=>d.kind==='更新'?{...d,kind:'下载'}:d).sort((a,b)=>b.added-a.added);
  return hydrateSplits().catch(()=>{});
}).catch(()=>toast('无法打开本地文档库，仍可阅读精选文章。',5000)).finally(()=>render());
window.jianduShare=text=>ready.then(()=>{hide();discovery.receive(text)});
})();
