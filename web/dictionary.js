'use strict';
window.LEX=Object.create(null);
window.Dictionary=(()=>{
  const pending=new Map();
  const own=(obj,key)=>obj&&Object.prototype.hasOwnProperty.call(obj,key)?obj[key]:undefined;
  async function entry(key){
    const letter=key[0];
    if(!/^[a-z]$/.test(letter||''))return;
    if(!LEX[letter]){
      if(!pending.has(letter))pending.set(letter,new Promise((resolve,reject)=>{
        const script=document.createElement('script');script.src=`lex/${letter}.js`;
        script.onload=resolve;script.onerror=()=>{pending.delete(letter);reject(new Error('词库加载失败，请稍后重试。'))};
        document.head.append(script);
      }));
      await pending.get(letter);
    }
    return own(LEX[letter],key);
  }
  const special={banks:'bank',was:'be',were:'be',am:'be',are:'be',is:'be',has:'have',had:'have',did:'do',does:'do',went:'go',gone:'go',could:'can',would:'will',children:'child',men:'man',women:'woman',better:'good',took:'take',taken:'take',made:'make',said:'say',gave:'give',given:'give',thought:'think',saw:'see',seen:'see',needs:'need',lined:'line',winding:'wind',straightened:'straighten'};
  function variants(word){
    let forms=[own(special,word)];
    if(/ies$/.test(word))forms.push(word.slice(0,-3)+'y');
    if(/(ches|shes|ses|xes|zes|oes)$/.test(word))forms.push(word.slice(0,-2));
    if(/s$/.test(word)&&!/ss$/.test(word))forms.push(word.slice(0,-1));
    if(/(ed|ing)$/.test(word)){
      const stem=word.replace(/(ed|ing)$/,'');forms.push(stem+'e',stem,stem.replace(/(.)\1$/,'$1'),stem.replace(/i$/,'y'));
    }
    return [...new Set(forms)].filter(f=>f&&f!==word&&f.length>1);
  }
  const rules=[
    [/^banks?$/, /\b(river|stream|water|flood|lake|creek|canal|shore)\w*\b/,'n. 河岸，堤岸'],
    [/^banks?$/, /\b(money|loan|dollar|credit|deposit|central|finance|interest|financial|account)\w*\b/,'n. 银行'],
    [/^interest$/, /\b(rate|loan|bank|mortgage|borrow|debt)\w*\b/,'n. 利息'],
    [/^issues?$/, /\b(address|solve|social|environmental|discuss|key|pressing|major)\w*\b/,'n. 问题，议题'],
    [/^current$/, /\b(ocean|river|wind|sea|water)\b/,'n. 水流，气流'],
    [/^address(?:es|ed|ing)?$/, /\b(problem|issue|concern|challenge|imbalance|need)\w*\b/,'v. 处理，应对'],
    [/^plants?$/, /\b(factory|nuclear|power|industrial|manufacturing)\b/,'n. 工厂，厂房'],
    [/^plants?$/, /\b(leaves|soil|root|water|seed|garden|flower)\w*\b/,'n. 植物'],
    [/^space$/, /\b(astronaut|nasa|satellite|mission|orbit|telescope)\w*\b/,'n. 太空'],
    [/^launch(?:ed|es|ing)?$/, /\b(rocket|mission|satellite|spacecraft|orbit)\w*\b/,'n./v. 发射'],
    [/^lights?$/, /\b(sun|visible|star|emit|bright|wave)\w*\b/,'n. 光，光线'],
    [/^mean$/, /\b(statistic|average|median|sample)\w*\b/,'n./adj. 平均值，平均的'],
    [/^charge[ds]?$/, /\b(electron|ion|electric|battery)\w*\b/,'n./v. 电荷，充电'],
    [/^run(?:s|ning)?$/, /\b(river|water|stream)\w*\b/,'v. 流过，流动'],
    [/^subject$/, /\b(subject to)\b/,'adj. 受……影响，取决于'],
    [/^account$/, /\btake\b.*\binto account\b/,'n. 考虑（take … into account）'],
    [/^point$/, /\bpoint of view\b/,'n. 观点（point of view）'],
    [/^bear$/, /\bbear in mind\b/,'v. 牢记（bear in mind）'],
    [/^as$/, /\bas a result\b/,'prep. 作为（as a result 意为“结果”）']
  ];
  function infer(key,sentence,before,gloss){
    const text=sentence.toLowerCase();
    for(const [target,signal,result] of rules)if(target.test(key)&&signal.test(text))return [result,'根据原句中的搭配推测，请结合上下文核对。','搭配推测'];
    if(!gloss)return ['本地词库暂未收录','可查看原句，或在下方记下自己的理解。','待补充'];
    const rows=gloss.split('\n');
    const prior=before.toLowerCase().match(/[a-z]+(?=\W*$)/)?.[0]||'';
    const pos=/^(can|will|may|must|could|would|should|might|shall|to|did|does|do)$/.test(prior)?/^(?:v|vt|vi)\./i:/^(the|a|an|my|their|your|his|her|its|this|these|our|each)$/.test(prior)?/^n\./i:/ly$/.test(key)?/^adv\./i:/^(very|extremely|quite|more|most|seemed|rather)$/.test(prior)?/^(?:adj|a)\./i:null;
    const guess=pos&&rows.find(s=>pos.test(s));
    const line=(guess||rows[0]).split(/[,，;；]/).slice(0,2).join('，');
    return guess?[line,`根据${prior?'前词 “'+prior+'” 和':''}词性筛选，需结合原句判断。`,'词性推测']:[line,'本句线索有限，先列出常用义供参考。','词典参考'];
  }
  const posNames={n:'名词',v:'动词',j:'形容词',r:'副词',i:'介词',p:'代词',u:'感叹词',c:'连词',m:'数词',d:'限定词',a:'冠词',t:'不定式'};
  async function lookup(raw,sentence,before,notes){
    const key=raw.toLowerCase().replaceAll('’',"'").replace(/'s$/,'');
    const note=own(notes,key);let lemma=key,data=await entry(key);
    if(typeof data==='string'){lemma=data;data=await entry(lemma)}
    if(!data||own(special,key)||/的复数|过去分词|现在分词|第三人称单数|的过去式/.test(data[1])){
      for(const candidate of variants(key)){
        const hit=await entry(candidate);if(Array.isArray(hit)){lemma=candidate;data=hit;break}
      }
    }
    const [sound='',gloss='',pos='']=Array.isArray(data)?data:[];
    const [meaning,why,source]=note?[...note.split('｜'),'精选注释']:infer(key,sentence,before,gloss);
    // Many ECDICT entries have only inline POS abbreviations, without frequency tags.
    const glossTags={n:'名词',v:'动词',vt:'及物动词',vi:'不及物动词',a:'形容词',adj:'形容词',adv:'副词',prep:'介词',pron:'代词',conj:'连词',num:'数词',art:'冠词',int:'感叹词',interj:'感叹词',aux:'助动词',det:'限定词'};
    const fromText=text=>Array.from(text.matchAll(/(?:^|\n|\/)([a-z]+)\./gi),m=>glossTags[m[1].toLowerCase()]).filter(Boolean);
    const known=pos.split('/').map(tag=>posNames[tag.split(':')[0]]).filter(Boolean);
    const contextual=source==='词典参考'?[]:fromText(meaning);
    const labels=[...new Set(contextual.length?contextual:[...fromText(gloss),...known])];
    return {key,lemma,sound,gloss,parts:labels.slice(0,4).join(' / '),meaning,why,source,sentence};
  }
  return {lookup};
})();
