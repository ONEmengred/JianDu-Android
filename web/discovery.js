'use strict';
// Catalog entries are metadata only. Only an explicit download reaches putDocument.
function createDiscovery({$,esc,icon,btn,head,blank,show,hide,toast,read,save,findDocument,putDocument,goDiscover,refreshShelf}) {
  const cached=read('catalog',{});
  let rows=Array.isArray(cached.rows)?cached.rows.filter(r=>r&&Nasa.permalink(r.url)===r.url):[];
  let fetched=cached.fetched, refreshing=false, error='', keyword='', picking=false;
  const selected=new Set(), tasks=new Map(), queue=[];
  let running=false, total=0, finished=0;
  // After an interruption, offer a retry without starting a new network request.
  const pending=read('pendingArticles',[]);
  if(Array.isArray(pending))for(const row of pending){
    if(row && Nasa.permalink(row.url)===row.url)tasks.set(row.url,{row,error:'下载已中断，请重试。'});
  }
  const date=t=>t?new Date(t).toLocaleDateString('zh-CN',{year:'numeric',month:'short',day:'numeric'}):'';
  const rowFor=url=>rows.find(r=>r.url===url)||tasks.get(url)?.row||{url,title:findDocument(url)?.title||url};
  function controls(row,preview=false){
    const url=row.url,d=findDocument(url),task=tasks.get(url);
    if(d?.full)return btn('read',icon('check')+'已下载 · 阅读',preview?'primary wide':'link',d.id);
    if(task&&!task.error)return `<span class="label" role="status">${task.active?'下载中…':'等待下载'}</span>`;
    const label=task?'重试':d?'补全正文':preview?'下载全文到书架':'下载全文';
    return btn('discoverDownload',icon('download')+label,preview?'primary wide':'secondary',url);
  }
  function card(row){
    const {url,title,summary}=row,d=findDocument(url),task=tasks.get(url);
    const selectable=picking&&!d?.full&&(!task||task.error),on=selected.has(url);
    const body=`<span class="label">NASA${row.date?' · '+date(row.date):''}</span><span class="title">${esc(title)}</span><span class="desc clamp">${esc(summary||'暂无摘要，可打开原文查看。')}</span>`;
    return `<article class="discoverCard${on?' chosen':''}">${btn(selectable?'discoverSelect':'discoverPreview',body,'discoverText',url)}<div class="row">${btn('discoverPreview','预览','link grow',url)}${selectable?`<button type="button" data-do="discoverSelect" data-v="${esc(url)}" class="secondary" aria-pressed="${on}">${on?icon('check')+'已选':'选择'}</button>`:controls(row)}</div></article>`;
  }
  function results(){
    const q=keyword.trim().toLowerCase(), list=rows.filter(r=>(r.title+' '+r.summary).toLowerCase().includes(q));
    const info=refreshing?'正在刷新目录…':error||(!rows.length?'':`最近 ${rows.length} 篇 · ${date(fetched)} 获取`);
    const failures=[...tasks.values()].filter(t=>t.error&&!findDocument(t.row.url)?.full);
    const progress=running?`<p class="label">正在下载 · 已处理 ${finished} / ${total} 篇</p><div class="barline"><i style="width:${100*finished/total}%"></i></div>`:'';
    const failed=failures.map(t=>`<div class="row failed">${btn('discoverPreview',`<span class="clamp">${esc(t.row.title)}</span><small>${esc(t.error)}</small>`,'grow',t.row.url)}${btn('discoverDownload','重试','link',t.row.url)}${btn('discoverDismiss','移除','link',t.row.url)}</div>`).join('');
    const toolbar=picking?`<div class="row chooseBar">${btn('discoverPick','取消','link')}<span class="grow">已选 ${selected.size} 篇</span>${btn('discoverBatch','下载所选','primary')}</div>`:'';
    const empty=!rows.length?blank('book',refreshing?'正在获取最近文章':error?'刷新未完成':'自己挑一篇来读','刷新只获取 NASA 最近文章的标题和摘要。选好文章再下载全文，保存后可离线精读。',refreshing?'':btn('discoverRefresh',icon('sync')+(error?'重试':'获取文章目录'),'primary')):blank('search','目录中没有匹配的文章','试试另一个英文关键词。');
    return `<div class="downloadStatus" role="status">${progress}${failed}</div><div class="row discoverInfo"><span class="meta grow${error?' failed':''}">${esc(info)}</span>${rows.length&&!picking?btn('discoverPick','多选','link'):''}</div>${toolbar}${list.length?`<div class="discoverList">${list.map(card).join('')}</div>`:empty}`;
  }
  function body(){
    return `<div class="row discoverSource"><span class="grow"><strong>NASA</strong><small>最近发布 · 英文原文</small></span>${btn('discoverRefresh',icon('sync')+'刷新目录','link')}</div><div class="searchbox"><input type="search" aria-label="搜索文章目录" id="discoverQ" placeholder="搜索目录中的标题或摘要" maxlength="80" value="${esc(keyword)}"></div><div id="discoverResults">${results()}</div>`;
  }
  function update(){
    const list=$('#discoverResults');if(list)list.innerHTML=results();
  }
  document.addEventListener('input',e=>{
    if(e.target.id==='discoverQ'){keyword=e.target.value;update()}
  });
  async function refresh(){
    if(refreshing)return;
    refreshing=true;error='';update();
    try{
      rows=await Nasa.loadCatalog();fetched=Date.now();
      for(const url of selected)if(!rows.some(r=>r.url===url))selected.delete(url);
      save('catalog',{rows,fetched});
    }catch(e){error=e.message+(rows.length?' 已保留上次的目录。':'')}
    finally{refreshing=false;update()}
  }
  function preview(url,shared=false){
    const row=rowFor(url),d=findDocument(url);
    show('discoverPreview',head(shared?'确认文章链接':'文章预览')+`<div class="label">NASA${row.date?' · '+date(row.date):''}</div>${row.title!==url?`<h3 class="previewTitle">${esc(row.title)}</h3>`:''}${row.summary?`<p class="sheetText">${esc(row.summary)}</p>`:''}<p class="meta">${esc(url)}</p><p class="sheetText">${d?.full?'这篇文章已保存，可离线阅读。':d?'旧版保存的内容可能不完整。补全后保留原有学习记录。':'确认下载后才会访问文章页面，提取正文并保存到本机。'}</p>`+controls(row,true)+btn('source','用浏览器打开原文 '+icon('open'),'link wide',url));
  }
  function paste(invalid=false){
    show('discoverLink',head('添加文章链接')+`<p class="sheetText">${invalid?'未识别到支持的文章链接。请重新粘贴。':'粘贴 NASA 文章链接，或从浏览器将链接分享给笺读。'}<br>支持 https://www.nasa.gov/ 和 https://science.nasa.gov/ 下的公开文章。</p><textarea id="discoverUrl" aria-label="文章链接" placeholder="https://www.nasa.gov/…" maxlength="8192" spellcheck="false"></textarea>`+btn('discoverConfirm','确认链接','primary wide'));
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
      if(!url||Nasa.permalink(url)!==url||findDocument(url)?.full||(last&&!last.error))continue;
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
          const article=await Nasa.loadArticle(url);
          if(!article.date)article.date=task.row.date||0;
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
