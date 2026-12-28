'use strict';
// A port is transferred only to the packaged page by ReaderActivity. Imported text
// stays in this WebView and the on-device English → Chinese translation engine.
//
// Quality pipeline (all local, around the on-device ML Kit model):
//   1. clean hard wraps / hyphenated line breaks / curly quotes / stray spaces;
//   2. protect known names and ALL-CAPS acronyms behind [[n]] placeholders;
//   3. translate sentence groups (≤ ~400 chars) one request at a time;
//   4. restore placeholders, apply the fixed glossary, fix Chinese punctuation.
// The on-device model itself is unchanged; these steps only remove common
// causes of garbled output (broken words, chopped sentences, mangled names).
const Translation=(()=>{
  let port,serial=0;
  const pending=new Map();
  window.addEventListener('message',event=>{
    if(event.data!=='jiandu-translation'||!event.ports[0]||port)return;
    port=event.ports[0];
    port.onmessage=({data})=>{
      const {id,text,error}=JSON.parse(data),request=pending.get(id);
      if(!request)return;
      clearTimeout(request.timer);pending.delete(id);
      if(error||!text)request.reject(new Error(error||'failed'));else request.resolve(text);
    };
    window.dispatchEvent(new Event('translationready'));
  });
  function send(text,download){
    if(!port)return Promise.reject(new Error('unavailable'));
    return new Promise((resolve,reject)=>{
      const id=++serial;
      const timer=setTimeout(()=>{pending.delete(id);reject(new Error('timeout'))},download?180000:30000);
      pending.set(id,{resolve,reject,timer});
      port.postMessage(JSON.stringify({id,text,download}));
    });
  }

  // ---- 常量 ---------------------------------------------------------------------------
  const CHUNK_MAX=400;        // 单次送模型的字符上限（按句子拼块）
  const CLAUSE_TARGET=280;    // 超长单句按逗号/连接词再切时的目标长度
  const PLACEHOLDER=id=>`[[${id}]]`;
  // 模型可能把半角括号改成全角或加空格，还原时一并容忍。
  const PLACEHOLDER_RE=/[\[［]\s*[\[［]\s*(\d+)\s*[\]］]\s*[\]］]/g;
  const CJK=/[\u3400-\u9fff]/;

  // ---- 固定译法 -----------------------------------------------------------------------
  // 刊名用书名号；机构/品牌给出稳定中文。ci 表示“结果里残留的英文按大小写不敏感整词纠正”；
  // 全大写缩写/品牌保持大小写敏感，避免把普通小写词（wired / calibre / mit）误当专名。
  const GLOSSARY=[
    {en:'The Wall Street Journal',zh:'《华尔街日报》',ci:true},
    {en:'The Washington Post',zh:'《华盛顿邮报》',ci:true},
    {en:'The New York Times',zh:'《纽约时报》',ci:true},
    {en:'The New Yorker',zh:'《纽约客》',ci:true},
    {en:'The Economist',zh:'《经济学人》',ci:true},
    {en:'The Atlantic',zh:'《大西洋月刊》',ci:true},
    {en:'The Guardian',zh:'《卫报》',ci:true},
    {en:'Financial Times',zh:'《金融时报》',ci:true},
    {en:'Wired',zh:'《连线》',wired:true},
    {en:'Harvard University',zh:'哈佛大学'},
    {en:'NASA',zh:'美国国家航空航天局（NASA）',first:'美国国家航空航天局（NASA）',rest:'NASA'},
    {en:'BBC',zh:'英国广播公司（BBC）',first:'英国广播公司（BBC）',rest:'BBC'},
    {en:'MIT',zh:'麻省理工学院'},
    {en:'Reuters',zh:'路透社'},
    {en:'JSTOR',zh:'JSTOR'},
    {en:'Calibre',zh:'Calibre'}
  ];

  function escapeRe(s){return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}
  function wordsRe(s){return s.split(/\s+/).map(escapeRe).join('\\s+');}
  function isTitleEntry(g){return g.zh.charAt(0)==='《';}

  // ---- 1. 预处理 ----------------------------------------------------------------------
  // 行末连字符：environ-\nment → environment；但 well-\nknown 这类真复合词保留连字符。
  const COMPOUND_LEFT=new Set(['well','self','long','short','high','low','full','half','part','cross','first','second','third','one','two','three','open','small','large','old','new','young','free','hard','soft','fast','slow','deep','middle','upper','lower','left','right','north','south','east','west','life','world','water','work','home','school','hand','mind','heart','human','public','private','social','real','true','blue','red','black','white','green','cold','warm','hot','light','dark','fine','wide','narrow','near','far','far','well']);
  function normalizeQuotes(s){
    return s.replace(/[\u2018\u2019\u201A\u201B]/g,"'")
      .replace(/[\u201C\u201D\u201E\u201F]/g,'"')
      .replace(/[\u00A0\u2007\u202F]/g,' ')
      .replace(/[\u200B-\u200D\uFEFF]/g,'');
  }
  function preprocess(source){
    let s=String(source==null?'':source);
    s=s.replace(/\r\n?/g,'\n');
    s=normalizeQuotes(s);
    const paras=s.split(/\n[ \t]*\n+/),out=[];
    for(let p of paras){
      p=p.replace(/\u2011/g,'-');
      // 行末连字符 + 小写续行：真断词则合并，真复合词保留连字符。
      p=p.replace(/([A-Za-z]+)-[ \t]*\n[ \t]*([a-z][A-Za-z]*)/g,(m,left,right)=>COMPOUND_LEFT.has(left.toLowerCase())?left+'-'+right:left+right);
      // 行末连字符 + 大写/数字续行：保留连字符（Anglo-\nSaxon → Anglo-Saxon）。
      p=p.replace(/([A-Za-z0-9])-[ \t]*\n[ \t]*([A-Za-z0-9])/g,'$1-$2');
      // 其余硬换行合并为空格；`\n\n` 段落分隔已在上面保留。
      p=p.replace(/[ \t]*\n[ \t]*/g,' ');
      p=p.replace(/[ \t]+/g,' ');
      p=p.trim();
      if(p)out.push(p);
    }
    return out;
  }

  // ---- 2. 专名保护 --------------------------------------------------------------------
  // 仅首字母大写的 Wired 才可能是刊名：句首时要求后接 magazine/'s/标点/结尾；
  // 小写 wired 是普通词，永不保护也永不替换。
  function wiredAsMagazine(text,start,len){
    const before=text.slice(0,start),after=text.slice(start+len);
    const atSentenceStart=/(^|[.!?]["')\]]?\s+|\n\s*)$/.test(before);
    if(!atSentenceStart)return true;
    return /^\s*(?:'s|,|\.|;|:|-|—|\s+[Mm]agazine\b|\s+[Pp]odcast\b|\s+[Aa]rticle\b|\s+[Ss]tory\b)/.test(after)||/^\s*$/.test(after);
  }
  const TERM_ALTERNATIVES=GLOSSARY.filter(g=>!g.wired).map(g=>'\\b'+wordsRe(g.en)+'\\b').join('|');
  const PROTECT_RE=new RegExp(TERM_ALTERNATIVES+'|\\bWired\\b|\\bWIRED\\b|\\b[A-Z][A-Z0-9]{1,11}\\b','g');
  function protect(text){
    const tokens=[],out=[];
    let last=0,m;
    PROTECT_RE.lastIndex=0;
    while((m=PROTECT_RE.exec(text))){
      const hit=m[0],start=m.index;
      let token=null;
      if(hit==='WIRED')token={zh:'《连线》',key:'Wired'};
      else if(hit==='Wired'){if(wiredAsMagazine(text,start,hit.length))token={zh:'《连线》',key:'Wired'};}
      else{
        const norm=hit.replace(/\s+/g,' ');
        const g=GLOSSARY.find(g=>!g.wired&&g.en.toLowerCase()===norm.toLowerCase());
        token=g?{zh:g.zh,first:g.first,rest:g.rest,key:g.en}:{zh:hit,key:hit};
      }
      if(!token)continue;
      out.push(text.slice(last,start),PLACEHOLDER(tokens.length));
      tokens.push(token);
      last=start+hit.length;
    }
    out.push(text.slice(last));
    return {text:out.join(''),tokens};
  }
  function restorePlaceholders(text,tokens,seen){
    return String(text).replace(PLACEHOLDER_RE,(m,num)=>{
      const token=tokens[Number(num)];
      if(!token)return m;
      if(token.first!==undefined){
        const used=seen.get(token.key)||0;
        seen.set(token.key,used+1);
        return used===0?token.first:token.rest;
      }
      return token.zh;
    });
  }

  // ---- 3. 句子切分与拼块 --------------------------------------------------------------
  const ABBREV=new Set(['mr','mrs','ms','dr','prof','sr','jr','st','vs','etc','no','fig','inc','ltd','co','corp','jan','feb','mar','apr','jun','jul','aug','sep','sept','oct','nov','dec','mt','ft','approx','dept','est','vol','pp']);
  function isAbbrev(word){
    const w=String(word||'').toLowerCase().replace(/^[("'“]+/,'');
    if(!w)return false;
    if(ABBREV.has(w))return true;
    if(/^[a-z]$/.test(w))return true;                 // 单字母缩写 J. K. / A. Smith
    if(/^(?:[a-z]\.)+[a-z]$/.test(w))return true;     // U.S / e.g / i.e / a.m / p.m
    if(/^[a-z]\.{2,}[a-z]$/.test(w))return true;
    return false;
  }
  function isTerminal(s){return /[.!?]["'”’)\]]*$/.test(String(s||'').trim());}
  // 句子级切分：. ! ? 为句末；分号/冒号留给超长句再切；引号跟随句末标点；
  // Mr./Dr./U.S./e.g./小数/省略号/单字母缩写不误切；句号后接小写视为缩写/网址不切。
  function splitSentences(text){
    const out=[];
    let start=0,i=0;
    const n=text.length;
    while(i<n){
      const ch=text[i];
      if(ch!=='.'&&ch!=='!'&&ch!=='?'){i++;continue;}
      if(ch==='.'){
        if(text[i+1]==='.'||text[i-1]==='.'){i++;continue;}
        const before=text.slice(0,i),wm=before.match(/(\S+)$/);
        if(isAbbrev(wm?wm[1]:'')){i++;continue;}
        if(/\d/.test(text[i-1]||'')&&/\d/.test(text[i+1]||'')){i++;continue;}
      }
      let end=i+1;
      while(end<n&&/["'”’)\]]/.test(text[end]))end++;
      const rest=text.slice(end),m=rest.match(/^\s+/),next=rest.slice(m?m[0].length:0);
      if(next!==''&&!m){i++;continue;}                 // URL/版本号里的点
      if(/^[a-z]/.test(next)){i++;continue;}           // 小写续写：缩写或网址
      if(/^[,;]/.test(next)){i++;continue;}
      out.push(text.slice(start,end).trim());
      start=end;i=end;
    }
    const tail=text.slice(start).trim();
    if(tail)out.push(tail);
    return out.filter(Boolean);
  }
  // 超长单句：优先在逗号/分号/冒号/破折号后切，其次在连接词前切，最后退到词边界。
  function splitLongSentence(s){
    if(s.length<=CHUNK_MAX)return [s];
    const pieces=[];
    let remaining=s;
    while(remaining.length>CHUNK_MAX){
      const limit=CHUNK_MAX,min=Math.floor(limit*0.45),slice=remaining.slice(0,limit+1);
      let cut=-1,m;
      const punct=/(?:[,;:]|—|–)/g;
      while((m=punct.exec(slice))){
        const pos=m.index+m[0].length;
        if(pos>=min&&pos<=limit)cut=pos;
      }
      if(cut<0){
        const conj=/\s(?:and|but|which|that|because|although|though|while|where|when|so|yet|or|if|after|before|since|until|unless|as)\s/g;
        while((m=conj.exec(slice))){
          if(m.index>=min&&m.index<=limit)cut=m.index;
        }
      }
      if(cut<0){
        const sp=remaining.lastIndexOf(' ',limit);
        cut=sp>0?sp+1:limit;
      }
      if(/[\uD800-\uDBFF]/.test(remaining[cut-1]))cut--;
      const piece=remaining.slice(0,cut).trim();
      if(piece)pieces.push(piece);
      remaining=remaining.slice(cut).trim();
    }
    if(remaining)pieces.push(remaining);
    return pieces;
  }
  function chunkParagraph(paragraph){
    const sentences=splitSentences(paragraph),pieces=[];
    for(const s of sentences){
      if(s.length>CHUNK_MAX){
        const parts=splitLongSentence(s);
        parts.forEach((part,k)=>pieces.push({text:part,terminal:k===parts.length-1&&isTerminal(s)}));
      }else pieces.push({text:s,terminal:isTerminal(s)});
    }
    const chunks=[];
    let cur=null;
    for(const piece of pieces){
      const t=piece.text.trim();
      if(!t)continue;
      if(!cur){cur={text:t,terminal:piece.terminal};continue;}
      if(cur.text.length+1+t.length<=CHUNK_MAX){cur.text+=' '+t;cur.terminal=piece.terminal;}
      else{chunks.push(cur);cur={text:t,terminal:piece.terminal};}
    }
    if(cur)chunks.push(cur);
    return chunks;
  }

  // ---- 4. 术语表后处理与中文标点 ------------------------------------------------------
  function wrapBareTitle(text,bare){
    let out='',i=0;
    while(true){
      const at=text.indexOf(bare,i);
      if(at<0){out+=text.slice(i);break;}
      out+=text.slice(i,at);
      if(out.slice(-1)==='《')out+=bare;
      else out+='《'+bare+'》';
      i=at+bare.length;
    }
    return out;
  }
  function sourceHasTitle(source,g){
    const re=new RegExp('\\b'+wordsRe(g.en)+'\\b',g.ci?'i':'');
    return re.test(String(source||''));
  }
  function postProcess(text,source){
    let out=String(text==null?'':text);
    const src=String(source||'');
    out=out.replace(/《+/g,'《').replace(/》+/g,'》');
    for(const g of GLOSSARY){
      const words=wordsRe(g.en);
      if(g.wired){
        // 结果里带书名号的英文刊名；裸 Wired/WIRED 仅在原文出现大写 Wired 时才按刊名收拢。
        out=out.replace(/《\s*(?:Wired|WIRED)\s*》/g,g.zh);
        if(/\b(?:Wired|WIRED)\b/.test(src)){
          out=out.replace(/(^|[^A-Za-z])Wired(?![A-Za-z])/g,(m,pre)=>pre+g.zh);
          out=out.replace(/(^|[^A-Za-z])WIRED(?![A-Za-z])/g,(m,pre)=>pre+g.zh);
          out=wrapBareTitle(out,'连线');
        }
        continue;
      }
      if(isTitleEntry(g)){
        const flags=g.ci?'gi':'g',enRe=new RegExp('\\b'+words+'\\b',flags);
        out=out.replace(new RegExp('《\\s*'+words+'\\s*》',flags),g.zh);
        out=out.replace(enRe,g.zh);
        if(g.en==='The Economist'){
          out=out.replace(/《\s*经济学家\s*》/g,g.zh);
          if(sourceHasTitle(src,g)&&!out.includes(g.zh))out=out.replace(/经济学家/g,g.zh);
        }
        if(sourceHasTitle(src,g))out=wrapBareTitle(out,g.zh.replace(/^《|》$/g,''));
        continue;
      }
      // 非刊名：仅做大小写敏感的整词替换；NASA/BBC/JSTOR/Calibre 的固定译法本身已含原词，
      // 不再回替换，避免把“美国国家航空航天局（NASA）”里的 NASA 二次展开。
      if(g.en===g.zh||(g.first!==undefined&&g.zh.includes(g.en)))continue;
      out=out.replace(new RegExp('\\b'+words+'\\b','g'),g.zh);
    }
    out=out.replace(/《+/g,'《').replace(/》+/g,'》').replace(/《\s*》/g,'');
    return out;
  }
  function fixPunctuation(text){
    let out=String(text==null?'':text);
    // 中文后的英文句末标点改为中文标点
    out=out.replace(/([\u3400-\u9fff])\s*\.(?=\s|$)/g,'$1。');
    out=out.replace(/([\u3400-\u9fff])\s*\?(?=\s|$)/g,'$1？');
    out=out.replace(/([\u3400-\u9fff])\s*!(?=\s|$)/g,'$1！');
    // 中文句末后再堆叠的英文/重复标点
    out=out.replace(/([。！？])\s*[.。!！?？]+/g,'$1');
    out=out.replace(/([。！？])\s*[,，、]/g,'$1');
    // 中文语境里以全大写缩写结尾（如 “…… JSTOR.”）时句点改为中文句号
    if(CJK.test(out))out=out.replace(/([A-Z]{2,})\.\s*$/,'$1。');
    return out;
  }
  function joinParts(parts){
    let out='';
    for(const part of parts){
      let t=String(part.text==null?'':part.text).trim();
      if(!t)continue;
      if(part.terminal&&!/[。！？!?…；;：:，,、.”"'』」）)\]】》.]$/.test(t)&&/[A-Za-z0-9\u3400-\u9fff]$/.test(t))t+='。';
      out+=t;
    }
    return out;
  }

  // ---- 主入口 -------------------------------------------------------------------------
  // Split only at sentence/word boundaries where possible. Never truncate a long paragraph.
  async function translate(text,download=false,valid=()=>true){
    const paragraphs=preprocess(text);
    if(!paragraphs.length){
      if(typeof window!=='undefined')window.dispatchEvent(new Event('translationmodelready'));
      return '';
    }
    let first=true;
    const seen=new Map(),outParas=[];
    for(const para of paragraphs){
      if(!valid())throw new Error('cancelled');
      const guarded=protect(para);
      const chunks=chunkParagraph(guarded.text);
      if(!chunks.length)continue;
      const parts=[];
      for(const chunk of chunks){
        if(!valid())throw new Error('cancelled');
        const raw=await send(chunk.text,first?download:false);
        first=false;
        let out=restorePlaceholders(raw,guarded.tokens,seen);
        out=postProcess(out,para);
        out=fixPunctuation(out);
        parts.push({text:out,terminal:chunk.terminal});
      }
      const joined=joinParts(parts);
      if(joined)outParas.push(joined);
    }
    if(typeof window!=='undefined')window.dispatchEvent(new Event('translationmodelready'));
    return outParas.join('\n\n');
  }
  return {translate,available:()=>!!port};
})();
