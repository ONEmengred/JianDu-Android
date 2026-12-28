'use strict';
// Tests for web/pdfsplit.js: outline-aware PDF section detection and selective extraction.
// Real PDF.js runs in headless Chrome; the reliable-outline branch is also exercised
// with a stub pdfjsLib so page-range math is checked independently of the stub PDF parser.
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {launch}=require('./imports.cjs');
const web=path.resolve('web');
const assets=path.resolve('tests/imports');
const sampleB64=fs.readFileSync(path.join(assets,'sample.pdf')).toString('base64');
const scanB64=fs.readFileSync(path.join(assets,'scan.pdf')).toString('base64');

/* ---- Hand-written PDF 1.4 with three pages and a two-entry /Outlines tree ---- */
function buildOutlinePdf(){
  const stream=t=>{const s=`BT /F1 12 Tf 72 720 Td (${t}) Tj ET`;return `<< /Length ${s.length} >>\nstream\n${s}\nendstream`};
  const page=n=>`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 9 0 R >> >> /Contents ${n} 0 R >>`;
  const objs={
    1:'<< /Type /Catalog /Pages 2 0 R /Outlines 10 0 R >>',
    2:'<< /Type /Pages /Kids [3 0 R 5 0 R 7 0 R] /Count 3 >>',
    3:page(4),
    4:stream('Alpha one two three.'),
    5:page(6),
    6:stream('Beta four five.'),
    7:page(8),
    8:stream('Six seven Beta end.'),
    9:'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    10:'<< /Type /Outlines /First 11 0 R /Last 12 0 R /Count 2 >>',
    11:'<< /Title (Alpha Article) /Parent 10 0 R /Next 12 0 R /Dest [3 0 R /Fit] >>',
    12:'<< /Title (Beta Article) /Parent 10 0 R /Prev 11 0 R /Dest [5 0 R /Fit] >>',
    13:'<< /Title (Split Test Book) /Producer (pdfsplit test) >>'
  };
  const parts=[],offsets=[];
  let offset=0;
  const push=buf=>{parts.push(buf);offset+=buf.length};
  push(Buffer.from('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n','latin1'));
  for(let i=1;i<=13;i++){
    offsets[i]=offset;
    push(Buffer.from(`${i} 0 obj\n${objs[i]}\nendobj\n`,'latin1'));
  }
  const startxref=offset;
  let xref='xref\n0 14\n0000000000 65535 f \n';
  for(let i=1;i<=13;i++)xref+=`${String(offsets[i]).padStart(10,'0')} 00000 n \n`;
  xref+=`trailer\n<< /Size 14 /Root 1 0 R /Info 13 0 R >>\nstartxref\n${startxref}\n%%EOF\n`;
  push(Buffer.from(xref,'latin1'));
  return Buffer.concat(parts);
}
const outlineB64=buildOutlinePdf().toString('base64');
const NO_TEXT='这份 PDF 没有可提取的文字，可能是扫描件。请先用 OCR 识别后再导入。';
const TOO_MANY_PAGES='PDF 超过 400 页，请先拆分。';
const TOO_MANY_CHARS='本期正文超过 150 万字符，暂不支持保存。';
const generic='PDF 解析失败，请确认文件完整，或更新系统 WebView 后重试。';

let passed=0;
const ok=label=>{passed++;console.log('PASS',label)};

async function main(){
  const browser=await launch();
  const pageErrors=[];
  let passedBefore=passed;
  try{
    const page=await browser.newPage();
    page.on('pageerror',e=>pageErrors.push(e.message));
    await page.setContent('<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>');
    await page.addScriptTag({path:path.join(web,'vendor','worker.js')});
    await page.addScriptTag({path:path.join(web,'vendor','pdf.js')});
    await page.addScriptTag({path:path.join(web,'pdfsplit.js')});

    const inspectCall=(b64,options)=>page.evaluate(async({b64,options})=>{
      const raw=atob(b64),bytes=new Uint8Array(raw.length);
      for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
      try{return {ok:true,value:await window.PdfSplit.inspect(bytes,options||{})}}
      catch(e){return {ok:false,error:e.message}}
    },{b64,options:options||{}});
    const extractCall=(b64,which,options)=>page.evaluate(async({b64,which,options})=>{
      const raw=atob(b64),bytes=new Uint8Array(raw.length);
      for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
      try{
        const value=which===null
          ?await window.PdfSplit.extract(bytes,undefined,options||{})
          :await window.PdfSplit.extract(bytes,which,options||{});
        return {ok:true,value};
      }catch(e){return {ok:false,error:e.message}}
    },{b64,which:which===undefined?null:which,options:options||{}});

    /* 1) Real sample PDF: text extractable, no outline => unreliable with no sections. */
    const sample=await inspectCall(sampleB64);
    assert.ok(sample.ok,sample.error);
    assert.equal(sample.value.reliable,false);
    assert.deepEqual(sample.value.sections,[]);
    assert.ok(sample.value.reason.length>0);
    assert.equal(sample.value.title,'about:blank');
    ok('sample.pdf: 无大纲 → reliable=false、sections=[]、reason 非空');

    const sampleChars=await inspectCall(sampleB64,{maxChars:20});
    assert.equal(sampleChars.ok,false);
    assert.equal(sampleChars.error,TOO_MANY_CHARS);
    ok('sample.pdf: maxChars 超限 → 固定字符错误文案（同时证明正文确实被提取）');

    const samplePages=await inspectCall(sampleB64,{maxPages:1});
    assert.equal(samplePages.ok,false);
    assert.equal(samplePages.error,TOO_MANY_PAGES);
    ok('sample.pdf: maxPages 超限 → 固定页数错误文案');

    const sampleExtract=await extractCall(sampleB64,null,{});
    assert.ok(sampleExtract.ok,sampleExtract.error);
    assert.deepEqual(sampleExtract.value,{sections:[]});
    ok('sample.pdf: extract 无大纲 → {sections:[]}');

    /* 2) Hand-written PDF with /Outlines: reliable sections + selective extract. */
    const real=await inspectCall(outlineB64);
    assert.ok(real.ok,real.error);
    const v=real.value;
    assert.equal(v.reliable,true);
    assert.equal(v.reason,'');
    assert.equal(v.title,'Split Test Book');
    const s0={index:0,title:'Alpha Article',pageStart:1,pageEnd:1,text:'Alpha one two three.',chars:20,words:4};
    const s1={index:1,title:'Beta Article',pageStart:2,pageEnd:3,text:'Beta four five.\n\nSix seven Beta end.',chars:36,words:7};
    assert.deepEqual(v.sections,[s0,s1]);
    ok('手写带大纲 PDF: reliable=true、两段页范围 1-1 / 2-3、text/chars/words 正确、title 取元数据');

    const exOne=await extractCall(outlineB64,[1],{});
    assert.ok(exOne.ok,exOne.error);
    assert.deepEqual(exOne.value,{sections:[s1]});
    ok('手写 PDF extract([1]): 只返回第 2 篇（页 2-3）');

    const exAll=await extractCall(outlineB64,null,{});
    assert.ok(exAll.ok,exAll.error);
    assert.deepEqual(exAll.value,{sections:[s0,s1]});
    ok('手写 PDF extract 不传 which: 返回全部分段');

    const exRange=await extractCall(outlineB64,[{index:0,title:'Alpha Article',pageStart:1,pageEnd:1}],{});
    assert.ok(exRange.ok,exRange.error);
    assert.deepEqual(exRange.value,{sections:[s0]});
    ok('手写 PDF extract(对象页范围): 只返回该段文本');

    /* Progress reporting on the outline PDF. */
    const progress=await page.evaluate(async(b64)=>{
      const raw=atob(b64),bytes=new Uint8Array(raw.length);
      for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
      const seen=[];
      await window.PdfSplit.inspect(bytes,{},m=>seen.push(m));
      return seen;
    },outlineB64);
    assert.equal(progress.length,3);
    assert.match(progress[0],/正在提取第 1 \/ 3 页/);
    assert.match(progress[2],/正在提取第 3 \/ 3 页/);
    ok('inspect progress 按页回调');

    /* Input bytes stay usable for a second call (module copies the buffer). */
    const retention=await page.evaluate(async(b64)=>{
      const raw=atob(b64),bytes=new Uint8Array(raw.length);
      for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
      const before=bytes.byteLength;
      const first=await window.PdfSplit.inspect(bytes,{});
      const after=bytes.byteLength;
      let charError='';
      try{await window.PdfSplit.inspect(bytes,{maxChars:5})}catch(e){charError=e.message}
      return {before,after,reliable:first.reliable,charError};
    },sampleB64);
    assert.equal(retention.after,retention.before);
    assert.equal(retention.reliable,false);
    assert.equal(retention.charError,TOO_MANY_CHARS);
    ok('同一份输入字节可重复 inspect/extract（缓冲未被 detach）');

    /* 4) Error texts with real PDF.js. */
    const scan=await inspectCall(scanB64);
    assert.equal(scan.ok,false);
    assert.equal(scan.error,NO_TEXT);
    ok('scan.pdf（无文本）→ 扫描件/OCR 错误文案');

    const invalidBytes=Buffer.from('this is definitely not a pdf file','utf8').toString('base64');
    const invalid=await inspectCall(invalidBytes);
    assert.equal(invalid.ok,false);
    assert.equal(invalid.error,generic);
    ok('非法 PDF → 通用解析失败文案');

    const emptyInput=await extractCall('',null,{});
    assert.equal(emptyInput.ok,false);
    assert.ok(emptyInput.error.length>0);
    ok('空输入被拒绝且给出文案：'+emptyInput.error);

    /* ---- Stub pdfjsLib: reliable branch page-range logic ---- */
    const stubRun=(spec,calls)=>page.evaluate(async({spec,calls})=>{
      const real=window.pdfjsLib;
      const state={pagesRead:[],destroyed:0};
      const refIndex=spec.refIndex||{};
      const makeTask=()=>{
        let promise;
        if(spec.password){
          promise=Promise.reject(Object.assign(new Error('No password given'),{name:'PasswordException'}));
        }else if(spec.invalid){
          promise=Promise.reject(Object.assign(new Error('Invalid PDF structure.'),{name:'InvalidPDFException'}));
        }else{
          const doc={
            numPages:spec.pages.length,
            async getPage(i){
              state.pagesRead.push(i);
              const text=spec.pages[i-1];
              return {
                async getTextContent(){
                  return {items:text?[{str:text,transform:[12,0,0,12,72,720],width:100,height:12,hasEOL:true}]:[]};
                },
                cleanup(){}
              };
            },
            async getMetadata(){return {info:{Title:spec.title===undefined?'Stub Book':spec.title}}},
            async getOutline(){
              if(spec.outline==='throw')throw new Error('outline unavailable');
              return spec.outline===undefined?null:spec.outline;
            },
            async getDestination(name){
              const map=spec.destinations||{};
              return Object.prototype.hasOwnProperty.call(map,name)?map[name]:null;
            },
            async getPageIndex(ref){
              if(ref&&typeof ref==='object'&&typeof refIndex[ref.num]==='number')return refIndex[ref.num];
              throw new Error('Invalid pageIndex request.');
            }
          };
          promise=Promise.resolve(doc);
        }
        return {promise,destroy:async()=>{state.destroyed++}};
      };
      window.pdfjsLib={getDocument(){return makeTask()}};
      const out={};
      try{
        for(const call of calls){
          state.pagesRead.length=0;
          const before=state.destroyed;
          try{
            let value;
            if(call.fn==='inspect')value=await window.PdfSplit.inspect(new Uint8Array([1,2,3,4]),call.options||{});
            else if(call.which===undefined)value=await window.PdfSplit.extract(new Uint8Array([1,2,3,4]),undefined,call.options||{});
            else value=await window.PdfSplit.extract(new Uint8Array([1,2,3,4]),call.which,call.options||{});
            out[call.name]={ok:true,value,pagesRead:state.pagesRead.slice(),destroyed:state.destroyed-before};
          }catch(e){
            out[call.name]={ok:false,error:e.message,pagesRead:state.pagesRead.slice(),destroyed:state.destroyed-before};
          }
        }
      }finally{window.pdfjsLib=real}
      return out;
    },{spec,calls});

    /* Reliable outline resolved through getDestination(name) + getPageIndex(ref). */
    const richSpec={
      title:'  '+'Book '+'T'.repeat(300)+'  ',
      pages:['Intro one.','','Body two here.','Body three here.','End four five.'],
      outline:[
        {title:'  Chapter One  ',dest:'d1'},
        {title:'Chapter Two',dest:'d2'},
        {title:'Chapter Three',dest:'d3'}
      ],
      destinations:{d1:[{num:0,gen:0}],d2:[{num:2,gen:0}],d3:[{num:4,gen:0}]},
      refIndex:{0:0,2:2,4:4}
    };
    const richCalls=[
      {name:'inspect',fn:'inspect'},
      {name:'extractAll',fn:'extract'},
      {name:'extractIndex1',fn:'extract',which:[1]},
      {name:'extractIndex02',fn:'extract',which:[0,2]},
      {name:'extractRange',fn:'extract',which:[{index:7,title:'Manual Two',pageStart:4,pageEnd:5}]},
      {name:'extractEmptyList',fn:'extract',which:[]},
      {name:'extractUnknownIndex',fn:'extract',which:[9]},
      {name:'extractLimitOk',fn:'extract',which:[2],options:{maxChars:14}},
      {name:'extractLimitFail',fn:'extract',which:[1],options:{maxChars:20}}
    ];
    const rich=await stubRun(richSpec,richCalls);
    const t0={index:0,title:'Chapter One',pageStart:1,pageEnd:2,text:'Intro one.',chars:10,words:2};
    const t1={index:1,title:'Chapter Two',pageStart:3,pageEnd:4,text:'Body two here.\n\nBody three here.',chars:32,words:6};
    const t2={index:2,title:'Chapter Three',pageStart:5,pageEnd:5,text:'End four five.',chars:14,words:3};
    assert.ok(rich.inspect.ok,rich.inspect.error);
    assert.equal(rich.inspect.value.reliable,true);
    assert.equal(rich.inspect.value.reason,'');
    assert.equal(rich.inspect.value.title.length,220);
    assert.equal(rich.inspect.value.title,'Book '+'T'.repeat(215),'title trimmed then cut to 220 chars');
    assert.deepEqual(rich.inspect.value.sections,[t0,t1,t2]);
    assert.deepEqual(rich.inspect.pagesRead,[1,2,3,4,5]);
    assert.equal(rich.inspect.destroyed,1,'task.destroy called after inspect');
    ok('stub: 3 个命名 /Dest 章节 → 页范围 1-2 / 3-4 / 5-5，空页跳过但保留页号，chars/words 正确');

    assert.ok(rich.extractAll.ok,rich.extractAll.error);
    assert.deepEqual(rich.extractAll.value.sections,[t0,t1,t2]);
    assert.deepEqual(rich.extractAll.pagesRead,[1,2,3,4,5]);
    ok('stub: extract 不传 which 返回全部章节');

    assert.ok(rich.extractIndex1.ok,rich.extractIndex1.error);
    assert.deepEqual(rich.extractIndex1.value.sections,[t1]);
    assert.deepEqual(rich.extractIndex1.pagesRead,[3,4],'extract([1]) only parses pages 3-4');
    ok('stub: extract([1]) 只解析该节页 3-4（证明按需解析）');

    assert.ok(rich.extractIndex02.ok,rich.extractIndex02.error);
    assert.deepEqual(rich.extractIndex02.value.sections,[t0,t2]);
    assert.deepEqual(rich.extractIndex02.pagesRead,[1,2,5]);
    ok('stub: extract([0,2]) 返回第 1、3 篇，只解析页 1,2,5');

    assert.ok(rich.extractRange.ok,rich.extractRange.error);
    assert.deepEqual(rich.extractRange.value.sections,[{
      index:7,title:'Manual Two',pageStart:4,pageEnd:5,
      text:'Body three here.\n\nEnd four five.',chars:32,words:6
    }]);
    assert.deepEqual(rich.extractRange.pagesRead,[4,5]);
    ok('stub: extract(对象页范围) 保留 index/title，只解析并合并页 4-5');

    assert.ok(rich.extractEmptyList.ok,rich.extractEmptyList.error);
    assert.deepEqual(rich.extractEmptyList.value,{sections:[]});
    assert.deepEqual(rich.extractEmptyList.pagesRead,[]);
    assert.equal(rich.extractEmptyList.destroyed,1);
    assert.deepEqual(rich.extractUnknownIndex.value,{sections:[]});
    assert.deepEqual(rich.extractUnknownIndex.pagesRead,[]);
    ok('stub: extract([]) 与未知章节索引 → {sections:[]} 且不解析页面，destroy 仍调用');

    assert.ok(rich.extractLimitOk.ok,rich.extractLimitOk.error);
    assert.deepEqual(rich.extractLimitOk.value.sections,[t2]);
    assert.equal(rich.extractLimitFail.ok,false);
    assert.equal(rich.extractLimitFail.error,TOO_MANY_CHARS);
    assert.deepEqual(rich.extractLimitFail.pagesRead,[3,4]);
    ok('stub: extract 的 maxChars 只统计所选页；超限报固定字符文案');

    /* Outline reliability rejections, all reported as reliable:false with a Chinese reason. */
    const baseBad={
      title:'Bad Outline',pages:['One.','Two.','Three.'],
      outline:[{title:'A',dest:'a'},{title:'B',dest:'b'}],
      destinations:{a:[{num:0,gen:0}],b:[{num:1,gen:0}]},
      refIndex:{0:0,1:1}
    };
    const badCases=[
      ['无 outline → 没有可用的大纲目录',{outline:null},/没有可用的大纲目录/],
      ['outline 只有 1 条 → 条目不足',{outline:[{title:'Only',dest:'a'}]},/条目不足/],
      ['outline 标题为空 → 空标题',{outline:[{title:'A',dest:'a'},{title:'   ',dest:'b'}]},/空标题/],
      ['outline 起始页重复 → 重复',{outline:[{title:'A',dest:'a'},{title:'B',dest:'a'}]},/重复/],
      ['outline 起始页倒序 → 未按顺序',{outline:[{title:'A',dest:'b'},{title:'B',dest:'a'}]},/未按顺序/],
      ['outline 起始页越界 → 起始页无效',{outline:[{title:'A',dest:'a'},{title:'B',dest:'b'}],destinations:{a:[{num:0,gen:0}],b:[{num:5,gen:0}]},refIndex:{0:0,5:5}},/起始页无效/],
      ['outline 命名 dest 缺失 → 起始页无效',{outline:[{title:'A',dest:'a'},{title:'B',dest:'missing'}]},/起始页无效/],
      ['getOutline 抛错 → 没有可用的大纲目录',{outline:'throw'},/没有可用的大纲目录/]
    ];
    for(const [label,spec,reason] of badCases){
      const r=await stubRun(Object.assign({},baseBad,spec),[
        {name:'inspect',fn:'inspect'},
        {name:'extract',fn:'extract'}
      ]);
      assert.ok(r.inspect.ok,label+': '+r.inspect.error);
      assert.equal(r.inspect.value.reliable,false,label);
      assert.deepEqual(r.inspect.value.sections,[],label);
      assert.match(r.inspect.value.reason,reason,label);
      assert.deepEqual(r.inspect.pagesRead,[1,2,3],label+': text still extracted before outline check');
      assert.equal(r.inspect.destroyed,1,label);
      assert.ok(r.extract.ok,label);
      assert.deepEqual(r.extract.value,{sections:[]},label+': extract without outline returns no sections');
      assert.equal(r.extract.destroyed,1,label);
      ok('stub: '+label);
    }

    /* Numeric dest page-index fallback (dest[0] is a 0-based number, not a Ref). */
    const numeric=await stubRun({
      title:'Numeric Dest',pages:['A one.','B two.','C three.'],
      outline:[{title:'N One',dest:[0]},{title:'N Two',dest:[2]}],
      destinations:{},refIndex:{}
    },[{name:'inspect',fn:'inspect'}]);
    assert.ok(numeric.inspect.ok,numeric.inspect.error);
    assert.equal(numeric.inspect.value.reliable,true);
    assert.deepEqual(numeric.inspect.value.sections.map(s=>[s.pageStart,s.pageEnd]),[[1,2],[3,3]]);
    ok('stub: 数字 dest 索引回退 → 章节页范围 1-2 / 3-3');

    /* No text at all, limits, password and invalid PDF via stub. */
    const noText=await stubRun({pages:['','',''],outline:null},[{name:'inspect',fn:'inspect'}]);
    assert.equal(noText.inspect.ok,false);
    assert.equal(noText.inspect.error,NO_TEXT);
    assert.equal(noText.inspect.destroyed,1);
    ok('stub: 全部空页 → 扫描件错误文案');

    const tooMany=await stubRun({pages:['A.','B.','C.'],outline:null},[{name:'inspect',fn:'inspect',options:{maxPages:2}}]);
    assert.equal(tooMany.inspect.ok,false);
    assert.equal(tooMany.inspect.error,TOO_MANY_PAGES);
    assert.deepEqual(tooMany.inspect.pagesRead,[],'page limit checked before reading pages');
    assert.equal(tooMany.inspect.destroyed,1);
    ok('stub: maxPages 在解析页面前拦截 → 固定页数文案');

    const charLimit=await stubRun({pages:['Intro one.','Body two here.'],outline:null},[{name:'inspect',fn:'inspect',options:{maxChars:15}}]);
    assert.equal(charLimit.inspect.ok,false);
    assert.equal(charLimit.inspect.error,TOO_MANY_CHARS);
    assert.deepEqual(charLimit.inspect.pagesRead,[1,2]);
    ok('stub: maxChars 超限 → 固定字符文案');

    const password=await stubRun({password:true,pages:[]},[{name:'inspect',fn:'inspect'}]);
    assert.equal(password.inspect.ok,false);
    assert.equal(password.inspect.error,'PDF 有密码保护，请解锁后再导入。');
    assert.equal(password.inspect.destroyed,1);
    ok('stub: PasswordException → 密码保护文案且 destroy 被调用');

    const invalidStub=await stubRun({invalid:true,pages:[]},[{name:'extract',fn:'extract',which:[0]}]);
    assert.equal(invalidStub.extract.ok,false);
    assert.equal(invalidStub.extract.error,generic);
    assert.equal(invalidStub.extract.destroyed,1);
    ok('stub: 非中文解析异常 → 通用失败文案且 destroy 被调用');

    /* ---- Self-loading of vendor/worker.js and vendor/pdf.js, cached once ---- */
    {
      const requests=[];
      const p=await browser.newPage();
      const errs=[];
      p.on('pageerror',e=>errs.push(e.message));
      await p.route('**/*',async route=>{
        const u=new URL(route.request().url());
        if(u.pathname==='/index.html')return route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>'});
        const asset=path.resolve(web,'.'+u.pathname);
        if(!asset.startsWith(web+path.sep)||!fs.existsSync(asset))return route.fulfill({status:404,body:''});
        requests.push(u.pathname);
        return route.fulfill({path:asset});
      });
      await p.goto('https://pdfsplit.test/index.html');
      await p.addScriptTag({path:path.join(web,'pdfsplit.js')});
      const first=await p.evaluate(async b64=>{
        const raw=atob(b64),bytes=new Uint8Array(raw.length);
        for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
        try{const v=await window.PdfSplit.inspect(bytes,{});return {ok:true,reliable:v.reliable,title:v.title}}
        catch(e){return {ok:false,error:e.message}}
      },sampleB64);
      assert.ok(first.ok,first.error);
      assert.equal(first.reliable,false);
      const second=await p.evaluate(async b64=>{
        const raw=atob(b64),bytes=new Uint8Array(raw.length);
        for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
        try{const v=await window.PdfSplit.extract(bytes,[0],{});return {ok:true,sections:v.sections}}
        catch(e){return {ok:false,error:e.message}}
      },outlineB64);
      assert.ok(second.ok,second.error);
      assert.equal(second.sections.length,1);
      assert.equal(second.sections[0].title,'Alpha Article');
      assert.equal(requests.filter(x=>x==='/vendor/worker.js').length,1,'worker.js loaded once across calls');
      assert.equal(requests.filter(x=>x==='/vendor/pdf.js').length,1,'pdf.js loaded once across calls');
      assert.deepEqual(errs,[]);
      ok('模块自加载 vendor/worker.js、vendor/pdf.js（跨调用缓存，各只请求 1 次）');
      await p.addScriptTag({path:path.join(web,'importer.js')});
      const parity=await p.evaluate(async b64=>{
        const raw=atob(b64),bytes=new Uint8Array(raw.length);
        for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
        const parsed=await window.Importer.parse(new File([bytes],'sample.pdf',{type:'application/pdf'}));
        return parsed.text;
      },sampleB64);
      assert.match(parity,/A river runs through the city\.[\s\S]*The bank of the river is green\./);
      ok('sample.pdf: 与 Importer 对照文本存在（A river runs through the city. / The bank of the river is green.）');
      await p.close();
    }

    /* Loader failure message when vendor scripts are missing. */
    {
      const p=await browser.newPage();
      let vendorRequests=0;
      await p.route('**/*',async route=>{
        const u=new URL(route.request().url());
        if(u.pathname==='/index.html')return route.fulfill({contentType:'text/html',body:'<!doctype html><html><head></head><body></body></html>'});
        if(u.pathname.startsWith('/vendor/')){vendorRequests++;return route.abort()}
        return route.fulfill({status:404,body:''});
      });
      await p.goto('https://pdfsplit-novendor.test/index.html');
      await p.addScriptTag({path:path.join(web,'pdfsplit.js')});
      const r=await p.evaluate(async()=>{
        try{await window.PdfSplit.extract(new Uint8Array([1,2,3]),undefined,{});return {ok:true}}
        catch(e){return {ok:false,error:e.message}}
      });
      assert.equal(r.ok,false);
      assert.equal(r.error,'找不到本地 PDF 解析组件。');
      assert.ok(vendorRequests>=1);
      await p.close();
      ok('本地解析组件缺失 → 找不到本地 PDF 解析组件。');
    }

    assert.deepEqual(pageErrors,[],'no uncaught page errors');
    ok('主测试页无未捕获异常');
    console.log(`\nDONE: ${passed-passedBefore} checks passed (total ${passed})`);
  }finally{
    await browser.close();
  }
}
main().catch(e=>{console.error(e);process.exitCode=1});
