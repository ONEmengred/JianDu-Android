'use strict';
// Catalog rows contain metadata only. Saving an article always needs an explicit action.
function createDiscovery({$,esc,icon,btn,head,blank,show,hide,toast,read,save,findDocument,putDocument,documentInfo,difficulty,levelNames,goDiscover,refreshShelf}) {
  const topics=['全部','经济','社会','教育','科技','人文'];
  const local=url=>editions.find(d=>d.url===url);
  function localCatalog(){
    return editions.map(({url,title,zh,intro,topic,source,text})=>({
      url,title,zh,intro,topic,source,summary:text.split('\n')[0],...Nasa.metrics(text)
    }));
  }
  const cached=read('catalog',{});
  const supported=url=>!!url&&(!!local(url)||Nasa.permalink(url)===url);
  let remote=Array.isArray(cached.rows)?cached.rows.filter(r=>r?.url&&Nasa.permalink(r.url)===r.url).map(r=>({
    ...r,...Nasa.catalogStats(r),source:Nasa.source(r.url),topic:r.topic||Nasa.category(r.title,Nasa.source(r.url))
  })):[];
  // Older releases had one timestamp for the NASA feed.
  const updated=cached.updated||{NASA:cached.fetched};
  const failuresBySource=new Set();
  let bundled=localCatalog();
  let refreshing=false,keyword='',picking=false;
  let topic='全部',publisher='',level='',titleState='',translating=false;
  const selected=new Set(),tasks=new Map(),queue=[];
  let running=false,total=0,finished=0;
  // After an interruption, offer a retry without starting a new network request.
  const pending=read('pendingArticles',[]);
  if(Array.isArray(pending))for(const row of pending){
    if(supported(row?.url))tasks.set(row.url,{row,error:'下载已中断，请重试。'});
  }
  const date=t=>t?new Date(t).toLocaleDateString('zh-CN',{year:'numeric',month:'short',day:'numeric'}):'';
  const cache=()=>save('catalog',{rows:remote,updated});
  function withDocument(row){
    const d=findDocument(row.url);
    if(!d?.full)return row;
    const info=documentInfo(d);
    const zh=row.zh||(row.title===d.title?d.zh:'');
    return {...row,...info,intro:row.intro||row.summary||info.intro,zh,topic:row.topic||d.topic};
  }
  function rowFor(url){
    return withDocument(remote.find(r=>r.url===url)||bundled.find(r=>r.url===url)||tasks.get(url)?.row||
      {url,title:findDocument(url)?.title||url,source:Nasa.source(url)});
  }
  function controls(row,preview=false){
    const url=row.url,d=findDocument(url),task=tasks.get(url);
    if(d?.full)return btn('read',icon('check')+'已下载 · 阅读',preview?'primary wide':'link',d.id);
    if(task&&!task.error)return `<span class="label" role="status">${task.active?'下载中…':'等待下载'}</span>`;
    const label=task?'重试':d?'补全正文':preview?'下载全文到书架':'下载全文';
    return btn('discoverDownload',icon('download')+label,preview?'primary wide':'secondary',url);
  }
  function details(row){
    const info=row.n?`约 ${row.n} 词 · 预计阅读 ${Math.ceil(row.n/100)} 分钟`:'下载后统计词数和阅读时间';
    return `<span class="meta">${esc(row.topic)} · ${info}</span>${difficulty(row)}`;
  }
  function card(row){
    const {url,title,zh}=row,d=findDocument(url),task=tasks.get(url);
    const selectable=picking&&!d?.full&&(!task||task.error),on=selected.has(url);
    const subtitle=zh||(translating?'正在翻译标题…':Translation.available()?'中文标题待翻译':'中文标题需在应用内翻译');
    const body=`<span class="title" lang="en">${esc(title)}</span><span class="desc${zh?'':' muted'}">${esc(subtitle)}</span><span class="intro clamp">${esc(Nasa.introduction(row))}</span>${details(row)}`;
    const byline=`<span class="label grow">${esc(row.source)}${row.date?`<small>${date(row.date)}</small>`:''}</span>`;
    const saveAction=selectable?`<button type="button" data-do="discoverSelect" data-v="${esc(url)}" class="secondary" aria-pressed="${on}">${on?icon('check')+'已选':'选择'}</button>`:controls(row);
    return `<article class="discoverCard${on?' chosen':''}">${btn(selectable?'discoverSelect':'discoverPreview',body,'discoverText',url)}<div class="row">${byline}${btn('discoverPreview','预览','link',url)}${saveAction}</div></article>`;
  }
  function results(){
    const q=keyword.trim().toLowerCase();
    const list=[...remote,...bundled].map(withDocument).filter(r=>
      (topic==='全部'||r.topic===topic)&&(!publisher||r.source===publisher)&&(!level||r.level===+level)&&
      (!q||[r.title,r.zh,r.intro,r.summary].join(' ').toLowerCase().includes(q)));
    const site=Nasa.sources.find(s=>s.name===publisher);
    const missing=site&&!remote.some(r=>r.source===publisher);
    const failedSources=[...failuresBySource].filter(s=>!publisher||s===publisher);
    const error=failedSources.length?failedSources.join('、')+' 刷新失败。'+(remote.some(r=>failedSources.includes(r.source))?'已保留上次的目录。':'请稍后重试。'):'';
    const summary=publisher==='笺读双语'?'本机选文':site?(updated[publisher]?date(updated[publisher])+' 更新':'刷新获取文章'):
      remote.length?`${new Set(remote.map(r=>r.source)).size} 个在线来源 · 笺读双语`:`刷新获取 ${Nasa.sources.length} 个来源的文章`;
    const info=refreshing?'正在刷新目录…':error||`${list.length} 篇 · ${summary}`;
    const failures=[...tasks.values()].filter(t=>t.error&&!findDocument(t.row.url)?.full);
    const progress=running?`<p class="label">正在下载 · 已处理 ${finished} / ${total} 篇</p><div class="barline"><i style="width:${100*finished/total}%"></i></div>`:'';
    const failed=failures.map(t=>`<div class="row failed">${btn('discoverPreview',`<span class="clamp">${esc(t.row.title)}</span><small>${esc(t.error)}</small>`,'grow',t.row.url)}${btn('discoverDownload','重试','link',t.row.url)}${btn('discoverDismiss','移除','link',t.row.url)}</div>`).join('');
    const toolbar=picking?`<div class="row chooseBar">${btn('discoverPick','取消','link')}<span class="grow">已选 ${selected.size} 篇</span>${btn('discoverBatch','下载所选','primary')}</div>`:'';
    const empty=missing?blank('book',refreshing?'正在获取最近文章':'获取 '+site.name+' 文章',site.focus+'。确认下载后才会保存全文。',refreshing?'':btn('discoverRefresh',icon('sync')+'获取文章目录','primary')):blank('search','目录中没有匹配的文章','试试调整分类、文章来源、阅读难度或关键词。');
    const translate=titleState&&list.some(r=>!r.zh)?`<div class="row modelHint"><small class="grow">${esc(titleState)}</small>${translating?'':btn('discoverTranslate','下载模型并翻译','link')}</div>`:'';
    return `<div class="downloadStatus" role="status">${progress}${failed}</div><div class="row discoverInfo"><span class="meta grow${error?' failed':''}">${esc(info)}</span>${!picking&&list.length?btn('discoverPick','多选','link'):''}</div>${translate}${toolbar}${list.length?`<div class="discoverList">${list.map(card).join('')}</div>`:empty}`;
  }
  function body(){
    const select=(id,label,items,value)=>`<select id="${id}" aria-label="${label}"><option value="">${label}</option>${items.map(([v,name])=>`<option value="${esc(v)}"${v===value?' selected':''}>${esc(name)}</option>`).join('')}</select>`;
    const tabs=topics.map(t=>`<button type="button" data-do="discoverTopic" data-v="${t}" class="pill${t===topic?' on':''}" aria-pressed="${t===topic}">${t}</button>`).join('');
    const sources=[...Nasa.sources.map(s=>s.name),'笺读双语'].map(s=>[s,s]);
    const levels=levelNames.map((name,i)=>[String(i+1),`${i+1} 星 · ${name}`]);
    queueMicrotask(()=>translateTitles());
    return `<div class="pills discoverTopics" role="group" aria-label="文章分类">${tabs}</div><div class="discoverFilters">${select('discoverSource','文章来源',sources,publisher)}${select('discoverLevel','阅读难度',levels,level)}</div><div class="searchbox"><input type="search" aria-label="搜索文章目录" id="discoverQ" placeholder="搜索标题或摘要" maxlength="80" value="${esc(keyword)}">${btn('discoverPaste','粘贴链接','link')}</div><div id="discoverResults">${results()}</div>`;
  }
  function update(){
    const list=$('#discoverResults');if(list)list.innerHTML=results();
  }
  document.addEventListener('input',e=>{
    if(e.target.id==='discoverQ'){keyword=e.target.value;update()}
  });
  document.addEventListener('change',e=>{
    if(e.target.id==='discoverSource')publisher=e.target.value;
    else if(e.target.id==='discoverLevel')level=e.target.value;
    else return;
    update();
  });
  // Never download a model on refresh. Reuse installed models and keep the translation tied to its title.
  async function translateTitles(download=false){
    if(translating||!$('#discoverResults')||!Translation.available()||!remote.some(r=>!r.zh))return;
    const batch=remote;
    translating=true;titleState=download?'正在下载英中模型…':'';update();
    try{
      for(const row of batch){
        if(row.zh)continue;
        const zh=await Translation.translate(row.title,download);
        if(batch!==remote)break;
        row.zh=zh;download=false;titleState='';
        // Publish each title as it arrives, even when a later request is slow.
        const subtitle=$(`.discoverText[data-v="${CSS.escape(row.url)}"] .desc`);
        if(subtitle){subtitle.textContent=zh;subtitle.classList.remove('muted')}
        else if(keyword.trim()&&zh.toLowerCase().includes(keyword.trim().toLowerCase()))update();
        $('.modelHint')?.remove();
      }
    }catch(e){titleState=e.message==='model'?'首次翻译标题需联网下载英中模型。':'设备翻译未完成，请检查网络后重试。'}
    finally{
      translating=false;
      if(batch===remote){cache();update()}else translateTitles();
    }
  }
  window.addEventListener('translationready',()=>translateTitles());
  async function refresh(){
    if(refreshing)return;
    if(!publisher||publisher==='笺读双语')bundled=localCatalog();
    if(publisher==='笺读双语'){
      update();return toast('已刷新笺读双语选文');
    }
    const targets=Nasa.sources.filter(s=>!publisher||s.name===publisher);
    refreshing=true;update();
    try{
      // A slow or unavailable publisher must not erase any other catalog.
      const replies=await Promise.allSettled(targets.map(s=>Nasa.loadCatalog(s.id)));
      const groups=Nasa.sources.map(s=>remote.filter(r=>r.source===s.name));
      for(const [i,reply] of replies.entries()){
        const site=targets[i],index=Nasa.sources.indexOf(site);
        if(reply.status==='rejected'){failuresBySource.add(site.name);continue}
        for(const row of reply.value){
          const old=groups[index].find(r=>r.url===row.url&&r.title===row.title);
          if(old?.zh)row.zh=old.zh;
        }
        failuresBySource.delete(site.name);updated[site.name]=Date.now();
        groups[index]=reply.value;
      }
      // Alternate sources in the unfiltered list, preserving each feed's order.
      remote=[];
      for(let i=0;i<Math.max(...groups.map(g=>g.length));i++){
        for(const group of groups)if(group[i])remote.push(group[i]);
      }
      for(const url of selected)if(!local(url)&&!remote.some(r=>r.url===url))selected.delete(url);
      cache();
    }finally{refreshing=false;update();translateTitles()}
  }
  function preview(url,shared=false){
    const row=rowFor(url),d=findDocument(url),offline=!!local(url);
    const note=d?.full?'这篇文章已保存，可离线阅读。':d?'旧版保存的内容可能不完整。补全后保留原有学习记录。':offline?'笺读原创双语短文，可直接保存到书架。':'确认下载后才会访问文章页面，提取正文并保存到本机。';
    show('discoverPreview',head(shared?'确认文章链接':'文章预览')+`<div class="label">${esc(row.source||Nasa.source(url))}${row.date?' · '+date(row.date):''}</div>${row.title!==url?`<h3 class="previewTitle">${esc(row.title)}</h3>`:''}${row.zh?`<p>${esc(row.zh)}</p>`:''}${row.topic?`<div class="previewStats">${details(row)}</div>`:''}${row.summary?`<p class="sheetText">${esc(row.summary)}</p>`:''}${offline?'':`<p class="meta">${esc(url)}</p>`}<p class="sheetText">${note}</p>`+controls(row,true)+(offline?'':btn('source','用浏览器打开原文 '+icon('open'),'link wide',url)));
  }
  function paste(invalid=false){
    show('discoverLink',head('添加文章链接')+`<p class="sheetText">${invalid?'未识别到支持的文章链接。请重新粘贴。':'粘贴文章链接，或从浏览器将链接分享给笺读。'}<br>支持 ${Nasa.sources.map(s=>s.name).join('、')} 的公开英文文章，不含图表和目录页。</p><textarea id="discoverUrl" aria-label="文章链接" placeholder="https://…" maxlength="8192" spellcheck="false"></textarea>`+btn('discoverConfirm','确认链接','primary wide'));
  }
  function receive(text){
    const url=Nasa.fromText(text);if(!url)return paste(true);
    preview(url,true);
  }
  function persist(){save('pendingArticles',[...tasks.values()].map(t=>t.row))}
  async function enqueue(urls){
    hide();
    for(const url of urls){
      const last=tasks.get(url);
      if(!supported(url)||findDocument(url)?.full||(last&&!last.error))continue;
      const row=rowFor(url);
      tasks.set(url,{row});queue.push(url);total++;selected.delete(url);
    }
    goDiscover();update();persist();
    if(running||!queue.length)return;
    running=true;let saved=0,failed=0;
    // One at a time: a canonical link resolved by the previous job is available for deduplication.
    while(queue.length){
      const url=queue.shift(),task=tasks.get(url);
      task.active=true;update();
      try{
        if(!findDocument(url)?.full){
          const edition=local(url);
          const article=edition?{...edition,...Nasa.metrics(edition.text),kind:'下载',art:'paper',full:true}:await Nasa.loadArticle(url);
          if(!article.intro)article.intro=Nasa.introduction({...article,summary:task.row.summary});
          if(!article.date)article.date=task.row.date||0;
          if(task.row.topic)article.topic=task.row.topic;
          if(task.row.zh&&task.row.title===article.title)article.zh=task.row.zh;
          if(await putDocument(article,url))saved++;
        }
        tasks.delete(url);
      }catch(e){task.error=e.message||'暂时无法下载，请稍后重试。';failed++}
      finished++;persist();refreshShelf();update();
    }
    running=false;finished=total=0;update();
    toast((saved?`已保存 ${saved} 篇到书架`:failed?'下载未完成':'文章已在书架')+(failed?`，${failed} 篇可重试`:''));
  }
  async function action(name,url){
    switch(name){
      case 'discoverTopic':
        topic=url;
        for(const b of document.querySelectorAll('.discoverTopics button')){
          b.classList.toggle('on',b.dataset.v===topic);b.setAttribute('aria-pressed',String(b.dataset.v===topic));
        }
        break;
      case 'discoverTranslate':return translateTitles(true);
      case 'discoverRefresh':return refresh();
      case 'discoverPick':picking=!picking;selected.clear();break;
      case 'discoverSelect':if(selected.has(url))selected.delete(url);else selected.add(url);break;
      case 'discoverPreview':return preview(url);
      case 'discoverPaste':return paste();
      case 'discoverConfirm':return receive($('#discoverUrl').value);
      case 'discoverDownload':return enqueue([url]);
      case 'discoverBatch':
        if(!selected.size)return toast('请先选择文章');
        picking=false;return enqueue([...selected]);
      case 'discoverDismiss':tasks.delete(url);persist();break;
    }
    update();
  }
  function cancelPick(){if(!picking)return false;picking=false;selected.clear();update();return true}
  return {body,action,receive,cancelPick};
}
