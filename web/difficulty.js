'use strict';
// 笺读 · 文本难度特征（0.5.0 阶段 A 校准用，不接入卡片 UI）
// 纯特征计算：所有函数只依赖入参与已装载的词表层，不读写 DOM / localStorage。
// 词表层由 web/tiers/*.js 提供（ECDICT 考试大纲标签 + NAWL 学术词标记）。
const Difficulty=(()=>{
  const LETTERS='abcdefghijklmnopqrstuvwxyz';
  const WORD_RE=/[a-zA-Z]+(?:['’][a-zA-Z]+)*/g;
  const lex={words:Object.create(null),forms:Object.create(null)};
  let ready=false,loading=null;

  // ---- 词表装载 ---------------------------------------------------------------------
  function install(tiers){
    if(!tiers)return false;
    for(const letter of LETTERS){
      const shard=tiers[letter];
      if(!shard)continue;
      Object.assign(lex.words,shard.words||{});
      Object.assign(lex.forms,shard.forms||{});
    }
    ready=Object.keys(lex.words).length>0;
    return ready;
  }
  // 浏览器内按需加载 26 个字母分片；测试/校准脚本可自己读分片后调用 install()。
  function load(){
    if(ready)return Promise.resolve(true);
    if(loading)return loading;
    if(typeof document==='undefined')return Promise.reject(new Error('Difficulty: no document to load shards'));
    window.TIERS=window.TIERS||{};
    loading=new Promise((resolve,reject)=>{
      let left=LETTERS.length;
      for(const letter of LETTERS){
        const script=document.createElement('script');
        script.src=`tiers/${letter}.js`;
        script.onload=()=>{if(--left===0){install(window.TIERS);resolve(true)}};
        script.onerror=()=>{loading=null;reject(new Error('难度词表加载失败，请稍后重试。'))};
        document.head.append(script);
      }
    });
    return loading;
  }

  // ---- 词形映射（与 web/dictionary.js 的 special / variants 规则保持一致）----------
  const SPECIAL={banks:'bank',was:'be',were:'be',am:'be',are:'be',is:'be',has:'have',had:'have',did:'do',does:'do',went:'go',gone:'go',could:'can',would:'will',children:'child',men:'man',women:'woman',better:'good',took:'take',taken:'take',made:'make',said:'say',gave:'give',given:'give',thought:'think',saw:'see',seen:'see',needs:'need',lined:'line',winding:'wind',straightened:'straighten'};
  function variants(word){
    let forms=[Object.prototype.hasOwnProperty.call(SPECIAL,word)?SPECIAL[word]:undefined];
    if(/ies$/.test(word))forms.push(word.slice(0,-3)+'y');
    if(/(ches|shes|ses|xes|zes|oes)$/.test(word))forms.push(word.slice(0,-2));
    if(/s$/.test(word)&&!/ss$/.test(word))forms.push(word.slice(0,-1));
    if(/(ed|ing)$/.test(word)){
      const stem=word.replace(/(ed|ing)$/,'');forms.push(stem+'e',stem,stem.replace(/(.)\1$/,'$1'),stem.replace(/i$/,'y'));
    }
    if(/(er|est)$/.test(word)){
      const stem=word.replace(/(er|est)$/,'');forms.push(stem,stem+'e',stem.replace(/(.)\1$/,'$1'),stem.replace(/i$/,'y'));
    }
    if(/ly$/.test(word)&&word.length>4){const stem=word.slice(0,-2);forms.push(stem,stem+'e',stem.replace(/i$/,'y'))}
    return [...new Set(forms)].filter(f=>f&&f!==word&&f.length>1);
  }
  const resolveCache=Object.create(null);
  function resolve(raw){
    const key=String(raw).toLowerCase().replace(/’/g,"'").replace(/'s$/,'');
    if(resolveCache[key])return resolveCache[key];
    let lemma='';
    if(lex.words[key])lemma=key;
    else if(lex.forms[key]&&lex.words[lex.forms[key]])lemma=lex.forms[key];
    else{
      for(const c of variants(key)){
        if(lex.words[c]){lemma=c;break}
        if(lex.forms[c]&&lex.words[lex.forms[c]]){lemma=lex.forms[c];break}
      }
    }
    const entry=lemma?lex.words[lemma]:null;
    const info=entry?{lemma,tier:entry[0],rank:entry[1],academic:!!entry[2]}:{lemma:key,tier:4,rank:0,academic:false};
    resolveCache[key]=info;
    return info;
  }

  // ---- 音节估计（启发式，元音组计数）------------------------------------------------
  function syllables(word){
    let w=String(word).toLowerCase().replace(/[^a-z]/g,'');
    if(!w)return 0;
    if(w.length<=3)return 1;
    w=w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/,'').replace(/^y/,'');
    const groups=w.match(/[aeiouy]{1,2}/g);
    return Math.max(1,groups?groups.length:1);
  }

  // ---- 分句（处理缩写、首字母、小数）------------------------------------------------
  const ABBREV_NEVER_END=new Set(['mr','mrs','ms','dr','prof','sr','jr','st','mt','ft','no','nos','fig','figs','vol','pp','p','ed','eds','jan','feb','mar','apr','jun','jul','aug','sep','sept','oct','nov','dec','gen','sen','rep','gov','pres','lieut','col','capt','sgt','rev','hon','approx','est','dept','univ']);
  const ABBREV_CAN_END=new Set(['etc','inc','ltd','co','corp','vs','al','e.g','i.e','u.s','u.k','a.m','p.m','b.a','m.a','m.sc','b.sc','ph.d','u.n']);
  function isBoundary(text,i){
    const ch=text[i];
    if(ch!=='!'&&ch!=='?'&&ch!=='.')return false;
    if(ch==='.'){
      const prev=text[i-1]||'',next=text[i+1]||'';
      if(/\d/.test(prev)&&/\d/.test(next))return false;      // 小数 3.14
      if(next==='.')return false;                            // 省略号
    }
    // 后面允许跟引号/括号，再要求空白或结尾
    let j=i+1;
    while(j<text.length&&/[”’"')\]»]/.test(text[j]))j++;
    if(j<text.length&&!/\s/.test(text[j]))return false;
    let k=j;while(k<text.length&&/\s/.test(text[k]))k++;
    const after=text[k]||'';
    if(after&&!/[A-Z0-9"'“(\[]/.test(after))return false;      // 下一句应大写开头
    if(ch==='.'){
      const m=text.slice(0,i).match(/([A-Za-z][A-Za-z.]*)$/);
      if(m){
        const token=m[1],lower=token.toLowerCase().replace(/\.+$/,'');
        if(token.includes('.')){                              // U.S / p.m / e.g
          if(!ABBREV_CAN_END.has(lower))return false;
        }else if(ABBREV_NEVER_END.has(lower))return false;    // Mr / Dr / Jan / No
        else if(token.length===1)return false;                // 首字母 J.
        else if(/^[A-Z]$/.test(token))return false;
      }
    }
    return true;
  }
  function sentences(text){
    const out=[];let start=0;
    for(let i=0;i<text.length;i++){
      if(isBoundary(text,i)){
        // 吞掉连续标点（!?…）
        let end=i+1;while(end<text.length&&/[.!?]/.test(text[end]))end++;
        const slice=text.slice(start,end).trim();
        if(slice)out.push(slice);
        start=end;i=end-1;
      }
    }
    const tail=text.slice(start).trim();
    if(tail)out.push(tail);
    return out;
  }

  // ---- 特征表 -----------------------------------------------------------------------
  const SUBORDINATORS=new Set(['because','although','though','whereas','while','unless','until','since','whether','if','whereby','albeit','whilst','which','who','whom','whose']);
  const BE=new Set(['am','is','are','was','were','be','been','being','get','gets','got','gotten']);
  const IRREG_PART=new Set(['born','built','made','known','seen','given','taken','written','spoken','driven','chosen','shown','held','found','led','paid','said','done','gone','come','become','begun','brought','bought','caught','taught','thought','told','sold','sent','spent','lost','kept','left','meant','met','read','run','sat','stood','won','worn','torn','broken','frozen','hidden','forbidden','forgotten','shaken','drawn','grown','thrown','flown','blown','sworn','eaten','fallen','risen','beaten','bitten','put','cut','set','hit','let','shut','spread','understood','withdrawn','undertaken','undergone','overcome','given','shown']);
  const CONNECTIVE_WORDS=new Set(['however','moreover','therefore','thus','furthermore','nevertheless','nonetheless','consequently','additionally','meanwhile','similarly','likewise','indeed','overall','finally','instead','otherwise','hence','accordingly','besides','notably','specifically','particularly']);
  const CONNECTIVE_PHRASES=['in addition','for example','for instance','in contrast','on the other hand','as a result','in fact','that is','in other words','by contrast','at the same time','more importantly','in particular','as a consequence','in summary'];
  const NOMINAL=/(?:tion|sion|ment|ness|ity|ance|ence|ism|ist|ship|hood|dom|ure)$/;
  const NOMINAL_SHORT=/(?:age|th)$/;
  const PARTICIPLE_ED=/(?:ed|en)$/;
  // 个人校准与星级切点（阶段 A 校准后确定，见 docs/difficulty-calibration.md）
  const CUTS=[15,32,52,60];
  const SOURCE_PRIOR={NASA:45,MIT:45,'MIT News':45,JSTOR:46,'JSTOR Daily':46,'Our World in Data':44,WIRED:48,Aeon:50,Quanta:47,'笺读双语':34,'精选':34};

  const lin=(v,lo,hi)=>Math.max(0,Math.min(1,(v-lo)/(hi-lo)));
  const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));

  function features(text){
    text=String(text||'');
    const paras=text.split(/\n+/).map(s=>s.trim()).filter(Boolean);
    const sents=sentences(text).filter(s=>/[a-zA-Z]/.test(s));
    let n=0,vocabN=0;
    const tierTokens=[0,0,0,0];
    let acadTokens=0,lowFreq=0,syllablesSum=0;
    const types=new Set(),outTypes=new Set(),acadTypes=new Set();
    let long25=0,long40=0,clauseSum=0,passiveSum=0,nominal=0,connCount=0;
    let proper=0;
    for(const s of sents){
      const toks=[];let m;
      WORD_RE.lastIndex=0;
      while((m=WORD_RE.exec(s)))toks.push(m[0]);
      if(!toks.length)continue;
      const len=toks.length;
      n+=len;
      if(len>25)long25++;
      if(len>40)long40++;
      for(let i=0;i<len;i++){
        const raw=toks[i],low=raw.toLowerCase().replace(/’/g,"'");
        const info=resolve(raw);
        const bare=low.replace(/'s$/,'');
        // 专名：大写开头且非句首，或全大写缩写；属通用考纲词的标题式大写不算专名
        const isAcronym=/^[A-Z]{2,}$/.test(raw.replace(/[^A-Za-z]/g,''));
        const isProper=/^[A-Z]/.test(raw)&&raw!=='I'&&raw!=="I'm"&&raw!=="I've"&&raw!=="I'll"&&raw!=="I'd"&&(i>0||isAcronym)&&(isAcronym||info.tier===4);
        if(isProper){proper++;continue}
        vocabN++;
        const tier=info.tier;
        tierTokens[tier-1]++;
        if(info.academic){acadTokens++;acadTypes.add(info.lemma)}
        if(info.rank===0||info.rank>10000)lowFreq++;
        syllablesSum+=syllables(raw);
        types.add(info.lemma);
        if(tier===4)outTypes.add(info.lemma);
        if(SUBORDINATORS.has(bare))clauseSum++;
        if(CONNECTIVE_WORDS.has(bare))connCount++;
        if(NOMINAL.test(bare)||(bare.length>=6&&NOMINAL_SHORT.test(bare)&&bare!=='other'&&bare!=='under'&&bare!=='after'))nominal++;
      }
      // 被动语态：be/get + 过去分词（允许中间隔 1 个副词/not）
      for(let i=0;i<len;i++){
        const w=toks[i].toLowerCase();
        if(!BE.has(w))continue;
        for(let j=i+1;j<Math.min(len,i+3);j++){
          const p=toks[j].toLowerCase();
          if(IRREG_PART.has(p)||(p.length>4&&PARTICIPLE_ED.test(p)&&!/(?:ing)$/.test(p))){passiveSum++;break}
        }
      }
    }
    // 段落词数
    let paraWordsSum=0,paraCount=0;
    for(const p of paras){
      const m=p.match(WORD_RE);const cnt=m?m.length:0;
      if(cnt>0){paraWordsSum+=cnt;paraCount++}
    }
    // 篇章符号特征
    const lowerText=text.toLowerCase();
    for(const phrase of CONNECTIVE_PHRASES){
      let idx=0;
      while((idx=lowerText.indexOf(phrase,idx))!==-1){connCount++;idx+=phrase.length}
    }
    const comma=(text.match(/,/g)||[]).length;
    const parenDash=(text.match(/[()]/g)||[]).length/2+(text.match(/[—–]|(?:\s--\s)/g)||[]).length;
    const numbers=(text.match(/\d+(?:[.,]\d+)*/g)||[]).length;
    const S=Math.max(1,sents.length),P=Math.max(1,paraCount||paras.length||1),N=Math.max(1,n),VN=Math.max(1,vocabN);
    const outTokenRate=(tierTokens[3])/VN;
    const outTypeRate=types.size?outTypes.size/types.size:0;
    const tierMean=(tierTokens[0]+2*tierTokens[1]+3*tierTokens[2]+4*tierTokens[3])/VN;
    const f={
      n, sentences:sents.length, paragraphs:paras.length,
      tierShare:tierTokens.map(x=>+(x/VN).toFixed(4)),
      outTokenRate:+outTokenRate.toFixed(4),
      outTypeRate:+outTypeRate.toFixed(4),
      tierMean:+tierMean.toFixed(3),
      academicRate:+(acadTokens/VN).toFixed(4),
      academicTypeRate:+(types.size?acadTypes.size/types.size:0).toFixed(4),
      lowFreqRate:+(lowFreq/VN).toFixed(4),
      avgSyllables:+(syllablesSum/VN).toFixed(3),
      avgSentenceLength:+(n/S).toFixed(2),
      long25Rate:+(long25/S).toFixed(4),
      long40Rate:+(long40/S).toFixed(4),
      clausePerSentence:+(clauseSum/S).toFixed(3),
      passivePerSentence:+(passiveSum/S).toFixed(3),
      nominalPer100:+(nominal/N*100).toFixed(2),
      commaPerSentence:+(comma/S).toFixed(2),
      insertionPer100:+(parenDash/N*100).toFixed(2),
      properPer100:+(proper/N*100).toFixed(2),
      numberPer100:+(numbers/N*100).toFixed(2),
      avgParagraphWords:+(paraWordsSum/P).toFixed(1),
      connectivePer100:+(connCount/N*100).toFixed(2)
    };
    return {features:f,dims:dimsOf(f)};
  }

  // ---- 维度归一化（0..1） ----
  function dimsOf(f){
    const V=0.22*lin(f.outTokenRate,0.01,0.20)
      +0.12*lin(f.outTypeRate,0.02,0.28)
      +0.15*lin(f.tierMean,1.05,1.65)
      +0.15*lin(f.academicRate,0,0.05)
      +0.20*lin(f.lowFreqRate,0,0.13)
      +0.16*lin(f.avgSyllables,1.35,1.85);
    const insertion=0.5*lin(f.commaPerSentence,0.2,2.0)+0.5*lin(f.insertionPer100,0,1.5);
    const Syn=0.18*lin(f.avgSentenceLength,8,30)
      +0.12*lin(f.long25Rate,0,0.5)
      +0.08*lin(f.long40Rate,0,0.2)
      +0.16*lin(f.clausePerSentence,0.02,0.5)
      +0.12*lin(f.passivePerSentence,0,0.5)
      +0.14*lin(f.nominalPer100,1.5,8.0)
      +0.20*insertion;
    const D=clamp(0.45*lin(f.properPer100,0,12)
      +0.20*lin(f.numberPer100,0,5)
      +0.25*lin(f.avgParagraphWords,20,120)
      +0.10*(1-lin(f.connectivePer100,0,1.5)));
    return {vocabulary:V,syntax:Syn,discourse:D,insertion};
  }

  function finalize(f,dims,options={}){
    const n=f.n;
    const base0=(0.5*dims.vocabulary+0.3*dims.syntax+0.1*dims.discourse)/0.9*100; // 0..100
    // 短文（<100 词）向中位 50 收缩
    const short=n>0&&n<100;
    const shrunk=short?50+(base0-50)*(n/100):base0;
    // 仅摘要：向来源先验收缩并标记预估
    let base=shrunk,estimated=false;
    if(options.summary){
      const prior=Number.isFinite(options.prior)?clamp(options.prior,0,100):45;
      const factor=clamp(n/120,0.15,0.6);
      base=prior+(shrunk-prior)*factor;
      estimated=true;
    }
    // 个人校准：预留 offset 接口，默认 0、权重 10%
    const weight=Number.isFinite(options.weight)?clamp(options.weight,0,0.5):0.1;
    const offset=Number.isFinite(options.offset)?clamp(options.offset,-50,50):0;
    const score=clamp((1-weight)*base+weight*clamp(base+offset,0,100),0,100);
    let level=1+[CUTS[0],CUTS[1],CUTS[2],CUTS[3]].filter(limit=>score>=limit).length;
    const r1=v=>Math.round(v*10)/10;
    return {
      n, sentences:f.sentences, paragraphs:f.paragraphs,
      score:r1(score), base:r1(base), level, estimated, shortText:short,
      dims:{vocabulary:r1(dims.vocabulary*100),syntax:r1(dims.syntax*100),discourse:r1(dims.discourse*100)},
      personal:{offset,weight},
      features:f
    };
  }

  function analyze(text,options={}){
    const {features:f,dims}=features(text);
    return finalize(f,dims,options);
  }
  // 用已抽好的特征重算维度与分数（供 fixture 回归使用，不重读原文）
  function scoreFeatures(f,options={}){
    return finalize(f,dimsOf(f),options);
  }

  return {analyze,features:features,scoreFeatures,install,load,isReady:()=>ready,sentences,resolve,variants,syllables,cuts:CUTS,sourcePrior:source=>SOURCE_PRIOR[source]??45,cut:score=>1+[CUTS[0],CUTS[1],CUTS[2],CUTS[3]].filter(l=>score>=l).length};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Difficulty;
