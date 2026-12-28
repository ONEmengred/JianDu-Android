/* Outline-aware PDF sectioning. Text extraction mirrors web/importer.js. */
'use strict';
window.PdfSplit=(()=>{
  const DEFAULT_MAX_PAGES=400,DEFAULT_MAX_CHARS=1500000;
  const TOO_MANY_PAGES='PDF 超过 400 页，请先拆分。';
  const TOO_MANY_CHARS='本期正文超过 150 万字符，暂不支持保存。';
  const NO_TEXT='这份 PDF 没有可提取的文字，可能是扫描件。请先用 OCR 识别后再导入。';
  const GENERIC_ERROR='PDF 解析失败，请确认文件完整，或更新系统 WebView 后重试。';
  const WORDS=/[A-Za-z]+(?:['’][A-Za-z]+)*/g;
  const fail=msg=>{throw new Error(msg)};
  const countWords=text=>(text.match(WORDS)||[]).length;
  const positiveInt=(value,fallback)=>{const n=Number(value);return Number.isFinite(n)&&n>0?Math.floor(n):fallback};

  const loaded={};
  function load(lib){
    if(loaded[lib])return loaded[lib];
    if(lib==='worker'&&window.pdfjsWorker){loaded[lib]=Promise.resolve();return loaded[lib]}
    if(lib==='pdf'&&window.pdfjsLib){loaded[lib]=Promise.resolve();return loaded[lib]}
    loaded[lib]=new Promise((resolve,reject)=>{
      const s=document.createElement('script');s.src='vendor/'+lib+'.js';s.onload=resolve;
      s.onerror=()=>{delete loaded[lib];reject(new Error('找不到本地 PDF 解析组件。'))};document.head.append(s);
    });
    return loaded[lib];
  }

  function toBytes(input){
    if(input instanceof ArrayBuffer)return new Uint8Array(input.slice(0));
    if(ArrayBuffer.isView(input)){
      const view=new Uint8Array(input.buffer,input.byteOffset,input.byteLength);
      return new Uint8Array(view);
    }
    fail('PDF 数据格式无效。');
  }

  /* Same row reflow / de-hyphenation rules as web/importer.js. */
  function layoutText(items){
    const rows=[];let row='',lastY=null,lastX=null;
    for(const it of items||[]){
      if(typeof it.str!=='string')continue;
      const y=it.transform[5],x=it.transform[4];
      if(lastY!=null&&Math.abs(y-lastY)>Math.max(it.height*.58,3)&&row){rows.push(row);row=''}
      if(row&&lastX!=null&&x-lastX>Math.max(1,it.height*.12)&&!row.endsWith(' '))row+=' ';
      row+=it.str;lastX=x+it.width;lastY=y;
      if(it.hasEOL){rows.push(row);row='';lastX=null}
    }
    if(row)rows.push(row);
    return rows.map(s=>s.trim()).filter(Boolean).join('\n').replace(/([a-z])-\n([a-z])/g,'$1$2').replace(/([^.!?。！？:：])\n(?=[a-zA-Z])/g,'$1 ');
  }

  async function withDocument(input,options,progress,work){
    options=options||{};
    const maxPages=positiveInt(options.maxPages,DEFAULT_MAX_PAGES);
    const maxChars=positiveInt(options.maxChars,DEFAULT_MAX_CHARS);
    const cb=typeof progress==='function'?progress:()=>{};
    const bytes=toBytes(input);
    await load('worker');await load('pdf');
    if(typeof pdfjsLib==='undefined'||!pdfjsLib||typeof pdfjsLib.getDocument!=='function')fail('找不到本地 PDF 解析组件。');
    let task=null;
    try{
      task=pdfjsLib.getDocument({data:bytes,isEvalSupported:false,useWorkerFetch:false,disableFontFace:true,useSystemFonts:true,stopAtErrors:false});
      const doc=await task.promise;
      if(doc.numPages>maxPages)fail(TOO_MANY_PAGES);
      return await work(doc,{maxPages,maxChars,progress:cb});
    }catch(err){
      if(err&&err.name==='PasswordException')fail('PDF 有密码保护，请解锁后再导入。');
      if(err&&typeof err.message==='string'&&/[\u4e00-\u9fff]/.test(err.message))throw err;
      fail(GENERIC_ERROR);
    }finally{
      if(task&&typeof task.destroy==='function')await task.destroy().catch(()=>{});
    }
  }

  async function readPages(doc,numbers,cb,maxChars){
    const pages=new Array(doc.numPages+1).fill('');
    let total=0,any=false;
    for(const n of numbers){
      cb(`正在提取第 ${n} / ${doc.numPages} 页`);
      const page=await doc.getPage(n),data=await page.getTextContent();
      const text=layoutText(data&&data.items);
      if(typeof page.cleanup==='function')page.cleanup();
      if(!text)continue;
      pages[n]=text;total+=text.length;any=true;
      if(total>maxChars)fail(TOO_MANY_CHARS);
    }
    if(!any)fail(NO_TEXT);
    return pages;
  }

  async function destPage(doc,entry){
    let dest=entry&&entry.dest;
    if(dest==null)return 0;
    if(typeof dest==='string')dest=await doc.getDestination(dest);
    if(!Array.isArray(dest)||!dest.length)return 0;
    const target=dest[0];
    try{
      if(typeof doc.getPageIndex==='function'){
        const idx=await doc.getPageIndex(target);
        if(Number.isInteger(idx))return idx+1;
      }
    }catch(err){/* fall back to a numeric page index below */}
    if(typeof target==='number'&&Number.isInteger(target))return target+1;
    return 0;
  }

  /* Top-level outline entries become section titles and 1-based start pages. */
  async function outlineSections(doc){
    let outline=null;
    try{if(typeof doc.getOutline==='function')outline=await doc.getOutline()}catch(err){outline=null}
    if(!Array.isArray(outline)||!outline.length)return {reliable:false,reason:'没有可用的大纲目录',items:[]};
    if(outline.length<2)return {reliable:false,reason:'大纲目录条目不足，无法可靠分段',items:[]};
    const entries=[];
    let last=0;
    for(const item of outline){
      const raw=item&&item.title;
      const title=typeof raw==='string'?raw.trim():'';
      if(!title)return {reliable:false,reason:'大纲目录存在空标题',items:[]};
      let page=0;
      try{page=await destPage(doc,item)}catch(err){page=0}
      if(!Number.isInteger(page)||page<1||page>doc.numPages)return {reliable:false,reason:'大纲目录的起始页无效',items:[]};
      if(page===last)return {reliable:false,reason:'大纲目录的起始页重复',items:[]};
      if(page<last)return {reliable:false,reason:'大纲目录的起始页未按顺序排列',items:[]};
      last=page;
      entries.push({title,pageStart:page});
    }
    const items=entries.map((entry,i)=>({
      index:i,title:entry.title,pageStart:entry.pageStart,
      pageEnd:i+1<entries.length?entries[i+1].pageStart-1:doc.numPages
    }));
    return {reliable:true,reason:'',items};
  }

  function sectionText(pages,pageStart,pageEnd){
    const parts=[];
    for(let p=pageStart;p<=pageEnd;p++)if(pages[p])parts.push(pages[p]);
    return parts.join('\n\n');
  }

  async function inspect(input,options={},progress=()=>{}){
    if(typeof options==='function'){progress=options;options={}}
    return withDocument(input,options,progress,async(doc,limits)=>{
      const pages=await readPages(doc,Array.from({length:doc.numPages},(_,i)=>i+1),limits.progress,limits.maxChars);
      let info={};
      try{const meta=await doc.getMetadata();info=(meta&&meta.info)||{}}catch(err){info={}}
      const rawTitle=info.Title;
      const title=typeof rawTitle==='string'?rawTitle.trim().slice(0,220):'';
      const outline=await outlineSections(doc);
      if(!outline.reliable)return {title,reliable:false,reason:outline.reason,sections:[]};
      const sections=outline.items.map(item=>{
        const text=sectionText(pages,item.pageStart,item.pageEnd);
        return {index:item.index,title:item.title,pageStart:item.pageStart,pageEnd:item.pageEnd,text,chars:text.length,words:countWords(text)};
      });
      return {title,reliable:true,reason:'',sections};
    });
  }

  /* null => outline sections; {indices} => inspect section indexes; {ranges} => explicit page ranges. */
  function normalizeWhich(which,doc){
    if(which===undefined||which===null)return null;
    let list;
    if(Array.isArray(which))list=which;
    else if(typeof which==='number'||(which&&typeof which==='object'))list=[which];
    else fail('分段参数无效。');
    if(list.length&&list.every(item=>typeof item==='number'))return {indices:list.map(n=>Math.trunc(n))};
    const ranges=list.map((item,i)=>{
      if(!item||typeof item!=='object')fail('分段页码范围无效。');
      const pageStart=Number(item.pageStart),pageEnd=Number(item.pageEnd);
      if(!Number.isInteger(pageStart)||!Number.isInteger(pageEnd)||pageStart<1||pageEnd>doc.numPages||pageStart>pageEnd)fail('分段页码范围无效。');
      return {index:Number.isInteger(item.index)?item.index:i,title:typeof item.title==='string'?item.title:'',pageStart,pageEnd};
    });
    return {ranges};
  }

  async function extract(input,which,options={},progress=()=>{}){
    if(typeof options==='function'){progress=options;options={}}
    return withDocument(input,options,progress,async(doc,limits)=>{
      const spec=normalizeWhich(which,doc);
      let ranges;
      if(spec===null||spec.indices){
        const outline=await outlineSections(doc);
        if(!outline.reliable)return {sections:[]};
        if(spec===null)ranges=outline.items;
        else{
          const wanted=new Set(spec.indices);
          ranges=outline.items.filter(item=>wanted.has(item.index));
        }
      }else ranges=spec.ranges;
      if(!ranges.length)return {sections:[]};
      const wantedPages=[],seen=new Set();
      for(const r of ranges)for(let p=r.pageStart;p<=r.pageEnd;p++)if(!seen.has(p)){seen.add(p);wantedPages.push(p)}
      wantedPages.sort((a,b)=>a-b);
      const pages=await readPages(doc,wantedPages,limits.progress,limits.maxChars);
      const sections=ranges.map(r=>{
        const text=sectionText(pages,r.pageStart,r.pageEnd);
        return {index:r.index,title:r.title,pageStart:r.pageStart,pageEnd:r.pageEnd,text,chars:text.length,words:countWords(text)};
      });
      return {sections};
    });
  }

  return {inspect,extract};
})();
