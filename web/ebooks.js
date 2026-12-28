'use strict';
// Public ebook listings come from the awesome-english-ebooks GitHub repository.
// Only text is extracted locally; downloaded files are never executed or shown as markup.
window.Ebooks=(()=>{
  const MI=1024*1024,MAX_FILE=64*MI,MAX_TEXT=1500000,MAX_UNZIP=32*MI,MAX_ENTRIES=600;
  const publications=[
    {id:'economist',name:'The Economist',zh:'经济学人',dir:'01_economist',issueRe:/^te_(\d{4})\.(\d{2})\.(\d{2})$/,
      file:(date,ext)=>`TheEconomist.${date}.${ext}`,formats:['epub','pdf'],topic:'经济',focus:'全球政治、商业与经济评论'},
    {id:'new_yorker',name:'The New Yorker',zh:'纽约客',dir:'02_new_yorker',issueRe:/^(\d{4})\.(\d{2})\.(\d{2})$/,
      file:(date,ext)=>`new_yorker.${date}.${ext}`,formats:['epub','pdf'],topic:'人文',focus:'长篇报道、文化与评论'},
    {id:'atlantic',name:'The Atlantic',zh:'大西洋月刊',dir:'04_atlantic',issueRe:/^(\d{4})\.(\d{2})\.(\d{2})$/,
      file:(date,ext)=>`Atlantic_${date}.${ext}`,formats:['epub','pdf'],topic:'社会',focus:'社会、政治与文化评论'},
    {id:'wired',name:'Wired',zh:'连线',dir:'05_wired',issueRe:/^(\d{4})\.(\d{2})\.(\d{2})$/,
      file:(date,ext)=>`wired_${date}.${ext}`,formats:['epub'],topic:'科技',focus:'科技、商业与未来生活'}
  ];
  const BLOCKS=new Set(['p','h1','h2','h3','h4','h5','h6','li','blockquote','pre','figcaption','td','th']);
  const SKIP=new Set(['script','style','nav','aside','figure','svg','math','template','noscript','head','title']);
  const clean=text=>String(text||'').replace(/\s+/gu,' ').trim();
  function fail(message){throw new Error(message)}
  function issueMeta(pub,dir){
    const match=pub.issueRe.exec(dir);
    if(!match)return null;
    const date=`${match[1]}.${match[2]}.${match[3]}`;
    return {pub:pub.id,dir,date,time:Date.parse(`${match[1]}-${match[2]}-${match[3]}T00:00:00Z`)||0};
  }
  function fileMeta(pub,dir,name,size){
    const date=dir.replace(/^te_/,'');
    for(const ext of pub.formats){
      if(name===pub.file(date,ext)){
        return {ext,name,path:`${pub.dir}/${dir}/${name}`,size:Number.isFinite(size)?size:0};
      }
    }
    return null;
  }
  async function request(url,timeout){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
    try{
      const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:controller.signal});
      if(!response.ok){
        const error=new Error(response.status===429?'rate':'http');
        error.status=response.status;
        throw error;
      }
      return response;
    }catch(error){
      if(error?.name==='AbortError'){
        const timeoutError=new Error('timeout');
        timeoutError.aborted=true;
        throw timeoutError;
      }
      // Browsers surface DNS/offline/TLS failures as TypeError("Failed to fetch").
      if(!error?.status){const networkError=new Error('network');networkError.cause=error;throw networkError}
      throw error;
    }finally{clearTimeout(timer)}
  }
  async function api(path,nocache){
    const response=await request('/api/ebooks?path='+encodeURIComponent(path)+(nocache?'&nocache=1':''),25000);
    let data;
    try{data=await response.json()}catch{fail('外刊目录格式异常，请稍后重试。')}
    if(!Array.isArray(data))fail('外刊目录格式异常，请稍后重试。');
    return data.filter(row=>row&&typeof row==='object');
  }
  async function listDirs(pub,opts){
    const rows=await api(pub.dir,!!(opts&&opts.nocache));
    return rows.filter(row=>row.type==='dir'&&issueMeta(pub,row.name)).map(row=>row.name).sort().reverse();
  }
  async function fetchIssue(pub,dir,opts){
    const meta=issueMeta(pub,dir);
    if(!meta)fail('外刊期号格式不支持。');
    const rows=await api(pub.dir+'/'+dir,!!(opts&&opts.nocache));
    const files=rows.filter(row=>row.type==='file')
      .map(row=>fileMeta(pub,dir,row.name,row.size)).filter(Boolean);
    files.sort((a,b)=>pub.formats.indexOf(a.ext)-pub.formats.indexOf(b.ext));
    if(!files.length)fail('这一期没有可下载的 EPUB 或 PDF。');
    return {...meta,files};
  }
  async function download(path,onProgress){
    let stopped=false,polling=false,finished=false,lastLoaded=-1,lastTotal=-1,timer=null;
    const emit=(rawLoaded,rawTotal,force=false)=>{
      if(!onProgress)return;
      let loaded=Number(rawLoaded),total=Number(rawTotal);
      loaded=Number.isFinite(loaded)&&loaded>=0?Math.floor(loaded):0;
      total=Number.isFinite(total)&&total>0?Math.floor(total):-1;
      if(total>0&&loaded>total)loaded=total;
      // Poll responses can race with completion or jump between API/raw hosts; keep reported bytes monotonic.
      if(!force){
        if(loaded<lastLoaded)return;
        if(total>0&&lastTotal>0&&total<lastTotal)return;
        if(loaded===lastLoaded&&total===lastTotal)return;
      }
      lastLoaded=loaded;lastTotal=total;
      try{onProgress({loaded,total})}catch{}
    };
    const poll=async()=>{
      if(!onProgress||stopped||polling||finished)return;
      polling=true;
      try{
        const response=await fetch('/api/ebook-progress?path='+encodeURIComponent(path),{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
        if(response.ok&&!stopped&&!finished){const data=await response.json();if(!stopped&&!finished)emit(data?.loaded,data?.total)}
      }catch{}
      finally{polling=false}
    };
    if(onProgress){timer=setInterval(poll,250);emit(0,-1);poll()}
    try{
      const response=await request('/api/ebook?path='+encodeURIComponent(path),250000);
      let bytes;
      try{bytes=new Uint8Array(await response.arrayBuffer())}catch{fail('下载未完成，请重试。')}
      if(!bytes.length)fail('下载内容为空，请重试。');
      if(bytes.length>MAX_FILE)fail('文件超过 64 MB，暂不支持本机保存。');
      finished=true;
      emit(bytes.length,bytes.length,true);
      return bytes;
    }finally{
      stopped=true;
      if(timer)clearInterval(timer);
    }
  }
  function decode(bytes){
    if(!bytes||!bytes.length)return '';
    try{return new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/,'')}catch{return ''}
  }
  const DECL_MSG='这本 EPUB 的排版声明无法安全解析（含自定义实体或内部声明），已停止处理。这不是你的操作问题；请尝试换一个来源版本或重新下载，若仍报错，请反馈刊名和期号。';
  // Strip plain DOCTYPE declarations before parsing; keep rejecting custom ENTITY declarations
  // and DOCTYPE internal subsets (XXE/entity-expansion guard).
  function stripDecl(text){
    const src=String(text||'');
    if(/<!ENTITY/i.test(src))fail(DECL_MSG);
    let out='',last=0;
    const re=/<!DOCTYPE/gi;
    let match;
    while((match=re.exec(src))){
      let i=match.index+9,quote='',end=-1;
      for(;i<src.length;i++){
        const ch=src[i];
        if(quote){if(ch===quote)quote='';continue}
        if(ch==='"'||ch==="'"){quote=ch;continue}
        if(ch==='['||ch==='>'){if(ch==='>')end=i;break}
      }
      if(end<0)fail(DECL_MSG);
      out+=src.slice(last,match.index);
      last=end+1;
      re.lastIndex=end+1;
    }
    return last?out+src.slice(last):src;
  }
  function xml(text,message){
    const doc=new DOMParser().parseFromString(text,'application/xml');
    if(doc.querySelector('parsererror'))fail(message);
    return doc;
  }
  function joinPath(base,href){
    let value=String(href||'');
    try{value=decodeURIComponent(value)}catch{}
    value=value.split(/[?#]/)[0];
    const parts=value.startsWith('/')?[]:base.split('/').slice(0,-1);
    for(const part of value.split('/')){
      if(!part||part==='.')continue;
      if(part==='..')parts.pop();
      else parts.push(part);
    }
    return parts.join('/');
  }
  function xhtmlBlocks(source){
    const text=stripDecl(source);
    let doc=new DOMParser().parseFromString(text,'application/xml');
    if(doc.querySelector('parsererror')){
      // Older conversions occasionally contain HTML named entities that are invalid XML.
      doc=new DOMParser().parseFromString(text.replace(/<\?xml[^>]*\?>/gi,''),'text/html');
    }
    const body=doc.getElementsByTagNameNS('*','body')[0]||doc.body||doc.documentElement;
    const out=[];
    const add=text=>{const value=clean(text);if(value&&out.at(-1)!==value)out.push(value)};
    const hasBlock=node=>{
      for(const el of Array.from(node.getElementsByTagName('*'))){
        if(BLOCKS.has((el.localName||'').toLowerCase()))return true;
      }
      return false;
    };
    function walk(node){
      if(node.nodeType===1){
        const tag=(node.localName||'').toLowerCase();
        if(SKIP.has(tag)||node.hasAttribute('hidden')||node.getAttribute('aria-hidden')==='true')return;
        if(BLOCKS.has(tag)){add(node.textContent||'');return}
        if(!hasBlock(node)){add(node.textContent||'');return}
      }
      for(const child of node.childNodes||[])walk(child);
    }
    walk(body);
    return out;
  }
  function parseEpub(input){
    const bytes=input instanceof Uint8Array?input:new Uint8Array(input||[]);
    if(bytes.length<4||bytes[0]!==0x50||bytes[1]!==0x4b)fail('电子书不是有效的 EPUB 文件。');
    let total=0,count=0,files;
    try{
      files=fflate.unzipSync(bytes,{filter:file=>{
        if(!/^(?:META-INF\/container\.xml|.*\.(?:opf|xhtml?|html?))$/i.test(file.name))return false;
        total+=file.originalSize||0;
        if(++count>MAX_ENTRIES||total>MAX_UNZIP)fail('电子书内容过大，暂不支持解析。');
        return true;
      }});
    }catch(error){
      if(/^电子书/.test(error.message))throw error;
      fail('无法读取这本 EPUB，文件可能不完整。');
    }
    const container=files['META-INF/container.xml'];
    if(!container)fail('EPUB 缺少目录信息，无法解析。');
    const containerText=stripDecl(decode(container));
    const containerDoc=xml(containerText,'EPUB 目录信息无法解析。');
    const root=containerDoc.getElementsByTagNameNS('*','rootfile')[0];
    const opfPath=root?.getAttribute('full-path');
    if(!opfPath||!files[opfPath])fail('EPUB 缺少内容清单，无法解析。');
    const opfText=stripDecl(decode(files[opfPath]));
    const opf=xml(opfText,'EPUB 内容清单无法解析。');
    const title=clean(opf.getElementsByTagNameNS('*','title')[0]?.textContent||'').slice(0,220);
    const manifest=new Map();
    for(const item of Array.from(opf.getElementsByTagNameNS('*','item'))){
      const id=item.getAttribute('id'),href=item.getAttribute('href');
      if(id&&href)manifest.set(id,{href,type:item.getAttribute('media-type')||''});
    }
    const entries=[],spine=opf.getElementsByTagNameNS('*','spine')[0];
    if(spine){
      for(const ref of Array.from(spine.getElementsByTagNameNS('*','itemref'))){
        if(ref.getAttribute('linear')==='no')continue;
        const item=manifest.get(ref.getAttribute('idref'));
        if(item&&(/\.(?:xhtml?|html?)$/i.test(item.href)||/html/i.test(item.type))){
          entries.push(joinPath(opfPath,item.href));
        }
      }
    }
    if(!entries.length){
      for(const path of Object.keys(files).sort()){
        if(/\.(?:xhtml?|html?)$/i.test(path)&&!/(?:^|\/)(?:nav|toc|cover)\.x?html?$/i.test(path))entries.push(path);
      }
    }
    const lookup=new Map(Object.keys(files).map(path=>[path.toLowerCase(),path]));
    const blocks=[];
    let chars=0;
    const add=text=>{
      const value=clean(text);
      if(!value||blocks.at(-1)===value)return;
      blocks.push(value);
      chars+=value.length+2;
      if(chars>MAX_TEXT)fail('本期正文超过 150 万字符，暂不支持保存。');
    };
    for(const path of entries){
      const key=files[path]?path:lookup.get(String(path).toLowerCase());
      if(!key||!files[key])continue;
      for(const block of xhtmlBlocks(decode(files[key])))add(block);
    }
    const text=blocks.join('\n\n');
    const words=(text.match(/[A-Za-z]+(?:['’][A-Za-z]+)*/g)||[]).length;
    if(text.length<200||words<40)fail('这本电子书没有提取到可读正文。');
    return {title:title||'未命名电子书',text};
  }
  return {publications,issueMeta,fileMeta,listDirs,fetchIssue,download,parseEpub,MAX_FILE};
})();
