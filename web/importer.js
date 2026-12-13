/* Plain-text extraction only. Imported files never become live markup. */
'use strict';
window.Importer=(()=>{
  const MI=1024*1024, maxBytes=20*MI, maxChars=650000, maxPages=400;
  const fail=msg=>{throw new Error(msg)};
  const lines=text=>text.replace(/\r\n?/g,'\n').replace(/[\x00-\x08\x0b-\x1f\x7f]/g,'').split('\n').map(t=>t.replace(/[\t \u00a0]+/g,' ').trim()).filter(Boolean);
  function decode(bytes){
    const [a,b]=bytes;
    if(a===255&&b===254)return new TextDecoder('utf-16le').decode(bytes);
    if(a===254&&b===255)return new TextDecoder('utf-16be').decode(bytes);
    if(bytes.subarray(0,4000).includes(0))fail('文件看起来不是纯文本，请另存为 UTF-8 格式。');
    try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{return new TextDecoder('gb18030').decode(bytes)}
  }
  function xml(s){
    if(/<!DOCTYPE|<!ENTITY/i.test(s))fail('这份文档使用了不支持的 XML 声明。');
    const doc=new DOMParser().parseFromString(s,'application/xml');
    if(doc.querySelector('parsererror'))fail('无法解析文档结构，请重新另存。');
    return doc;
  }
  const tags=(node,tag)=>Array.from(node.getElementsByTagNameNS('*',tag));
  function office(bytes,type){
    let size=0,count=0,files;
    const wanted=type==='docx'?/^word\/document\.xml$/:/^ppt\/(?:slides\/slide\d+|presentation)\.xml$|^ppt\/_rels\/presentation\.xml\.rels$/;
    try{
      files=fflate.unzipSync(bytes,{filter:file=>{
        if(!wanted.test(file.name))return false;
        size+=file.originalSize;
        if(++count>maxPages+2||size>28*MI||file.originalSize>18*MI)fail('文档过大，请拆成几份再导入。');
        return true;
      }});
    }catch(e){fail(e.message.startsWith('文档')?e.message:'无法打开文件，请检查格式或解除密码保护。')}
    const read=path=>xml(decode(files[path]));
    const paras=node=>tags(node,'p').map(p=>Array.from(p.getElementsByTagName('*')).map(el=>{
      if(el.localName==='t' && el.closest && !el.closest('del'))return el.textContent;
      if(['br','cr','tab'].includes(el.localName))return ' ';
      return '';
    }).join('').trim()).filter(Boolean);
    if(type==='docx'){
      if(!files['word/document.xml'])fail('没有找到 Word 正文。');
      return paras(read('word/document.xml')).join('\n');
    }
    let paths=Object.keys(files).filter(t=>t.startsWith('ppt/slides/')).sort((a,b)=>parseInt(a.match(/\d+/)[0])-parseInt(b.match(/\d+/)[0]));
    if(paths.length>maxPages)fail('幻灯片超过 400 页，请拆分后再导入。');
    if(files['ppt/presentation.xml']&&files['ppt/_rels/presentation.xml.rels']){
      const refs=new Map(tags(read('ppt/_rels/presentation.xml.rels'),'Relationship').map(r=>[r.getAttribute('Id'),(r.getAttribute('Target')||'').replace(/^\/ppt\//,'').replace(/^\.\//,'')]));
      const ordered=tags(read('ppt/presentation.xml'),'sldId').map(e=>{
        const id=Array.from(e.attributes).find(a=>a.localName==='id'&&a.prefix)?.value;
        return 'ppt/'+refs.get(id);
      }).filter(p=>files[p]);
      if(ordered.length===paths.length)paths=ordered;
    }
    return paths.map(p=>paras(read(p)).join('\n')).join('\n\n');
  }
  const loaded={};
  function load(lib){
    return loaded[lib] ||= new Promise((resolve,reject)=>{
      const s=document.createElement('script');s.src='vendor/'+lib+'.js';s.onload=resolve;
      s.onerror=()=>{delete loaded[lib];reject(new Error('找不到本地 PDF 解析组件。'))};document.head.append(s);
    });
  }
  async function pdf(bytes,progress){
    await load('worker');await load('pdf');
    const task=pdfjsLib.getDocument({data:bytes,isEvalSupported:false,useWorkerFetch:false,disableFontFace:true,useSystemFonts:true,stopAtErrors:false});
    let empty=0,total=0;
    try{
      const doc=await task.promise;
      if(doc.numPages>maxPages)fail('PDF 超过 400 页，请先拆分。');
      const pages=[];
      for(let i=1;i<=doc.numPages;i++){
        progress(`正在提取第 ${i} / ${doc.numPages} 页`);
        const page=await doc.getPage(i),data=await page.getTextContent(),rows=[];
        let row='',lastY=null,lastX=null;
        for(const it of data.items){
          if(typeof it.str!=='string')continue;
          const y=it.transform[5],x=it.transform[4];
          if(lastY!=null&&Math.abs(y-lastY)>Math.max(it.height*.58,3)&&row){rows.push(row);row=''}
          if(row&&lastX!=null&&x-lastX>Math.max(1,it.height*.12)&&!row.endsWith(' '))row+=' ';
          row+=it.str;lastX=x+it.width;lastY=y;
          if(it.hasEOL){rows.push(row);row='';lastX=null}
        }
        if(row)rows.push(row);
        const text=rows.map(s=>s.trim()).filter(Boolean).join('\n').replace(/([a-z])-\n([a-z])/g,'$1$2').replace(/([^.!?。！？:：])\n(?=[a-zA-Z])/g,'$1 ');
        if(!text.trim())empty++; else pages.push(text);
        total+=text.length;if(total>maxChars)fail('正文过长，请将文章拆分后再导入。');page.cleanup();
      }
      if(!pages.length)fail('这份 PDF 没有可提取的文字，可能是扫描件。请先用 OCR 识别后再导入。');
      return {text:pages.join('\n\n'),warning:empty?`有 ${empty} 页没有可提取的文字，扫描页需要先做 OCR。`:''};
    }catch(err){
      if(err.name==='PasswordException')fail('PDF 有密码保护，请解锁后再导入。');
      if(/[\u4e00-\u9fff]/.test(err.message))throw err;
      fail('PDF 解析失败，请确认文件完整，或更新系统 WebView 后重试。');
    }finally{await task.destroy().catch(()=>{})}
  }
  async function parse(file,progress=()=>{}){
    const ext=file.name.split('.').pop().toLowerCase();
    if(!['pdf','txt','docx','pptx'].includes(ext))fail('请选择 DOCX、PPTX、PDF 或 TXT 文件。');
    if(file.size>maxBytes)fail('文件超过 20 MB，请拆分后导入。');
    if(!file.size)fail('这个文件没有内容。');
    const bytes=new Uint8Array(await file.arrayBuffer());
    const result=ext==='pdf'?await pdf(bytes,progress):{text:ext==='txt'?decode(bytes):office(bytes,ext)};
    if(result.text.length>maxChars)fail('正文超过 65 万字符，请拆分后再导入。');
    const text=lines(result.text).join('\n\n');
    if(!text)fail('未发现可读正文。图片中的文字需要先做 OCR。');
    return {title:file.name.replace(/\.[^.]+$/,'').slice(0,130)||'未命名文档',kind:'导入',topic:ext.toUpperCase(),text,warning:result.warning||''};
  }
  // Extract only plain text from RSS. Do not create image, frame or media elements in the document.
  function feed(raw){
    const doc=xml(raw),items=[];
    const clean=s=>{
      const simple=s.replace(/<(?:(?:script|style)\b)[^>]*>[\s\S]*?<\/(?:script|style)>/gi,'').replace(/<\/(?:p|li|h[1-6]|div|blockquote)>|<br\s*\/?>/gi,'\n').replace(/<[^>]*>/g,' ');
      const field=document.createElement('textarea');field.innerHTML=simple.replace(/</g,'&lt;');
      return lines(field.value).join('\n\n');
    };
    for(const item of tags(doc,'item')){
      const field=n=>tags(item,n)[0]?.textContent||'';
      const title=clean(field('title')),url=field('link').trim(),html=field('encoded')||field('description');
      const blocks=Array.from(html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi),m=>clean(m[1].replace(/<[^>]*>/g,'').replace(/\s+/g,' '))).filter(s=>s.length>55&&!/^(Discover the cosmos|Editor’s [Nn]ote|Image [Cc]redit|For more information|Related links|Last Updated)/i.test(s));
      const text=[...new Set(blocks.length?blocks:lines(clean(html)).filter(s=>s.length>65))].join('\n\n');
      if(!/^https:\/\/(?:[a-z0-9-]+\.)*nasa\.gov\//i.test(url)||!title||text.length<250||text.length>maxChars)continue;
      items.push({title:title.slice(0,180),url,text,kind:'更新',topic:'NASA',date:Date.parse(field('pubDate'))||0,art:'stars'});
      if(items.length===8)break;
    }
    if(!items.length)fail('这次没有获取到可读的文章，请稍后再试。');
    return items;
  }
  return {parse,feed};
})();
