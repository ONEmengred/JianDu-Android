'use strict';
// 笺读 0.5.0 阶段 B · web/intake.js 数据层测试。
// 用 Playwright 启动本机 Chrome，在真实 https origin 上通过 route mock 提供 web/ 静态文件，
// 注入 difficulty.js（26 个真实词表分片）、translation.js、intake.js 后逐项校验：
// previews 构建、预选推荐、markRecommended/applyRecommendations、翻译队列与 drainBook、
// IndexedDB（jiandu-intake v1）读写、重载持久化与 versionchange/错误路径。
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {launch}=require('./imports.cjs');

const origin='https://appassets.androidplatform.net';
const web=path.resolve(__dirname,'..','web');
const PAGE_PATH='/__intake_test__.html';
const PAGE_HTML='<!doctype html><html><head><meta charset="utf-8"><title>intake test</title></head><body></body></html>';

// 语料：真实 Difficulty.analyze 在 Node 侧预测星級 1 / 3 / 4 / 5（空文本为 1）。
const EASY=('The cat sat on the mat. The dog ran in the park. It was a good day. We went home and ate some bread and milk. The sun was warm and the sky was blue. ').repeat(12);
const MEDIUM='The committee met on Tuesday to discuss the new housing policy. Officials said the plan would help families across the country. Critics argued that the changes could raise prices and reduce supply. The debate is expected to continue for several weeks.';
const HARD='Notwithstanding the epistemological presuppositions inherent in contemporary historiographical methodologies, the aforementioned promulgations constitute an unequivocally tendentious reconceptualization of heterogeneous socioeconomic phenomena. Consequently, interdisciplinary scholarship necessitates rigorous scrutiny of institutionalized taxonomic frameworks, particularly regarding their constitutive ambiguities and their susceptibility to ideological appropriation within postcolonial discourse.';
const HARDER=HARD+' Furthermore, interdisciplinary scholarship necessitates rigorous scrutiny of institutionalized taxonomic frameworks, particularly regarding their constitutive ambiguities, their susceptibility to ideological appropriation within postcolonial discourse, and their inextricable entanglement with hegemonic geopolitical configurations.';
const EN_WORD_RE=/[A-Za-z]+(?:['’][A-Za-z]+)*/g;
const countWords=t=>((t||'').match(EN_WORD_RE)||[]).length;

let total=0,passed=0;
async function test(name,fn){
  total++;
  await fn();
  passed++;
  console.log('PASS '+name);
}

async function addScripts(page){
  await page.addScriptTag({url:origin+'/web/difficulty.js'});
  const ready=await page.evaluate(()=>Difficulty.load().then(()=>Difficulty.isReady()));
  assert.equal(ready,true,'difficulty tiers should load from /tiers/*.js');
  await page.addScriptTag({url:origin+'/web/translation.js'});
  await page.addScriptTag({url:origin+'/web/intake.js'});
  await page.evaluate(()=>{
    window.__t={
      // 可控预览对象工厂（仅测试用）：index/level/words/section/翻译状态均可指定。
      mk(index,o={}){
        const level=o.level===undefined?3:o.level;
        const words=o.words===undefined?1200:o.words;
        const section=o.section===undefined?'商业':o.section;
        const subtitleEn=o.subtitleEn===undefined?'':o.subtitleEn;
        const introEn=o.introEn===undefined?'':o.introEn;
        const p={
          index,spine:index,href:'',title:o.title===undefined?'篇目'+index:o.title,section,
          subtitleEn,introEn,
          subtitleZh:o.subtitleZh===undefined?'':o.subtitleZh,
          introZh:o.introZh===undefined?'':o.introZh,
          words,chars:words*6,images:0,
          minutes:o.minutes===undefined?Math.max(1,Math.ceil(words/200)):o.minutes,
          difficulty:{score:o.score===undefined?level*20:o.score,level,estimated:false},
          translation:{subtitle:subtitleEn?'pending':'none',intro:introEn?'pending':'none'},
          selected:!!o.selected
        };
        if(o.translation)Object.assign(p.translation,o.translation);
        if(o.withRecommended)p.recommended={rank:9,reasons:['旧推荐']};
        return p;
      },
      book(id,previews,extra={}){
        return Object.assign({id,title:'测试书 '+id,format:'epub',previews,selected:[],recommended:[]},extra);
      },
      // 覆写 window.Translation（intake 优先解析 window.Translation）；记录每次调用参数。
      mock(impl){
        const calls=[];
        window.Translation={
          calls,
          available:()=>true,
          translate:async (text,download,valid)=>{
            calls.push({text,download,validType:typeof valid});
            return impl(text,download,valid,calls.length-1);
          }
        };
        return calls;
      }
    };
  });
}

async function freshPage(context){
  const page=await context.newPage();
  page.setDefaultTimeout(15000);
  return page;
}

async function run(){
  const browser=await launch();
  const errors=[],external=[];
  try{
    const context=await browser.newContext({viewport:{width:390,height:844},locale:'zh-CN'});
    await context.route('**/*',async route=>{
      const u=new URL(route.request().url());
      if(u.origin!==origin){
        external.push(u.href);
        return route.abort();
      }
      if(u.pathname===PAGE_PATH)return route.fulfill({contentType:'text/html; charset=utf-8',body:PAGE_HTML});
      let rel=null;
      if(u.pathname.startsWith('/web/'))rel=u.pathname.slice('/web/'.length);
      else if(u.pathname.startsWith('/tiers/'))rel='tiers/'+u.pathname.slice('/tiers/'.length);
      if(rel){
        const asset=path.resolve(web,rel);
        if(asset.startsWith(web+path.sep)&&fs.existsSync(asset)&&fs.statSync(asset).isFile()){
          const type=/\.js$/.test(asset)?'text/javascript; charset=utf-8':undefined;
          return route.fulfill(type?{path:asset,contentType:type}:{path:asset});
        }
      }
      return route.fulfill({status:404,body:''});
    });

    const page=await freshPage(context);
    page.on('pageerror',e=>{errors.push(e.message);console.error('pageerror:',e.message);});
    await page.goto(origin+PAGE_PATH);
    await addScripts(page);

    // 1. 导出与常量 -------------------------------------------------------------------
    await test('exports and constants',async()=>{
      const r=await page.evaluate(()=>({
        keys:Object.keys(Intake).sort(),
        fns:['buildPreviews','recommend','markRecommended','applyRecommendations','queueItems','drainBook','isTranslating','cancelTranslation','saveSource','getSource','deleteSource','listSources','getBook','putBook','deleteBook','listBooks'].filter(k=>typeof Intake[k]==='function'),
        dbName:Intake.DB_NAME,event:Intake.MODEL_EVENT
      }));
      assert.equal(r.dbName,'jiandu-intake');
      assert.equal(r.event,'translationmodelready');
      assert.equal(r.fns.length,16);
      assert.deepEqual(r.keys,['DB_NAME','MODEL_EVENT','applyRecommendations','buildPreviews','cancelTranslation','deleteBook','deleteSource','drainBook','getBook','getSource','isTranslating','listBooks','listSources','markRecommended','putBook','queueItems','recommend','saveSource'].sort());
    });

    // 2. 词表未加载时 buildPreviews 抛中文错误 ------------------------------------------
    await test('buildPreviews throws when Difficulty is not loaded',async()=>{
      const page2=await freshPage(context);
      try{
        page2.on('pageerror',e=>errors.push('page2: '+e.message));
        await page2.goto(origin+PAGE_PATH);
        await page2.addScriptTag({url:origin+'/web/translation.js'});
        await page2.addScriptTag({url:origin+'/web/intake.js'});
        const r=await page2.evaluate(()=>{
          try{Intake.buildPreviews([]);return {threw:false};}
          catch(e){return {threw:true,message:e.message,isError:e instanceof Error};}
        });
        assert.equal(r.threw,true);
        assert.equal(r.isError,true);
        assert.equal(r.message,'难度词表尚未加载');
      }finally{
        await page2.close();
      }
    });

    // 3. buildPreviews -----------------------------------------------------------------
    await test('buildPreviews constructs previews with real Difficulty, minutes and translation states',async()=>{
      const r=await page.evaluate(({EASY,MEDIUM,HARD,HARDER})=>{
        const articles=[
          {spine:0,href:'OEBPS/a.xhtml',title:'Easy Story',section:'商业',standfirst:'A short standfirst',intro:'An intro text here.',text:EASY,images:2},
          {spine:1,title:'Medium',section:'科技',text:MEDIUM},
          {spine:2,title:'Hard',section:'商业',text:HARD,words:1200,chars:7000,images:1,standfirst:'Deck',intro:''},
          {spine:3,title:'Harder',section:'文化',text:HARDER,words:2500,chars:15000,standfirst:'',intro:'Lead paragraph.'},
          {spine:4,title:'Empty',section:'',standfirst:'Only deck',intro:'Only intro',words:0,chars:0,text:''},
          {spine:5,title:'EmptyWithCounts',section:'国际',standfirst:'Deck',intro:'',text:'',words:500,chars:2600,images:3}
        ];
        const before=JSON.stringify(articles);
        const previews=Intake.buildPreviews(articles);
        const diffs=[EASY,MEDIUM,HARD,HARDER,''].map(t=>{const x=Difficulty.analyze(t);return {score:x.score,level:x.level,estimated:x.estimated};});
        return {previews,diffs,unchanged:JSON.stringify(articles)===before};
      },{EASY,MEDIUM,HARD,HARDER});
      const {previews,diffs}=r;

      // 语料确实覆盖 1★ / 3★ / 4★ / 5★ 与空文本。
      assert.deepEqual(diffs.map(d=>d.level),[1,3,4,5,1]);
      assert.equal(diffs.every(d=>d.estimated===false),true);

      // 全文对象锁定（含字段集合与值）。
      assert.deepEqual(Object.keys(previews[0]).sort(),['chars','difficulty','href','images','index','introEn','introZh','minutes','section','selected','spine','subtitleEn','subtitleZh','title','translation','words']);
      assert.deepEqual(Object.keys(previews[0].difficulty).sort(),['estimated','level','score']);
      assert.deepEqual(Object.keys(previews[0].translation).sort(),['intro','subtitle']);
      assert.deepEqual(previews[0],{
        index:0,spine:0,href:'OEBPS/a.xhtml',title:'Easy Story',section:'商业',
        subtitleEn:'A short standfirst',introEn:'An intro text here.',subtitleZh:'',introZh:'',
        words:countWords(EASY),chars:EASY.length,images:2,minutes:Math.max(1,Math.ceil(countWords(EASY)/200)),
        difficulty:{score:diffs[0].score,level:diffs[0].level,estimated:false},
        translation:{subtitle:'pending',intro:'pending'},selected:false
      });
      assert.ok(previews[0].words>200&&previews[0].words<600&&previews[0].minutes===3,'fixture EASY words/minutes sanity');

      // 无 words/chars/images/standfirst/intro 时回退计算。
      assert.deepEqual(previews[1],{
        index:1,spine:1,href:'',title:'Medium',section:'科技',
        subtitleEn:'',introEn:'',subtitleZh:'',introZh:'',
        words:countWords(MEDIUM),chars:MEDIUM.length,images:0,
        minutes:Math.max(1,Math.ceil(countWords(MEDIUM)/200)),
        difficulty:{score:diffs[1].score,level:diffs[1].level,estimated:false},
        translation:{subtitle:'none',intro:'none'},selected:false
      });
      assert.equal(previews[1].minutes,1);

      // words/chars/images 优先使用文章给定值（不用正文重算）；难度仍来自正文。
      assert.deepEqual(previews[2].difficulty,{score:diffs[2].score,level:diffs[2].level,estimated:false});
      assert.deepEqual({words:previews[2].words,chars:previews[2].chars,images:previews[2].images,minutes:previews[2].minutes},{words:1200,chars:7000,images:1,minutes:6});
      assert.deepEqual(previews[2].translation,{subtitle:'pending',intro:'none'});
      assert.equal(previews[2].subtitleEn,'Deck');
      assert.equal(previews[2].introEn,'');

      assert.deepEqual(previews[3].difficulty,{score:diffs[3].score,level:diffs[3].level,estimated:false});
      assert.deepEqual({words:previews[3].words,chars:previews[3].chars,images:previews[3].images,minutes:previews[3].minutes},{words:2500,chars:15000,images:0,minutes:13});
      assert.deepEqual(previews[3].translation,{subtitle:'none',intro:'pending'});
      assert.equal(previews[3].introEn,'Lead paragraph.');

      // 空正文 + words/chars 为 0：回退为空文本分析；minutes 至少 1。
      assert.deepEqual(previews[4].difficulty,{score:diffs[4].score,level:diffs[4].level,estimated:false});
      assert.deepEqual({words:previews[4].words,chars:previews[4].chars,images:previews[4].images,minutes:previews[4].minutes},{words:0,chars:0,images:0,minutes:1});
      assert.deepEqual(previews[4].translation,{subtitle:'pending',intro:'pending'});

      // 空正文但给定 words/chars/images：沿用给定值，难度取 Difficulty.analyze('')。
      assert.deepEqual(previews[5].difficulty,{score:diffs[4].score,level:diffs[4].level,estimated:false});
      assert.deepEqual({words:previews[5].words,chars:previews[5].chars,images:previews[5].images,minutes:previews[5].minutes},{words:500,chars:2600,images:3,minutes:3});
      assert.deepEqual(previews[5].translation,{subtitle:'pending',intro:'none'});

      assert.deepEqual(previews.map(p=>p.index),[0,1,2,3,4,5]);
      assert.deepEqual(previews.map(p=>p.spine),[0,1,2,3,4,5]);
      assert.equal(previews.every(p=>p.selected===false),true);
      assert.equal(previews.every(p=>!('recommended' in p)),true);
      assert.equal(previews.every(p=>p.difficulty.estimated===false),true);
      assert.equal(r.unchanged,true,'buildPreviews must not mutate input articles');
    });

    // 4. recommend：数量规则、已选剔除、空输入 ------------------------------------------
    await test('recommend enforces 4→3 / 8→5 count rules, count option and selected exclusion',async()=>{
      const r=await page.evaluate(()=>{
        const four=Array.from({length:4},(_,i)=>__t.mk(i));
        const eight=Array.from({length:8},(_,i)=>__t.mk(i,{section:i<4?'商业':'科技'}));
        const r4=Intake.recommend(four);
        const r8=Intake.recommend(eight);
        const r8c2=Intake.recommend(eight,{count:2});
        const r8c1=Intake.recommend(eight,{count:1});
        const r8c0=Intake.recommend(eight,{count:0});
        const sel=eight.map((p,i)=>i===1?Object.assign({},p,{selected:true}):p);
        const rSel=Intake.recommend(sel);
        const fourSel=four.map((p,i)=>i===2?Object.assign({},p,{selected:true}):p);
        const allSel=four.map(p=>Object.assign({},p,{selected:true}));
        const two=four.slice(0,2);
        return {
          r4:r4.map(x=>x.index),r4ranks:r4.map(x=>x.rank),
          r8:r8.map(x=>x.index),r8ranks:r8.map(x=>x.rank),
          r8c2:r8c2.map(x=>x.index),r8c1len:r8c1.length,r8c0len:r8c0.length,
          rSel:rSel.map(x=>x.index),r4sel:fourSel.length?Intake.recommend(fourSel).map(x=>x.index):null,
          rAllSel:Intake.recommend(allSel),rEmpty:Intake.recommend([]),rNull:Intake.recommend(null),
          twoLen:Intake.recommend(two).length,oneLen:Intake.recommend(four.slice(0,1)).length
        };
      });
      assert.deepEqual(r.r4,[0,1,2]);
      assert.deepEqual(r.r4ranks,[1,2,3]);
      assert.deepEqual(r.r8,[0,4,1,2,3]);
      assert.deepEqual(r.r8ranks,[1,2,3,4,5]);
      assert.deepEqual(r.r8c2,[0,4]);
      assert.equal(r.r8c1len,1);
      assert.equal(r.r8c0len,5,'options.count||5 semantics: 0 falls back to 5');
      assert.deepEqual(r.rSel,[0,4,2,3,5],'selected index 1 excluded; diversity decides new section 科技');
      assert.deepEqual(r.r4sel,[0,1,3],'4 previews with 1 selected → min(3,3)=3');
      assert.deepEqual(r.rAllSel,[]);
      assert.deepEqual(r.rEmpty,[]);
      assert.deepEqual(r.rNull,[]);
      assert.equal(r.twoLen,2);
      assert.equal(r.oneLen,1);
    });

    // 5. recommend：确定性、对输入顺序不敏感、纯函数 ------------------------------------
    await test('recommend is deterministic, order-independent and leaves previews untouched',async()=>{
      const r=await page.evaluate(()=>{
        const levels=[4,3,2,5,1,3,4,3],words=[800,1500,500,3000,1200,1200,700,1900];
        const sections=['商业','科技','商业','文化','科技','教育','商业','国际'];
        const eight=Array.from({length:8},(_,i)=>__t.mk(i,{level:levels[i],words:words[i],section:sections[i]}));
        const before=JSON.stringify(eight);
        const a=Intake.recommend(eight);
        const b=Intake.recommend(eight);
        const c=Intake.recommend(eight.slice().reverse());
        return {a,b,c,unchanged:JSON.stringify(eight)===before};
      });
      assert.deepEqual(r.a,r.b);
      assert.deepEqual(r.a,r.c,'reversing the array (same index fields) yields the same recommendation');
      assert.equal(r.unchanged,true);
      assert.equal(r.a.length,5);
      assert.equal(r.a.every((x,i)=>x.rank===i+1),true);
      assert.equal(new Set(r.a.map(x=>x.index)).size,5);
    });

    // 6. recommend：3★ 优先于极端 1★/5★；头条纳入；理由可解释 ---------------------------
    await test('recommend prefers near-3★ candidates, includes headline and explains reasons',async()=>{
      const r=await page.evaluate(()=>{
        const ps=[
          __t.mk(0,{level:3,words:1200,section:'商业'}),
          __t.mk(1,{level:3,words:1200,section:'商业'}),
          __t.mk(2,{level:3,words:1200,section:'商业'}),
          __t.mk(3,{level:1,words:1200,section:'科技'}),
          __t.mk(4,{level:5,words:1200,section:'教育'}),
          __t.mk(5,{level:1,words:1200,section:'文化'})
        ];
        const res=Intake.recommend(ps);
        // headline 把 4★ 头条抬到 3★ 同篇幅候选之上。
        const ps2=[
          __t.mk(0,{level:4,words:1200,section:'商业'}),
          __t.mk(1,{level:3,words:1200,section:'商业'}),
          __t.mk(2,{level:3,words:1200,section:'商业'}),
          __t.mk(3,{level:3,words:1200,section:'商业'}),
          __t.mk(4,{level:3,words:1200,section:'商业'}),
          __t.mk(5,{level:3,words:1200,section:'科技'})
        ];
        const res2=Intake.recommend(ps2);
        return {res,res2,allReasons:res.concat(res2).map(x=>x.reasons)};
      });
      const {res,res2}=r;
      assert.deepEqual(res.map(x=>x.index),[0,1,2,3,4]);
      assert.deepEqual(res.map(x=>x.rank),[1,2,3,4,5]);
      assert.deepEqual(res[0].reasons,['难度适中（3★）','头条篇目','篇幅适中（约 6 分钟）']);
      assert.deepEqual(res[1].reasons,['难度适中（3★）','篇幅适中（约 6 分钟）']);
      assert.deepEqual(res[3].reasons,['难度较低（1★）','篇幅适中（约 6 分钟）','栏目多样：科技']);
      assert.deepEqual(res[4].reasons,['难度较高（5★）','篇幅适中（约 6 分钟）','栏目多样：教育']);
      // 前三名全是接近 3★ 的篇目，极端难度只占后两席。
      assert.deepEqual(res.slice(0,3).map(x=>x.index),[0,1,2]);
      // 头条必在推荐内：4★ 头条排第一。
      assert.equal(res2[0].index,0);
      assert.deepEqual(res2.map(x=>x.index),[0,5,1,2,3]);
      assert.deepEqual(res2[0].reasons,['难度较高（4★）','头条篇目','篇幅适中（约 6 分钟）']);
      // 每条 2–4 个非空理由。
      for(const reasons of r.allReasons){
        assert.ok(Array.isArray(reasons)&&reasons.length>=2&&reasons.length<=4,JSON.stringify(reasons));
        for(const reason of reasons)assert.equal(typeof reason==='string'&&reason.trim().length>0,true,JSON.stringify(reasons));
      }
    });

    // 7. recommend：栏目多样性（贪心：新栏目加分、同栏目扣分） ---------------------------
    await test('recommend rewards new sections and penalises repeated sections greedily',async()=>{
      const r=await page.evaluate(()=>{
        const ps=[0,1,2,3,4,5].map(i=>__t.mk(i,{level:3,words:1200,section:i===5?'科技':'商业'}));
        const res=Intake.recommend(ps);
        // 新栏目的轻微劣势（4★）仍可压过同栏目的 3★。
        const ps2=[
          __t.mk(0,{level:3,words:1200,section:'商业'}),
          __t.mk(1,{level:3,words:1200,section:'商业'}),
          __t.mk(2,{level:4,words:1200,section:'科技'}),
          __t.mk(3,{level:3,words:1200,section:'商业'})
        ];
        const res2=Intake.recommend(ps2);
        return {res,res2};
      });
      assert.deepEqual(r.res.map(x=>x.index),[0,5,1,2,3]);
      assert.deepEqual(r.res[1].reasons,['难度适中（3★）','篇幅适中（约 6 分钟）','栏目多样：科技']);
      assert.equal(r.res[0].reasons.includes('栏目多样：商业'),false,'first pick has no diversity reason');
      assert.deepEqual(r.res2.map(x=>x.index),[0,2,1]);
      assert.deepEqual(r.res2[1].reasons,['难度较高（4★）','篇幅适中（约 6 分钟）','栏目多样：科技']);
      assert.deepEqual(r.res2[2].reasons,['难度适中（3★）','篇幅适中（约 6 分钟）']);
    });

    // 8. recommend：篇幅适中加分、过短/过长按距离扣分、理由标签 -------------------------
    await test('recommend scores length 600–2000 as moderate, penalises short/long by distance, labels reasons',async()=>{
      const r=await page.evaluate(()=>{
        const pair=(a,b)=>Intake.recommend([
          __t.mk(1,{level:3,words:a,section:''}),
          __t.mk(2,{level:3,words:b,section:''})
        ]);
        return {
          p1200_300:pair(1200,300),
          p800_1500:pair(800,1500),
          p2100_3000:pair(2100,3000),
          p5000_500:pair(5000,500),
          p2000_2001:pair(2000,2001),
          p600_599:pair(600,599)
        };
      });
      const check=(pair,order,r1,r2)=>{
        assert.deepEqual(pair.map(x=>x.index),order,JSON.stringify(pair));
        assert.deepEqual(pair.find(x=>x.index===1).reasons,r1);
        assert.deepEqual(pair.find(x=>x.index===2).reasons,r2);
      };
      check(r.p1200_300,[1,2],['难度适中（3★）','篇幅适中（约 6 分钟）'],['难度适中（3★）','篇幅偏短（约 2 分钟）']);
      check(r.p800_1500,[1,2],['难度适中（3★）','篇幅较短（约 4 分钟）'],['难度适中（3★）','篇幅适中（约 8 分钟）']);
      check(r.p2100_3000,[1,2],['难度适中（3★）','篇幅较长（约 11 分钟）'],['难度适中（3★）','篇幅较长（约 15 分钟）']);
      check(r.p5000_500,[2,1],['难度适中（3★）','篇幅较长（约 25 分钟）'],['难度适中（3★）','篇幅偏短（约 3 分钟）']);
      check(r.p2000_2001,[1,2],['难度适中（3★）','篇幅适中（约 10 分钟）'],['难度适中（3★）','篇幅较长（约 11 分钟）']);
      check(r.p600_599,[1,2],['难度适中（3★）','篇幅较短（约 3 分钟）'],['难度适中（3★）','篇幅偏短（约 3 分钟）']);
    });

    // 9. markRecommended：纯函数、清除陈旧推荐、原因副本 -------------------------------
    await test('markRecommended returns new preview copies, sets recommended and clears stale marks',async()=>{
      const r=await page.evaluate(()=>{
        const eight=Array.from({length:8},(_,i)=>__t.mk(i,{
          level:i===7?1:3,words:i===7?5000:1200,section:'商业',
          withRecommended:i===0||i===7,selected:i===0
        }));
        const before=JSON.stringify(eight);
        const list=Intake.recommend(eight);
        const marked=Intake.markRecommended(eight,list);
        const customList=[{index:1,rank:1,reasons:['理由甲','理由乙']},{index:999,rank:2,reasons:['不存在']}];
        const custom=Intake.markRecommended(eight,customList);
        customList[0].reasons.push('被改');
        return {
          before,after:JSON.stringify(eight),list,
          markedLen:marked.length,markedIsNewArray:marked!==eight,
          markedItemsNew:marked.every((p,i)=>p!==eight[i]),
          hasOwn:marked.map(p=>Object.prototype.hasOwnProperty.call(p,'recommended')),
          markedRecommended:marked.map(p=>p.recommended||null),
          customRec:custom[1].recommended,customIndexes:custom.filter(p=>p.recommended).map(p=>p.index),
          origIndex1HasRec:Object.prototype.hasOwnProperty.call(eight[1],'recommended')
        };
      });
      assert.equal(r.before,r.after,'markRecommended must not mutate input');
      assert.deepEqual(r.list.map(x=>x.index),[1,2,3,4,5]);
      assert.equal(r.markedLen,8);
      assert.equal(r.markedIsNewArray,true);
      assert.equal(r.markedItemsNew,true);
      assert.deepEqual(r.hasOwn,[false,true,true,true,true,true,false,false]);
      for(const i of [1,2,3,4,5]){
        const expected=r.list.find(x=>x.index===i);
        assert.deepEqual(r.markedRecommended[i],{rank:expected.rank,reasons:expected.reasons});
      }
      assert.equal(r.markedRecommended[0],null,'stale recommended on selected preview cleared');
      assert.equal(r.markedRecommended[7],null,'stale recommended on non-recommended preview cleared');
      assert.deepEqual(r.customRec,{rank:1,reasons:['理由甲','理由乙']},'reasons array is copied');
      assert.deepEqual(r.customIndexes,[1]);
      assert.equal(r.origIndex1HasRec,false);
      for(const item of r.list){
        assert.ok(item.reasons.length>=2&&item.reasons.length<=4);
      }
    });

    // 10. applyRecommendations ---------------------------------------------------------
    await test('applyRecommendations combines recommend + markRecommended without mutation',async()=>{
      const r=await page.evaluate(()=>{
        const eight=Array.from({length:8},(_,i)=>__t.mk(i,{
          level:i===7?1:3,words:i===7?5000:1200,section:'商业',
          withRecommended:i===0||i===7,selected:i===0
        }));
        const before=JSON.stringify(eight);
        const applied=Intake.applyRecommendations(eight);
        const applied2=Intake.applyRecommendations(eight,{count:2});
        return {
          before,after:JSON.stringify(eight),
          recommendedIndexes:applied.recommended.map(x=>x.index),
          previewsIsNew:applied.previews!==eight,
          previewLen:applied.previews.length,
          recMarks:applied.previews.map(p=>p.recommended||null),
          previewsRecommended:applied.recommended,
          applied2Indexes:applied2.recommended.map(x=>x.index),
          applied2Marked:applied2.previews.filter(p=>p.recommended).map(p=>p.index)
        };
      });
      assert.equal(r.before,r.after);
      assert.deepEqual(r.recommendedIndexes,[1,2,3,4,5]);
      assert.equal(r.previewsIsNew,true);
      assert.equal(r.previewLen,8);
      assert.equal(r.recMarks[0],null);
      assert.equal(r.recMarks[7],null);
      for(const i of [1,2,3,4,5]){
        assert.deepEqual(r.recMarks[i],{rank:i,reasons:r.previewsRecommended.find(x=>x.index===i).reasons});
      }
      assert.deepEqual(r.applied2Indexes,[1,2]);
      assert.deepEqual(r.applied2Marked,[1,2]);
    });

    // 11. queueItems -------------------------------------------------------------------
    await test('queueItems lists pending subtitle/intro fields in preview-index order',async()=>{
      const r=await page.evaluate(()=>{
        const p0=__t.mk(0,{subtitleEn:'SUB0',introEn:'INTRO0'});
        const p1=__t.mk(1,{subtitleEn:'SUB1'});
        const p2=__t.mk(2,{});
        const p3=__t.mk(3,{subtitleEn:'SUB3',subtitleZh:'译文3',introEn:'INTRO3',translation:{subtitle:'done'}});
        const p4=__t.mk(4,{subtitleEn:'SUB4',subtitleZh:'已有译文'});
        const p5=__t.mk(5,{subtitleEn:'SUB5',subtitleZh:'',translation:{subtitle:'done'}});
        const p6=__t.mk(6,{subtitleEn:'SUB6',introEn:'INTRO6',selected:true});
        const p7=__t.mk(7,{subtitleEn:'   ',introEn:'INTRO7'});
        const previews=[p3,p6,p0,p2,p5,p1,p7,p4];
        const before=JSON.stringify(previews);
        const items=Intake.queueItems(previews);
        return {
          items,unchanged:JSON.stringify(previews)===before,
          empty:Intake.queueItems([]),none:Intake.queueItems([p2,p5]),
          keys:items.map(x=>Object.keys(x).sort()),
          nullInput:Intake.queueItems(null)
        };
      });
      assert.deepEqual(r.items,[
        {index:0,field:'subtitle',text:'SUB0'},
        {index:0,field:'intro',text:'INTRO0'},
        {index:1,field:'subtitle',text:'SUB1'},
        {index:3,field:'intro',text:'INTRO3'},
        {index:6,field:'subtitle',text:'SUB6'},
        {index:6,field:'intro',text:'INTRO6'},
        {index:7,field:'intro',text:'INTRO7'}
      ]);
      assert.equal(r.unchanged,true);
      assert.deepEqual(r.empty,[]);
      assert.deepEqual(r.none,[]);
      assert.equal(r.nullInput.length,0);
      for(const keys of r.keys)assert.deepEqual(keys,['field','index','text']);
    });

    // 12. drainBook：引擎不可用与空队列 -------------------------------------------------
    await test('drainBook reports unavailable without mutation and returns done for empty queue',async()=>{
      const r=await page.evaluate(async()=>{
        delete window.Translation; // 回到真实 translation.js（本页没有宿主 port → available()===false）
        const previews=[
          __t.mk(0,{subtitleEn:'SUB0',introEn:'INTRO0'}),
          __t.mk(1,{subtitleEn:'SUB1'}),
          __t.mk(2,{introEn:'INTRO2'})
        ];
        const book=__t.book('tb-unavail',previews);
        const before=JSON.stringify(book);
        let updates=0;
        const res=await Intake.drainBook(book,{onUpdate:()=>{updates++;}});
        const avail=Translation.available();
        const doneRes=await Intake.drainBook(__t.book('tb-empty',[__t.mk(0,{}),__t.mk(1,{})]),{onUpdate:()=>{updates++;}});
        return {res,updates,unchanged:JSON.stringify(book)===before,avail,doneRes,busy:Intake.isTranslating('tb-unavail')};
      });
      assert.equal(r.avail,false);
      assert.deepEqual(r.res,{status:'unavailable',pending:4});
      assert.equal(r.updates,0);
      assert.equal(r.unchanged,true);
      assert.deepEqual(r.doneRes,{status:'done',pending:0});
      assert.equal(r.updates,0);
      assert.equal(r.busy,false);
    });

    // 13. drainBook：模型未下载（model/download）保持 pending、不抛错、不改其他字段 -----
    await test('drainBook keeps pending and needsDownload on model/download errors without touching previews',async()=>{
      const r=await page.evaluate(async()=>{
        const mkBook=id=>__t.book(id,[
          __t.mk(0,{subtitleEn:'SUB0',introEn:'INTRO0'}),
          __t.mk(1,{subtitleEn:'SUB1',introEn:'INTRO1'})
        ]);
        const out={};
        let book,res,before,updates;
        // model error, no download intent
        __t.mock(()=>{throw new Error('model');});
        book=mkBook('tb-model');before=JSON.stringify(book);updates=0;
        res=await Intake.drainBook(book,{onUpdate:()=>{updates++;}});
        out.model={res,updates,unchanged:JSON.stringify(book)===before,calls:window.Translation.calls.map(c=>({text:c.text,download:c.download}))};
        // model error with download intent
        __t.mock(()=>{throw new Error('model');});
        book=mkBook('tb-model-dl');before=JSON.stringify(book);updates=0;
        res=await Intake.drainBook(book,{download:true,onUpdate:()=>{updates++;}});
        out.modelDl={res,updates,unchanged:JSON.stringify(book)===before,calls:window.Translation.calls.map(c=>({text:c.text,download:c.download}))};
        // 'download' error code behaves the same
        __t.mock(()=>{throw new Error('download');});
        book=mkBook('tb-dl-err');before=JSON.stringify(book);updates=0;
        res=await Intake.drainBook(book,{download:true,onUpdate:()=>{updates++;}});
        out.dlErr={res,updates,unchanged:JSON.stringify(book)===before,calls:window.Translation.calls.map(c=>({text:c.text,download:c.download}))};
        out.busyAfter=Intake.isTranslating('tb-model');
        return out;
      });
      for(const k of ['model','modelDl','dlErr']){
        assert.deepEqual(r[k].res,{status:'pending',pending:4,needsDownload:true},k);
        assert.equal(r[k].updates,0,k+' onUpdate calls');
        assert.equal(r[k].unchanged,true,k+' previews untouched (state stays pending, not failed)');
        assert.equal(r[k].calls.length,1,k+' stops after first error');
      }
      assert.deepEqual(r.model.calls,[{text:'SUB0',download:false}]);
      assert.deepEqual(r.modelDl.calls,[{text:'SUB0',download:true}]);
      assert.deepEqual(r.dlErr.calls,[{text:'SUB0',download:true}]);
      assert.equal(r.busyAfter,false);
    });

    // 14. drainBook：成功写回 + download 意图仅首个调用 + onUpdate 次数 -------------------
    await test('drainBook writes subtitleZh/introZh, marks done, applies download only to first request and calls onUpdate per field',async()=>{
      const r=await page.evaluate(async()=>{
        const book=__t.book('tb-ok',[
          __t.mk(0,{subtitleEn:'SUB0',introEn:'INTRO0',title:'首篇'}),
          __t.mk(1,{subtitleEn:'SUB1',introEn:'INTRO1',title:'次篇'})
        ],{title:'保留书名'});
        __t.mock((text,download,valid)=>'译文:'+text);
        const updates=[];
        const res=await Intake.drainBook(book,{download:true,onUpdate:b=>{updates.push(b===book);}});
        const after=Intake.queueItems(book.previews);
        const calls=window.Translation.calls.map(c=>({text:c.text,download:c.download,validType:c.validType}));
        const again=await Intake.drainBook(book);
        return {res,calls,updates,after,again,title:book.title,previews:book.previews};
      });
      assert.deepEqual(r.res,{status:'done',pending:0});
      assert.deepEqual(r.calls,[
        {text:'SUB0',download:true,validType:'function'},
        {text:'INTRO0',download:false,validType:'function'},
        {text:'SUB1',download:false,validType:'function'},
        {text:'INTRO1',download:false,validType:'function'}
      ]);
      assert.deepEqual(r.updates,[true,true,true,true],'onUpdate called once per translated field with the same book');
      assert.deepEqual(r.after,[]);
      assert.deepEqual(r.again,{status:'done',pending:0});
      assert.equal(r.title,'保留书名');
      assert.equal(r.previews[0].subtitleZh,'译文:SUB0');
      assert.equal(r.previews[0].introZh,'译文:INTRO0');
      assert.deepEqual(r.previews[0].translation,{subtitle:'done',intro:'done'});
      assert.equal(r.previews[0].title,'首篇');
      assert.equal(r.previews[1].subtitleZh,'译文:SUB1');
      assert.equal(r.previews[1].introZh,'译文:INTRO1');
      assert.deepEqual(r.previews[1].translation,{subtitle:'done',intro:'done'});
    });

    // 15. drainBook：其它错误置 failed 并继续；重试不回滚已成功项;force 重置 failed -----
    await test('drainBook marks failed/timeout, continues remaining, retries without rolling back successes, force resets failed',async()=>{
      const r=await page.evaluate(async()=>{
        const book=__t.book('tb-err',[
          __t.mk(0,{subtitleEn:'SUB0',introEn:'INTRO0'}),
          __t.mk(1,{subtitleEn:'SUB1',introEn:'INTRO1'})
        ]);
        let updates=0;
        __t.mock((text)=>{
          if(text==='SUB0')throw new Error('failed');
          if(text==='SUB1')throw new Error('timeout');
          return '译:'+text;
        });
        const res=await Intake.drainBook(book,{onUpdate:()=>{updates++;}});
        const mid={
          res,updates,
          calls:window.Translation.calls.map(c=>({text:c.text,download:c.download})),
          previews:JSON.parse(JSON.stringify(book.previews)),
          queue:Intake.queueItems(book.previews)
        };
        // 重试：只重发失败字段，已成功字段保留原译文且不再请求。
        __t.mock((text)=>'重试:'+text);
        updates=0;
        const res2=await Intake.drainBook(book,{onUpdate:()=>{updates++;}});
        const retry={
          res:res2,updates,
          calls:window.Translation.calls.map(c=>({text:c.text,download:c.download})),
          previews:JSON.parse(JSON.stringify(book.previews)),
          queue:Intake.queueItems(book.previews)
        };
        // force：开始时把 'failed' 重置为 'pending'；默认不重置。
        const bookF=__t.book('tb-force',[__t.mk(0,{subtitleEn:'SUB0',translation:{subtitle:'failed'}})]);
        const states=[];
        __t.mock(function(text){states.push(bookF.previews[0].translation.subtitle);return '译:'+text;});
        const resF0=await Intake.drainBook(bookF,{force:false});
        bookF.previews[0].subtitleZh='';
        bookF.previews[0].translation.subtitle='failed';
        __t.mock(function(text){states.push(bookF.previews[0].translation.subtitle);return '译2:'+text;});
        const resF1=await Intake.drainBook(bookF,{force:true});
        return {mid,retry,force:{resF0,resF1,states}};
      });
      const {mid,retry}=r;
      assert.deepEqual(mid.res,{status:'error',failed:2,pending:2});
      assert.equal(mid.updates,2);
      assert.deepEqual(mid.calls.map(c=>c.text),['SUB0','INTRO0','SUB1','INTRO1']);
      assert.equal(mid.calls.every(c=>c.download===false),true);
      assert.deepEqual(mid.previews[0].translation,{subtitle:'failed',intro:'done'});
      assert.equal(mid.previews[0].subtitleZh,'');
      assert.equal(mid.previews[0].introZh,'译:INTRO0');
      assert.equal(mid.previews[0].title,'篇目0');
      assert.deepEqual(mid.previews[1].translation,{subtitle:'failed',intro:'done'});
      assert.equal(mid.previews[1].subtitleZh,'');
      assert.equal(mid.previews[1].introZh,'译:INTRO1');
      assert.deepEqual(mid.queue,[{index:0,field:'subtitle',text:'SUB0'},{index:1,field:'subtitle',text:'SUB1'}]);

      assert.deepEqual(retry.res,{status:'done',pending:0});
      assert.equal(retry.updates,2);
      assert.deepEqual(retry.calls.map(c=>c.text),['SUB0','SUB1'],'only failed fields are retried');
      assert.equal(retry.calls.every(c=>c.download===false),true);
      assert.deepEqual(retry.previews[0].translation,{subtitle:'done',intro:'done'});
      assert.equal(retry.previews[0].subtitleZh,'重试:SUB0');
      assert.equal(retry.previews[0].introZh,'译:INTRO0','previously successful intro is preserved');
      assert.equal(retry.previews[1].subtitleZh,'重试:SUB1');
      assert.equal(retry.previews[1].introZh,'译:INTRO1');
      assert.deepEqual(retry.queue,[]);

      assert.deepEqual(r.force.resF0,{status:'done',pending:0});
      assert.deepEqual(r.force.resF1,{status:'done',pending:0});
      assert.deepEqual(r.force.states,['failed','pending'],'force=true resets failed→pending before the call');
    });

    // 16. drainBook：首个调用失败（非 model）时下载意图交给下一个尚未成功的调用 ---------
    await test('drainBook keeps download intent until the first successful translate call',async()=>{
      const r=await page.evaluate(async()=>{
        const book=__t.book('tb-dl-retry',[
          __t.mk(0,{subtitleEn:'SUB0',introEn:'INTRO0'}),
          __t.mk(1,{subtitleEn:'SUB1'})
        ]);
        let updates=0;
        __t.mock((text,download,valid,i)=>{
          if(i===0)throw new Error('failed');
          return '译:'+text;
        });
        const res=await Intake.drainBook(book,{download:true,onUpdate:()=>{updates++;}});
        const first={
          res,updates,
          calls:window.Translation.calls.map(c=>({text:c.text,download:c.download})),
          previews:JSON.parse(JSON.stringify(book.previews))
        };
        __t.mock((text)=>'再译:'+text);
        updates=0;
        const res2=await Intake.drainBook(book,{onUpdate:()=>{updates++;}});
        const second={
          res:res2,updates,
          calls:window.Translation.calls.map(c=>({text:c.text,download:c.download})),
          previews:JSON.parse(JSON.stringify(book.previews))
        };
        return {first,second};
      });
      assert.deepEqual(r.first.res,{status:'error',failed:1,pending:1});
      assert.equal(r.first.updates,2);
      assert.deepEqual(r.first.calls,[
        {text:'SUB0',download:true},
        {text:'INTRO0',download:true},
        {text:'SUB1',download:false}
      ]);
      assert.deepEqual(r.first.previews[0].translation,{subtitle:'failed',intro:'done'});
      assert.equal(r.first.previews[0].introZh,'译:INTRO0');
      assert.equal(r.first.previews[1].subtitleZh,'译:SUB1');
      assert.deepEqual(r.second.res,{status:'done',pending:0});
      assert.deepEqual(r.second.calls,[{text:'SUB0',download:false}]);
      assert.equal(r.second.previews[0].subtitleZh,'再译:SUB0');
      assert.equal(r.second.previews[0].introZh,'译:INTRO0');
      assert.equal(r.second.previews[1].subtitleZh,'译:SUB1');
    });

    // 17. drainBook：同一 book 并发只跑一轮 ---------------------------------------------
    await test('drainBook runs a single round per book id and returns the same in-flight promise',async()=>{
      const r=await page.evaluate(async()=>{
        const book=__t.book('tb-busy',[
          __t.mk(0,{subtitleEn:'SUB0',introEn:'INTRO0'}),
          __t.mk(1,{subtitleEn:'SUB1',introEn:'INTRO1'})
        ]);
        __t.mock(async text=>{
          await new Promise(resolve=>setTimeout(resolve,20));
          return '译:'+text;
        });
        let updates=0;
        const p1=Intake.drainBook(book,{onUpdate:()=>{updates++;}});
        const p2=Intake.drainBook(book,{onUpdate:()=>{updates++;}});
        const p3=Intake.drainBook(book);
        const mid={busy:Intake.isTranslating('tb-busy'),otherBusy:Intake.isTranslating('other-book'),same12:p1===p2,same23:p2===p3};
        const settled=await Promise.all([p1,p2,p3]);
        return {
          mid,statuses:settled.map(x=>x.status),updates,
          calls:window.Translation.calls.map(c=>({text:c.text,download:c.download})),
          busyAfter:Intake.isTranslating('tb-busy'),queue:Intake.queueItems(book.previews)
        };
      });
      assert.deepEqual(r.mid,{busy:true,otherBusy:false,same12:true,same23:true});
      assert.deepEqual(r.statuses,['done','done','done']);
      assert.equal(r.updates,4,'each field triggers onUpdate exactly once');
      assert.deepEqual(r.calls,[
        {text:'SUB0',download:false},{text:'INTRO0',download:false},
        {text:'SUB1',download:false},{text:'INTRO1',download:false}
      ]);
      assert.equal(r.busyAfter,false);
      assert.deepEqual(r.queue,[]);
    });

    // 18. drainBook：cancelled（抛错 / valid() 回调 / cancelTranslation） ----------------
    await test('drainBook stops on cancelled errors, keeps remaining pending and supports cancelTranslation via valid()',async()=>{
      const r=await page.evaluate(async()=>{
        const mk=()=>__t.book('',[
          __t.mk(0,{subtitleEn:'SUB0'}),
          __t.mk(1,{subtitleEn:'SUB1'}),
          __t.mk(2,{subtitleEn:'SUB2'})
        ]);
        // 直接由 translate 抛出 Error('cancelled')
        const bookA=mk();bookA.id='tb-cancel-throw';
        let updates=0;
        __t.mock(text=>{
          if(text==='SUB1')throw new Error('cancelled');
          return '译:'+text;
        });
        const resA=await Intake.drainBook(bookA,{onUpdate:()=>{updates++;}});
        const outA={
          res:resA,updates,
          calls:window.Translation.calls.map(c=>c.text),
          previews:JSON.parse(JSON.stringify(bookA.previews)),
          busyAfter:Intake.isTranslating('tb-cancel-throw')
        };
        // 通过 cancelTranslation → valid() 返回 false → translate 抛 cancelled
        const bookB=mk();bookB.id='tb-cancel-valid';
        let updatesB=0;
        __t.mock(async (text,download,valid)=>{
          if(text==='SUB0')return '译:'+text;
          if(text==='SUB1'){
            for(let i=0;i<100;i++){
              await new Promise(resolve=>setTimeout(resolve,5));
              if(!valid())throw new Error('cancelled');
            }
            return '译:'+text;
          }
          return '译:'+text;
        });
        const promise=Intake.drainBook(bookB,{onUpdate:()=>{updatesB++;}});
        for(let i=0;i<200;i++){
          if(window.Translation.calls.length>=2)break;
          await new Promise(resolve=>setTimeout(resolve,5));
        }
        const cancelledActive=Intake.cancelTranslation('tb-cancel-valid');
        const cancelledUnknown=Intake.cancelTranslation('no-such-book');
        const resB=await promise;
        const outB={
          res:resB,cancelledActive,cancelledUnknown,updates:updatesB,
          calls:window.Translation.calls.map(c=>c.text),
          previews:JSON.parse(JSON.stringify(bookB.previews)),
          busyAfter:Intake.isTranslating('tb-cancel-valid')
        };
        return {outA,outB};
      });
      const {outA,outB}=r;
      assert.deepEqual(outA.res,{status:'pending',pending:2,cancelled:true});
      assert.equal(outA.updates,1);
      assert.deepEqual(outA.calls,['SUB0','SUB1']);
      assert.deepEqual(outA.previews[0].translation,{subtitle:'done',intro:'none'});
      assert.equal(outA.previews[0].subtitleZh,'译:SUB0');
      assert.deepEqual(outA.previews[1].translation,{subtitle:'pending',intro:'none'});
      assert.equal(outA.previews[1].subtitleZh,'');
      assert.deepEqual(outA.previews[2].translation,{subtitle:'pending',intro:'none'});
      assert.equal(outA.previews[2].subtitleZh,'');
      assert.equal(outA.busyAfter,false);

      assert.equal(outB.cancelledActive,true);
      assert.equal(outB.cancelledUnknown,false);
      assert.deepEqual(outB.res,{status:'pending',pending:2,cancelled:true});
      assert.equal(outB.updates,1);
      assert.deepEqual(outB.calls,['SUB0','SUB1']);
      assert.equal(outB.previews[0].subtitleZh,'译:SUB0');
      assert.deepEqual(outB.previews[1].translation,{subtitle:'pending',intro:'none'});
      assert.equal(outB.previews[1].subtitleZh,'');
      assert.equal(outB.previews[2].subtitleZh,'');
      assert.equal(outB.busyAfter,false);
    });

    // 19. IndexedDB：sources 存取（Uint8Array、复制、列表、删除、库结构） ----------------
    await test('IndexedDB sources store round-trips Uint8Array copies with list/delete and v1 schema',async()=>{
      const r=await page.evaluate(async()=>{
        const bytes1=new Uint8Array([1,2,3,250,255,0,128]);
        const saved1=await Intake.saveSource('src-1',{bytes:bytes1,name:'第一期.epub',format:'epub'});
        bytes1[0]=99; // 修改原数组不应影响已存副本
        const rec1=await Intake.getSource('src-1');
        const buf=new Uint8Array([9,8,7]).buffer;
        const saved2=await Intake.saveSource('src-2',{bytes:buf,name:'second.pdf',format:'pdf'});
        new Uint8Array(buf)[0]=77;
        const rec2=await Intake.getSource('src-2');
        const saved3=await Intake.saveSource('src-3',{bytes:[4,5],name:'arr',format:'txt'});
        const rec3=await Intake.getSource('src-3');
        const list=await Intake.listSources();
        const meta=await Intake.listSources({metaOnly:true});
        const missing=await Intake.getSource('no-such');
        const raw=await new Promise((resolve,reject)=>{
          const o=indexedDB.open('jiandu-intake');
          o.onerror=()=>reject(o.error);
          o.onsuccess=()=>{
            const d=o.result;
            const out={name:d.name,version:d.version,stores:Array.from(d.objectStoreNames).sort(),keyPaths:{}};
            const tx=d.transaction(['sources','books'],'readonly');
            out.keyPaths.sources=tx.objectStore('sources').keyPath;
            out.keyPaths.books=tx.objectStore('books').keyPath;
            tx.oncomplete=()=>{d.close();resolve(out);};
            tx.onerror=()=>reject(tx.error);
          };
        });
        const view=rec=>({
          exists:!!rec,id:rec&&rec.id,size:rec&&rec.size,name:rec&&rec.name,format:rec&&rec.format,added:rec&&rec.added,
          bytesIsU8:!!rec&&rec.bytes instanceof Uint8Array,hasBytes:!!rec&&Object.prototype.hasOwnProperty.call(rec,'bytes'),
          bytes:rec&&rec.bytes?Array.from(rec.bytes):null
        });
        return {
          savedKeys:Object.keys(saved1).sort(),saved1,
          saved2,saved3,
          rec1:view(rec1),rec2:view(rec2),rec3:view(rec3),
          list:list.map(view),
          meta:meta.map(m=>({id:m.id,size:m.size,name:m.name,format:m.format,added:m.added,hasBytes:Object.prototype.hasOwnProperty.call(m,'bytes'),keys:Object.keys(m).sort()})),
          missingIsUndefined:missing===undefined,
          raw
        };
      });
      assert.deepEqual(r.savedKeys,['added','format','id','name','size']);
      assert.equal(r.saved1.id,'src-1');
      assert.equal(r.saved1.size,7);
      assert.equal(r.saved1.name,'第一期.epub');
      assert.equal(r.saved1.format,'epub');
      assert.equal(typeof r.saved1.added,'number');
      assert.ok(r.saved1.added>0);
      assert.equal(r.saved1.bytes,undefined,'saveSource resolves metadata without bytes');

      assert.deepEqual(r.rec1,{exists:true,id:'src-1',size:7,name:'第一期.epub',format:'epub',added:r.saved1.added,bytesIsU8:true,hasBytes:true,bytes:[1,2,3,250,255,0,128]});
      assert.deepEqual(r.rec2,{exists:true,id:'src-2',size:3,name:'second.pdf',format:'pdf',added:r.saved2.added,bytesIsU8:true,hasBytes:true,bytes:[9,8,7]});
      assert.deepEqual(r.rec3,{exists:true,id:'src-3',size:2,name:'arr',format:'txt',added:r.saved3.added,bytesIsU8:true,hasBytes:true,bytes:[4,5]});

      assert.equal(r.list.length,3);
      assert.deepEqual(r.list.map(x=>x.id),['src-1','src-2','src-3']);
      assert.deepEqual(r.list.map(x=>x.bytes),[[1,2,3,250,255,0,128],[9,8,7],[4,5]]);
      assert.equal(r.list.every(x=>x.bytesIsU8&&x.hasBytes),true);
      assert.ok(r.list[0].added<=r.list[1].added&&r.list[1].added<=r.list[2].added);

      assert.equal(r.meta.length,3);
      assert.deepEqual(r.meta.map(x=>x.id),['src-1','src-2','src-3']);
      for(const m of r.meta){
        assert.equal(m.hasBytes,false);
        assert.deepEqual(m.keys,['added','format','id','name','size']);
      }
      assert.equal(r.missingIsUndefined,true);
      assert.deepEqual(r.raw,{name:'jiandu-intake',version:1,stores:['books','sources'],keyPaths:{sources:'id',books:'id'}});

      const del=await page.evaluate(async()=>{
        const ok=await Intake.deleteSource('src-2');
        const gone=await Intake.getSource('src-2');
        const ids=(await Intake.listSources({metaOnly:true})).map(s=>s.id);
        return {ok,goneIsUndefined:gone===undefined,ids};
      });
      assert.equal(del.ok,true);
      assert.equal(del.goneIsUndefined,true);
      assert.deepEqual(del.ids,['src-1','src-3']);
    });

    // 20. IndexedDB：books 存取、默认字段、无源字节、列表与删除 --------------------------
    let book1Updated=0;
    await test('IndexedDB books store persists metadata only (no source bytes) and supports put/get/list/delete',async()=>{
      const r=await page.evaluate(async()=>{
        const previews=[__t.mk(0,{subtitleEn:'Deck',title:'甲篇'}),__t.mk(1,{title:'乙篇'})];
        const b1={id:'book-1',title:'周刊 2026.12',format:'epub',previews,selected:[0],recommended:[{index:0,rank:1,reasons:['头条篇目','难度适中（3★）']}]};
        const b1Snapshot=JSON.stringify(b1);
        const p1=await Intake.putBook(b1);
        const g1=await Intake.getBook('book-1');
        const b2={id:'book-2',title:'第二本',format:'pdf'};
        const p2=await Intake.putBook(b2);
        const g2=await Intake.getBook('book-2');
        const list1=await Intake.listBooks();
        const p1b=await Intake.putBook(Object.assign({},g1,{title:'周刊改名'}));
        const g1b=await Intake.getBook('book-1');
        const list2=await Intake.listBooks();
        // 同 id 同时存一大份来源：books 记录里不应出现 bytes。
        await Intake.saveSource('book-2',{bytes:new Uint8Array([7,7,7,7]),name:'同 id 的来源',format:'pdf'});
        const raw=await new Promise((resolve,reject)=>{
          const o=indexedDB.open('jiandu-intake');
          o.onerror=()=>reject(o.error);
          o.onsuccess=()=>{
            const d=o.result,tx=d.transaction(['sources','books'],'readonly');
            const bs=tx.objectStore('sources').get('book-2'),bb=tx.objectStore('books').get('book-2');
            tx.oncomplete=()=>{
              d.close();
              resolve({
                sourceKeys:Object.keys(bs.result).sort(),srcBytes:Array.from(bs.result.bytes),
                bookKeys:Object.keys(bb.result).sort(),bookHasBytes:Object.prototype.hasOwnProperty.call(bb.result,'bytes'),
                bookFormat:bb.result.format,bookUpdated:bb.result.updated
              });
            };
            tx.onerror=()=>reject(tx.error);
          };
        });
        const del=await Intake.deleteBook('book-2');
        const gone=await Intake.getBook('book-2');
        const list3=await Intake.listBooks();
        const missing=await Intake.getBook('nope');
        return {
          previews,b1Snapshot,b1Unchanged:JSON.stringify(b1)===b1Snapshot,b2HasUpdated:Object.prototype.hasOwnProperty.call(b2,'updated'),
          b2Previews:b2.previews,b2Selected:b2.selected,b2Recommended:b2.recommended,
          p1,g1,p2,g2,p1b,g1b,
          list1:list1.map(b=>({id:b.id,updated:b.updated})),
          list2:list2.map(b=>({id:b.id,updated:b.updated})),
          raw,del,goneIsUndefined:gone===undefined,missingIsUndefined:missing===undefined,
          list3:list3.map(b=>b.id),
          noBookBytes:list2.every(b=>!Object.prototype.hasOwnProperty.call(b,'bytes'))
        };
      });
      assert.equal(r.b1Unchanged,true,'putBook must not mutate its input');
      assert.equal(r.b2HasUpdated,false);
      assert.equal(r.b2Previews,undefined);
      assert.equal(r.b2Selected,undefined);
      assert.equal(r.b2Recommended,undefined);

      assert.equal(r.p1.id,'book-1');
      assert.equal(r.p1.title,'周刊 2026.12');
      assert.equal(r.p1.format,'epub');
      assert.deepEqual(r.p1.previews,r.previews);
      assert.deepEqual(r.p1.selected,[0]);
      assert.deepEqual(r.p1.recommended,[{index:0,rank:1,reasons:['头条篇目','难度适中（3★）']}]);
      assert.equal(typeof r.p1.updated,'number');
      assert.ok(r.p1.updated>0);
      assert.deepEqual(r.g1,r.p1);
      assert.equal(r.p1b.title,'周刊改名');
      assert.ok(r.p1b.updated>=r.p1.updated);
      assert.deepEqual(r.g1b,r.p1b);
      book1Updated=r.g1b.updated;

      // 默认字段：previews/selected/recommended 为 []，format 默认/按给定。
      assert.deepEqual(r.p2,{id:'book-2',title:'第二本',format:'pdf',previews:[],selected:[],recommended:[],updated:r.p2.updated});
      assert.deepEqual(r.g2,r.p2);

      assert.deepEqual(r.list1.map(b=>b.id),['book-1','book-2']);
      assert.ok(r.list1[0].updated<=r.list1[1].updated);
      assert.deepEqual(r.list2.map(b=>b.id).sort(),['book-1','book-2']);
      assert.ok(r.list2[0].updated<=r.list2[1].updated,'listBooks sorted by updated ascending');
      assert.equal(r.noBookBytes,true);

      assert.deepEqual(r.raw.sourceKeys,['added','bytes','format','id','name','size']);
      assert.deepEqual(r.raw.srcBytes,[7,7,7,7]);
      assert.deepEqual(r.raw.bookKeys,['format','id','previews','recommended','selected','title','updated']);
      assert.equal(r.raw.bookHasBytes,false,'books store must never contain source bytes');
      assert.equal(r.raw.bookFormat,'pdf');
      assert.equal(r.raw.bookUpdated,r.p2.updated);

      assert.equal(r.del,true);
      assert.equal(r.goneIsUndefined,true);
      assert.equal(r.missingIsUndefined,true);
      assert.deepEqual(r.list3,['book-1']);
    });

    // 21. 参数校验的中文错误 ------------------------------------------------------------
    await test('storage APIs reject with Chinese errors for invalid identifiers/data',async()=>{
      const r=await page.evaluate(async()=>{
        const msg=async fn=>{try{await fn();return 'NO_ERROR';}catch(e){return e.message;}};
        return {
          saveNoId:await msg(()=>Intake.saveSource('',{bytes:new Uint8Array([1])})),
          saveBadBytes:await msg(()=>Intake.saveSource('bad',{bytes:'not-bytes'})),
          saveMissingData:await msg(()=>Intake.saveSource('bad2',undefined)),
          saveNaNId:await msg(()=>Intake.saveSource(NaN,{bytes:new Uint8Array([1])})),
          getNoId:await msg(()=>Intake.getSource('')),
          deleteSourceNoId:await msg(()=>Intake.deleteSource('')),
          putNoBook:await msg(()=>Intake.putBook(null)),
          putArray:await msg(()=>Intake.putBook([])),
          putNoId:await msg(()=>Intake.putBook({title:'x'})),
          deleteBookNoId:await msg(()=>Intake.deleteBook('')),
          getBookNoId:await msg(()=>Intake.getBook('')),
          drainBadBook:await msg(()=>Intake.drainBook(null)),
          nothingStored:(await Intake.getSource('bad'))===undefined&&(await Intake.getSource('bad2'))===undefined
        };
      });
      assert.equal(r.saveNoId,'选篇来源缺少有效标识。');
      assert.equal(r.saveBadBytes,'来源文件内容无效，无法保存。');
      assert.equal(r.saveMissingData,'来源文件内容无效，无法保存。');
      assert.equal(r.saveNaNId,'选篇来源缺少有效标识。');
      assert.equal(r.getNoId,'选篇来源缺少有效标识。');
      assert.equal(r.deleteSourceNoId,'选篇来源缺少有效标识。');
      assert.equal(r.putNoBook,'选篇数据无效，无法保存。');
      assert.equal(r.putArray,'选篇数据无效，无法保存。');
      assert.equal(r.putNoId,'选篇数据缺少有效标识。');
      assert.equal(r.deleteBookNoId,'选篇数据缺少有效标识。');
      assert.equal(r.getBookNoId,'选篇数据缺少有效标识。');
      assert.equal(r.drainBadBook,'选篇数据无效，无法开始翻译。');
      assert.equal(r.nothingStored,true);
    });

    // 22. 重载后 IndexedDB 数据仍在 ------------------------------------------------------
    await test('IndexedDB data persists across page reload',async()=>{
      await page.reload();
      await addScripts(page);
      const r=await page.evaluate(async()=>{
        const s=await Intake.getSource('src-1');
        const s2=await Intake.getSource('src-2');
        const ids=(await Intake.listSources({metaOnly:true})).map(x=>x.id);
        const b=await Intake.getBook('book-1');
        const gone=await Intake.getBook('book-2');
        return {
          bytes:s&&Array.from(s.bytes),size:s&&s.size,
          sIsU8:s&&s.bytes instanceof Uint8Array,
          s2Undefined:s2===undefined,ids,
          bTitle:b&&b.title,bFormat:b&&b.format,bUpdated:b&&b.updated,
          bPreviews:b&&b.previews.length,bSelected:b&&b.selected,
          bRec:b&&b.recommended,goneUndefined:gone===undefined
        };
      });
      assert.deepEqual(r.bytes,[1,2,3,250,255,0,128]);
      assert.equal(r.size,7);
      assert.equal(r.sIsU8,true);
      assert.equal(r.s2Undefined,true);
      assert.ok(r.ids.includes('src-1')&&r.ids.includes('src-3')&&r.ids.includes('book-2'));
      assert.equal(r.ids.includes('src-2'),false);
      assert.equal(r.bTitle,'周刊改名');
      assert.equal(r.bFormat,'epub');
      assert.equal(r.bUpdated,book1Updated);
      assert.equal(r.bPreviews,2);
      assert.deepEqual(r.bSelected,[0]);
      assert.deepEqual(r.bRec,[{index:0,rank:1,reasons:['头条篇目','难度适中（3★）']}]);
      assert.equal(r.goneUndefined,true);
    });

    // 23. versionchange 关闭缓存连接、升级不被阻塞、版本不匹配抛中文错误并可恢复 ----------
    await test('versionchange closes the cached connection, upgrade is not blocked, version mismatch rejects with Chinese error and recovers after delete',async()=>{
      const r=await page.evaluate(async()=>{
        let blockedDuringUpgrade=false;
        const upgrade=await new Promise((resolve,reject)=>{
          const o=indexedDB.open('jiandu-intake',2);
          o.onblocked=()=>{blockedDuringUpgrade=true;};
          o.onupgradeneeded=()=>{try{o.result.createObjectStore('extra',{keyPath:'k'});}catch(e){}}
          o.onerror=()=>reject(o.error);
          o.onsuccess=()=>resolve(o.result);
        });
        const versionAfter=upgrade.version;
        upgrade.close();
        let error=null,value='UNSET';
        try{value=await Intake.getBook('book-1');}catch(e){error=e.message;}
        // 清理并验证恢复：删库后 Intake 以 v1 重新建库、建两个 store 并正常工作。
        await new Promise((resolve,reject)=>{
          const o=indexedDB.deleteDatabase('jiandu-intake');
          o.onerror=()=>reject(o.error);
          o.onsuccess=()=>resolve();
        });
        const saved=await Intake.saveSource('after',{bytes:new Uint8Array([6]),name:'n',format:'epub'});
        const rec=await Intake.getSource('after');
        const raw=await new Promise((resolve,reject)=>{
          const o=indexedDB.open('jiandu-intake');
          o.onerror=()=>reject(o.error);
          o.onsuccess=()=>{
            const d=o.result;
            const out={name:d.name,version:d.version,stores:Array.from(d.objectStoreNames).sort()};
            d.close();
            resolve(out);
          };
        });
        return {
          blockedDuringUpgrade,versionAfter,error,value,
          savedId:saved.id,recBytes:rec&&Array.from(rec.bytes),raw,
          isTranslatingAfter:Intake.isTranslating('after')
        };
      });
      assert.equal(r.blockedDuringUpgrade,false,'cached connection must close synchronously on versionchange');
      assert.equal(r.versionAfter,2);
      assert.equal(r.error,'选篇存储不可用，请检查系统 WebView 的存储空间。');
      assert.equal(r.value,'UNSET');
      assert.equal(r.savedId,'after');
      assert.deepEqual(r.recBytes,[6]);
      assert.deepEqual(r.raw,{name:'jiandu-intake',version:1,stores:['books','sources']});
      assert.equal(r.isTranslatingAfter,false);
    });

    // 24. 全程无外部请求、无页面脚本错误 -------------------------------------------------
    await test('no external network requests and no page errors during the suite',async()=>{
      assert.deepEqual(external,[]);
      assert.deepEqual(errors,[]);
    });

    console.log('PASS intake: '+passed+'/'+total+' checks');
  }catch(e){
    console.error('FAIL intake: '+passed+'/'+total+' checks passed before failure');
    throw e;
  }finally{
    await browser.close();
  }
}

run().catch(e=>{console.error(e);process.exitCode=1;});
