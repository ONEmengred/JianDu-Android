/* Split an EPUB into individual articles with sanitized HTML, scoped CSS and offline image assets.
   Mirrors tools/split_ebook.py: same spine walk, same skip rules, same article filtering.
   Also supports a lightweight index pass (no sanitizing/assets) and selective extraction of
   only the chosen spine documents. Everything stays on-device; no network access, no script/event
   attributes, no remote resources. */
(function(){
  'use strict';
  const MI=1024*1024,MAX_UNZIP=64*MI,MAX_ENTRIES=800,MAX_CSS=2*MI;
  const REMOTE=/^(?:https?:|data:|mailto:|javascript:|tel:|#|\/\/)/i;
  const IMAGE_MIME={'.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.gif':'image/gif','.webp':'image/webp','.svg':'image/svg+xml','.bmp':'image/bmp'};
  const DROP=new Set(['script','style','link','meta','base','title','head','iframe','frame','frameset','object','embed','applet','param','form','input','button','select','textarea','option','optgroup','datalist','output','progress','meter','canvas','audio','video','track','source','template','noscript','dialog','slot','portal','foreignobject','animate','animatetransform','animatemotion','set','marquee']);
  const UNWRAP=new Set(['picture','font','center','big','tt','strike','nobr','wbr','main']);
  const DROP_ATTR=/^(?:on[a-z]+|srcdoc|srcset|data-src|data-srcset|data-original|background|poster|longdesc|usemap|ismap|formaction|action|ping|manifest|codebase|archive|classid|integrity|crossorigin|download|target|xlink:type|xlink:show|xlink:actuate|xlink:role|xlink:arcrole)$/i;
  const KEEP_ATTR=new Set(['class','id','style','title','lang','dir','role','align','valign','colspan','rowspan','headers','scope','abbr','start','reversed','type','value','width','height','border','cellpadding','cellspacing','alt','datetime','cite','span','summary','open','viewbox','preserveaspectratio','d','fill','fill-rule','fill-opacity','stroke','stroke-width','stroke-linecap','stroke-linejoin','stroke-dasharray','stroke-opacity','stroke-miterlimit','opacity','transform','points','x','y','x1','y1','x2','y2','cx','cy','r','rx','ry','dx','dy','offset','stop-color','stop-opacity','gradientunits','gradienttransform','patternunits','patterncontentunits','markerwidth','markerheight','refx','refy','orient','clip-path','clip-rule','mask','filter','text-anchor','dominant-baseline','font-family','font-size','font-weight','font-style','letter-spacing','version','xml:space','vector-effect']);
  const URL_ATTR=/^(?:fill|stroke|filter|clip-path|mask|marker-start|marker-mid|marker-end)$/i;
  const BLOCK_SEL='p,li,h1,h2,h3,h4,h5,h6,blockquote,figcaption,td,dd';
  const STAND_BLOCK_TAGS=new Set(['p','div','section','article','aside','header','footer','main','h1','h2','h3','h4','h5','h6','blockquote','figure','figcaption','li','td','dd','th','pre','address']);
  const STAND_RE=/(?:stand-?first|dek|sub-?head|sub-?title|lede|standfirst)/i;
  const DECL_MSG='这本 EPUB 的排版声明无法安全解析（含自定义实体或内部声明），已停止处理。这不是你的操作问题；请尝试换一个来源版本或重新下载，若仍报错，请反馈刊名和期号。';

  const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
  const fail=msg=>{throw new Error(msg)};
  const countWords=t=>(t.match(/[A-Za-z]+(?:['’][A-Za-z]+)*/g)||[]).length;
  const decoder=new TextDecoder('utf-8');
  const decode=bytes=>decoder.decode(bytes);
  const dirname=p=>{const i=String(p||'').lastIndexOf('/');return i<0?'':p.slice(0,i)};
  function resolveLocal(base,ref){
    if(ref==null)return null;
    let r=String(ref).trim();
    if(!r||REMOTE.test(r))return null;
    r=r.split('#')[0].split('?')[0];
    if(!r)return null;
    try{r=decodeURIComponent(r)}catch(error){}
    r=r.replace(/\\/g,'/');
    // EPUB zip paths are POSIX and relative; keep the exact base prefix for lookups.
    const parts=(base?base.split('/'):[]).concat(r.split('/'));
    const out=[];
    for(const part of parts){
      if(!part||part==='.')continue;
      if(part==='..'){if(!out.length)return null;out.pop();continue}
      out.push(part);
    }
    return out.length?out.join('/'):null;
  }
  // Allow plain DOCTYPE declarations (e.g. <!DOCTYPE html>, PUBLIC/SYSTEM forms) by stripping them
  // before parsing, while still rejecting custom ENTITY declarations and DOCTYPE internal subsets
  // (XXE/entity-expansion guard). Quotes inside a declaration are respected so a '>' or '[' in a
  // public/system identifier does not end the scan early.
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
  function parseDoc(text){
    text=stripDecl(text);
    try{
      const d=new DOMParser().parseFromString(text,'application/xhtml+xml');
      if(d.getElementsByTagName('parsererror').length===0)return d;
    }catch(error){}
    return new DOMParser().parseFromString(text,'text/html');
  }
  function firstTagText(doc,tag){
    const els=doc.getElementsByTagName(tag);
    return els.length?clean(els[0].textContent):'';
  }
  function countImages(doc){
    return doc.getElementsByTagName('img').length+doc.getElementsByTagName('image').length;
  }
  function plainText(doc){
    if(!doc.body)return'';
    const clone=doc.body.cloneNode(true);
    for(const el of Array.from(clone.querySelectorAll('script,style,svg')))el.remove();
    return clean(clone.textContent||'');
  }
  // Clone body with non-content chrome removed; used by index text and intro paragraphs.
  function strippedBodyClone(doc){
    if(!doc.body)return null;
    const clone=doc.body.cloneNode(true);
    for(const el of Array.from(clone.querySelectorAll('script,style,svg,nav,noscript,template')))el.remove();
    return clone;
  }
  // Paragraph-preserving plain text for difficulty features (not the collapsed reading text).
  function indexTextOf(clone){
    if(!clone)return '';
    const parts=[];
    for(const el of Array.from(clone.querySelectorAll(BLOCK_SEL))){
      const t=clean(el.textContent||'');
      if(t)parts.push(t);
    }
    if(parts.length)return parts.join('\n\n');
    return clean(clone.textContent||'');
  }
  function metaContent(doc,attr,value){
    const want=value.toLowerCase();
    for(const m of Array.from(doc.getElementsByTagName('meta'))){
      if((m.getAttribute(attr)||'').toLowerCase()===want){
        const c=clean(m.getAttribute('content')||'');
        if(c)return c;
      }
    }
    return '';
  }
  // Lightweight index metadata for one spine document: no sanitizing, CSS or asset collection.
  function indexFields(doc){
    const clone=strippedBodyClone(doc);
    const text=indexTextOf(clone);
    const words=countWords(text);
    const images=countImages(doc);
    let standEl=null,standfirst='';
    const scope=clone||doc;
    for(const el of Array.from(scope.getElementsByTagName('*'))){
      const tag=(el.localName||el.tagName||'').toLowerCase();
      if(!STAND_BLOCK_TAGS.has(tag))continue;
      if(!STAND_RE.test((el.getAttribute('class')||'')+' '+(el.getAttribute('id')||'')))continue;
      const t=clean(el.textContent||'');
      if(!t)continue;
      standEl=el;standfirst=t.slice(0,400);
      break;
    }
    if(!standfirst)standfirst=(metaContent(doc,'name','description')||metaContent(doc,'property','og:description')).slice(0,400);
    let intro='';
    const ps=clone?Array.from(clone.getElementsByTagName('p')):[];
    for(const p of ps){
      if(standEl&&(!(standEl.compareDocumentPosition(p)&4)||standEl.contains(p)))continue;
      const t=clean(p.textContent||'');
      if(t.length>=40){intro=t.slice(0,260);break}
    }
    if(!intro&&standfirst)intro=standfirst.slice(0,260);
    if(!intro&&text)intro=(text.split('\n\n')[0]||'').slice(0,260);
    return {text,chars:text.length,words,images,standfirst,intro};
  }

  function* splitEpubSteps(input,isCancelled,options){
    options=options||{};
    const indexOnly=!!options.indexOnly;
    const wanted=options.wanted instanceof Set?options.wanted:toWanted(options.wanted);
    const wantedLower=wanted?new Set(Array.from(wanted).map(h=>String(h).toLowerCase())):null;
    const checkCancel=()=>{
      if(isCancelled&&isCancelled()){const e=new Error('拆分已取消');e.cancelled=true;throw e}
    };
    const bytes=input instanceof Uint8Array?input:new Uint8Array(input||[]);
    if(bytes.length<4||bytes[0]!==0x50||bytes[1]!==0x4b)fail('电子书不是有效的 EPUB 文件。');
    yield {phase:'unzip',loaded:0,total:0};
    let total=0,count=0,files;
    try{
      files=fflate.unzipSync(bytes,{filter:file=>{
        if(file.name.endsWith('/'))return false;
        if(/(?:^|\/)(?:\.\.|__MACOSX)/.test(file.name))return false;
        total+=file.originalSize||0;
        if(++count>MAX_ENTRIES||total>MAX_UNZIP)fail('电子书内容过大，暂不支持拆分。');
        return true;
      }});
    }catch(error){
      if(/^电子书/.test(error.message))throw error;
      fail('无法读取这本 EPUB，文件可能不完整。');
    }
    const lookup=new Map(Object.keys(files).map(path=>[path.toLowerCase(),path]));
    const getFile=p=>files[p]||files[lookup.get(String(p).toLowerCase())];
    const containerText=files['META-INF/container.xml']?decode(files['META-INF/container.xml']):'';
    if(!containerText)fail('EPUB 缺少目录信息，无法解析。');
    const containerDoc=parseDoc(containerText);
    const rootfile=Array.from(containerDoc.getElementsByTagNameNS('*','rootfile'))
      .find(r=>r.getAttribute('media-type')==='application/oebps-package+xml'||/\.opf$/i.test(r.getAttribute('full-path')||''))
      ||containerDoc.getElementsByTagNameNS('*','rootfile')[0];
    const opfPath=rootfile&&rootfile.getAttribute('full-path');
    if(!opfPath||!getFile(opfPath))fail('EPUB 缺少内容清单，无法解析。');
    const opfRaw=decode(getFile(opfPath));
    const opfDoc=parseDoc(opfRaw);
    const opfBase=dirname(opfPath);
    const title=clean(opfDoc.getElementsByTagNameNS('*','title')[0]?.textContent||'').slice(0,220);
    const manifest=new Map();
    for(const item of Array.from(opfDoc.getElementsByTagNameNS('*','item'))){
      const id=item.getAttribute('id'),href=item.getAttribute('href');
      if(!id||!href)continue;
      manifest.set(id,{href,full:resolveLocal(opfBase,href),media:item.getAttribute('media-type')||''});
    }
    const spine=[];
    const spineEl=opfDoc.getElementsByTagNameNS('*','spine')[0];
    if(spineEl){
      for(const ref of Array.from(spineEl.getElementsByTagNameNS('*','itemref'))){
        const item=manifest.get(ref.getAttribute('idref'));
        if(item&&item.full&&/\.(?:html?|xhtml?)$/i.test(item.full))spine.push(item.full);
      }
    }
    yield {phase:'parse',loaded:0,total:spine.length};
    let ncxPath='';
    const tocId=spineEl&&spineEl.getAttribute('toc');
    if(tocId&&manifest.get(tocId))ncxPath=manifest.get(tocId).full||'';
    if(!ncxPath){
      for(const item of manifest.values()){
        if(item.media==='application/x-dtbncx+xml'||/\.ncx$/i.test(item.full||'')){ncxPath=item.full||'';break}
      }
    }
    const leaf=new Map(),parent=new Map();
    if(ncxPath&&getFile(ncxPath)){
      const ncxRaw=decode(getFile(ncxPath));
      const ncxText=stripDecl(ncxRaw);
      try{
        const ncx=parseDoc(ncxText);
        const base=dirname(ncxPath);
        const walk=nav=>{
          const label=clean(nav.getElementsByTagNameNS('*','navLabel')[0]?.getElementsByTagNameNS('*','text')[0]?.textContent||'');
          const content=Array.from(nav.childNodes||[]).find(n=>n.nodeType===1&&n.localName==='content');
          const src=content&&content.getAttribute('src');
          const href=src?resolveLocal(base,src):null;
          const kids=Array.from(nav.childNodes||[]).filter(n=>n.nodeType===1&&n.localName==='navPoint');
          if(href){
            if(kids.length)parent.set(href,label);
            else leaf.set(href,label);
          }
          for(const kid of kids)walk(kid);
        };
        const navMap=ncx.getElementsByTagNameNS('*','navMap')[0];
        if(navMap){
          for(const kid of Array.from(navMap.childNodes||[])){
            if(kid.nodeType===1&&kid.localName==='navPoint')walk(kid);
          }
        }
      }catch(error){
        if(error&&error.message===DECL_MSG)throw error;
        /* a damaged NCX just means no titles; spine still works */
      }
    }

    // Full extraction for one spine doc: sanitize HTML, scope CSS, collect local image assets.
    const extractArticle=(doc,href,name,section,si,nImg)=>{
      const assets=[];
      const assetIndex=new Map();
      const assetFor=full=>{
        if(!full)return null;
        const key=files[full]?full:lookup.get(full.toLowerCase());
        if(!key||!files[key])return null;
        const ext=('.'+key.split('.').pop()).toLowerCase();
        const type=IMAGE_MIME[ext];
        if(!type)return null;
        if(assetIndex.has(key))return `jd-asset:${assetIndex.get(key)}`;
        const index=assets.length;
        assets.push({type,bytes:files[key]});
        assetIndex.set(key,index);
        return `jd-asset:${index}`;
      };

      const cssParts=[];
      const cssVisited=new Set();
      const cssText=(text,dir,depth)=>{
        if(!text)return'';
        if(text.length>MAX_CSS)text=text.slice(0,MAX_CSS);
        text=text.replace(/\/\*[\s\S]*?\*\//g,'');
        text=text.replace(/@import\s+(?:url\s*\(\s*)?["']?([^"')\s;]+)["']?\s*\)?\s*[^;]*;?/gi,(m,ref)=>{
          if(depth>8)return'';
          const full=resolveLocal(dir,ref);
          if(!full||!/\.css$/i.test(full)||cssVisited.has(full))return'';
          cssVisited.add(full);
          const file=getFile(full);
          return file?cssText(decode(file),dirname(full),depth+1):'';
        });
        text=text.replace(/@font-face\s*\{[^}]*\}/gi,'');
        text=text.replace(/url\s*\(\s*(["']?)([^"')]*)\1\s*\)/gi,(m,q,ref)=>{
          const full=resolveLocal(dir,ref);
          const asset=full?assetFor(full):null;
          return asset?`url("${asset}")`:'url("about:blank")';
        });
        text=text.replace(/expression\s*\(/gi,'(').replace(/javascript\s*:/gi,'').replace(/behavior\s*:/gi,'x:').replace(/-moz-binding\s*:/gi,'x:');
        return text;
      };
      for(const node of Array.from(doc.getElementsByTagName('*'))){
        const tag=node.localName&&node.localName.toLowerCase();
        if(tag==='link'){
          const rel=(node.getAttribute('rel')||'').toLowerCase();
          const ref=node.getAttribute('href');
          if(rel.split(/\s+/).includes('stylesheet')&&ref){
            const full=resolveLocal(dirname(href),ref);
            if(full&&/\.css$/i.test(full)&&!cssVisited.has(full)){
              cssVisited.add(full);
              const file=getFile(full);
              if(file)cssParts.push(cssText(decode(file),dirname(full),0));
            }
          }
        }else if(tag==='style'){
          cssParts.push(cssText(node.textContent||'',dirname(href),0));
        }
      }

      const body=doc.body||doc.documentElement;
      const sanitizeAttrs=(el,tag)=>{
        for(const attr of Array.from(el.attributes||[])){
          const name=attr.name.toLowerCase();
          if(name.startsWith('xmlns')&&name!=='xmlns'){el.removeAttribute(attr.name);continue}
          if(DROP_ATTR.test(name)||name.startsWith('on')){el.removeAttribute(attr.name);continue}
          if(name==='style'){
            if(/url\s*\(|expression\s*\(|javascript\s*:|@import|behavior\s*:|-moz-binding/i.test(attr.value))el.removeAttribute(attr.name);
            continue;
          }
          if(URL_ATTR.test(name)&&/url\s*\(/i.test(attr.value)&&!/url\s*\(\s*['"]?#/i.test(attr.value)){el.removeAttribute(attr.name);continue}
          if(name==='href'||name==='xlink:href'){
            const val=(attr.value||'').trim();
            if(tag==='a'&&/^(?:#|https?:|mailto:|tel:)/i.test(val))continue;
            if(tag==='use'&&/^#/.test(val))continue;
            if(tag==='image'){
              el.removeAttribute(attr.name);
              const full=resolveLocal(dirname(href),val);
              const asset=full?assetFor(full):null;
              if(asset)el.setAttribute('data-jd-img',asset);
              else el.setAttribute('data-jd-drop','1');
              continue;
            }
            el.removeAttribute(attr.name);continue;
          }
          if(name==='src'){
            if(tag==='img'){
              const full=resolveLocal(dirname(href),attr.value);
              const asset=full?assetFor(full):null;
              if(asset)el.setAttribute('src',asset);
              else el.setAttribute('data-jd-drop','1');
            }else el.removeAttribute(attr.name);
            continue;
          }
          if(!KEEP_ATTR.has(name)&&!name.startsWith('data-')&&!name.startsWith('aria-')&&!name.startsWith('xmlns')){
            // Unknown presentational attributes are dropped; harmless ones remain above.
            el.removeAttribute(attr.name);
          }
        }
        if(tag==='img'&&el.getAttribute('data-jd-drop')){el.remove();return}
        if(tag==='img'&&!el.hasAttribute('src')){el.remove();return}
        if(tag==='image'){
          const src=el.getAttribute('data-jd-img');
          if(src){el.removeAttribute('data-jd-img');el.setAttribute('href',src);el.setAttribute('xlink:href',src)}
          else el.remove();
        }
      };
      const cleanChildren=parent=>{
        let node=parent.firstChild;
        while(node){
          const next=node.nextSibling;
          if(node.nodeType===8){node.remove();node=next;continue}
          if(node.nodeType!==1){node=next;continue}
          const tag=(node.localName||node.tagName||'').toLowerCase();
          if(DROP.has(tag)){node.remove();node=next;continue}
          if(UNWRAP.has(tag)){
            cleanChildren(node);
            while(node.firstChild)parent.insertBefore(node.firstChild,node);
            node.remove();node=next;continue;
          }
          if(node.classList&&Array.from(node.classList).some(c=>/^calibre_navbar\d*$/i.test(c))){node.remove();node=next;continue}
          if(tag==='p'&&/^\s*This article was downloaded by/i.test(node.textContent||'')){node.remove();node=next;continue}
          sanitizeAttrs(node,tag);
          if(node.parentNode===parent)cleanChildren(node);
          node=next;
        }
      };
      cleanChildren(body);
      // Drop leftover navigation/landmark chrome by role or hidden.
      for(const node of Array.from(body.querySelectorAll('nav,[hidden],[aria-hidden="true"]'))){
        if(node.closest&&node.isConnected)node.remove();
      }
      const html=(body.innerHTML||'').trim();
      const text=clean(body.textContent||'');
      const words=countWords(text);
      if(!((text.length>=200&&words>=40)||assets.length>0))return null;
      return {title:name,section,href,spine:si,chars:text.length,images:assets.length||nImg,words,text,html,css:cssParts.join('\n'),assets};
    };

    const articles=[];
    let currentSection='';
    const seen=new Set();
    // In selective mode this counts index-accepted articles (selected or not) so fallback
    // "Article N" names stay identical to indexEpub's numbering.
    let numbered=0;
    for(let si=0;si<spine.length;si++){
      const href=spine[si];
      yield {phase:'split',loaded:si,total:spine.length};
      checkCancel();
      if(seen.has(href))continue;
      seen.add(href);
      const data=getFile(href);
      if(!data)continue;
      const raw=decode(data);
      const doc=parseDoc(raw);
      const base=href.split('/').pop().toLowerCase();
      const h1=firstTagText(doc,'h1'),h2=firstTagText(doc,'h2'),titleTag=firstTagText(doc,'title');
      const rawText=plainText(doc);
      const nImg=countImages(doc);
      const nLinks=(raw.match(/<a\b[^>]*href\s*=/gi)||[]).length;
      const isLeaf=leaf.has(href);
      const ncxTitle=leaf.get(href)||'';
      const adClass=Array.from(doc.getElementsByTagName('*')).some(el=>/\bad_(?:h1|div|li|image)\b/i.test(el.getAttribute('class')||''));
      const isAd=adClass||/^ad[_-]|ad_page/i.test(base);
      if(isAd)continue;
      if(/downloaded by calibre/i.test(rawText)&&rawText.length<600)continue;
      if(!isLeaf&&!h1){
        if(h2||ncxTitle||titleTag)currentSection=h2||ncxTitle||titleTag||currentSection;
        continue;
      }
      if(rawText.length<300&&nImg===0)continue;
      if(isLeaf&&nLinks>=10&&rawText.length<600)continue;
      const section=parent.get(href)||currentSection||'';
      const titleFor=articleNo=>{
        const fallback=`Article ${articleNo}`;
        let name=clean(ncxTitle||h1||titleTag.replace(/\s*\|\s*(?:WIRED|The New Yorker|The Atlantic)\s*$/i,'')||fallback);
        if(!name)name=fallback;
        return name;
      };

      if(indexOnly){
        const fields=indexFields(doc);
        if(!((fields.text.length>=200&&fields.words>=40)||nImg>0))continue;
        articles.push({spine:si,href,title:titleFor(articles.length+1),section,standfirst:fields.standfirst,intro:fields.intro,text:fields.text,chars:fields.chars,words:fields.words,images:nImg});
        continue;
      }

      if(wanted){
        const fields=indexFields(doc);
        const acceptedByIndex=(fields.text.length>=200&&fields.words>=40)||nImg>0;
        const articleNo=numbered+1;
        if(acceptedByIndex)numbered++;
        if(!(wanted.has(href)||wantedLower.has(href.toLowerCase())))continue;
        const article=extractArticle(doc,href,titleFor(articleNo),section,si,nImg);
        if(article)articles.push(article);
        continue;
      }

      const article=extractArticle(doc,href,titleFor(articles.length+1),section,si,nImg);
      if(article)articles.push(article);
    }
    if(!articles.length)fail('这本电子书没有可拆分出的文章。');
    yield {phase:'split',loaded:spine.length,total:spine.length};
    return {title:title||'未命名电子书',articles};
  }

  function toWanted(hrefs){
    if(hrefs==null)return undefined;
    const out=new Set();
    const list=typeof hrefs==='string'?[hrefs]:Array.from(hrefs);
    for(const href of list){if(href!=null)out.add(String(href));}
    return out;
  }
  function runStepsSync(steps){
    let next=steps.next();
    while(!next.done)next=steps.next();
    return next.value;
  }
  async function runStepsAsync(steps,onProgress,isCancelled){
    let done=false;
    try{
      let next=steps.next();
      while(!next.done){
        if(isCancelled&&isCancelled()){const error=new Error('拆分已取消');error.cancelled=true;throw error}
        if(onProgress)onProgress(next.value);
        // Yield to the UI between spine chapters so progress paints and cancellation stay responsive.
        await new Promise(resolve=>setTimeout(resolve,0));
        if(isCancelled&&isCancelled()){const error=new Error('拆分已取消');error.cancelled=true;throw error}
        next=steps.next();
      }
      done=true;
      return next.value;
    }finally{
      if(!done&&typeof steps.return==='function')steps.return();
    }
  }

  function splitEpub(input){
    return runStepsSync(splitEpubSteps(input));
  }
  function indexEpub(input){
    return runStepsSync(splitEpubSteps(input,undefined,{indexOnly:true}));
  }
  function splitEpubSelected(input,hrefs){
    return runStepsSync(splitEpubSteps(input,undefined,{wanted:toWanted(hrefs)}));
  }
  async function splitEpubAsync(input,onProgress,isCancelled){
    return runStepsAsync(splitEpubSteps(input,isCancelled),onProgress,isCancelled);
  }
  async function splitEpubSelectedAsync(input,hrefs,onProgress,isCancelled){
    return runStepsAsync(splitEpubSteps(input,isCancelled,{wanted:toWanted(hrefs)}),onProgress,isCancelled);
  }

  window.Splitter={splitEpub,splitEpubAsync,indexEpub,splitEpubSelected,splitEpubSelectedAsync};
})();
