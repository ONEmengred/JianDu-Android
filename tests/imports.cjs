const {chromium}=require('playwright-core');
const path=require('node:path'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os');
const {pathToFileURL}=require('node:url');
function chromeCandidates(){
 const home=os.homedir();
 if(process.platform==='win32'){
  const roots=[process.env.PROGRAMFILES||'C:\\Program Files',process.env['PROGRAMFILES(X86)']||'C:\\Program Files (x86)',process.env.LOCALAPPDATA||path.join(home,'AppData','Local')];
  return [...new Set([...roots.map(r=>path.join(r,'Google','Chrome','Application','chrome.exe')),path.join(process.env.LOCALAPPDATA||path.join(home,'AppData','Local'),'Chromium','Application','chrome.exe')])];
 }
 if(process.platform==='darwin'){
  return ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',path.join(home,'Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),'/Applications/Chromium.app/Contents/MacOS/Chromium',path.join(home,'Applications/Chromium.app/Contents/MacOS/Chromium')];
 }
 return ['/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/local/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser','/usr/local/bin/chromium','/snap/bin/chromium'];
}
function findChrome(){
 const env=(process.env.CHROME||'').trim();
 if(env){
  if(fs.existsSync(env))return env;
  throw new Error(`未找到 Chrome：环境变量 CHROME 指向的可执行文件不存在：${env}`);
 }
 const found=chromeCandidates().find(p=>fs.existsSync(p));
 if(found)return found;
 throw new Error('未找到可用的 Chrome/Chromium 浏览器。请设置 CHROME 环境变量指向浏览器可执行文件（例如 Windows：C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe）。已探测：\n'+chromeCandidates().join('\n'));
}
const launch=async()=>chromium.launch({executablePath:findChrome(),headless:true});
const root=path.resolve('tests/imports');
async function run(){
 const browser=await launch();try{
 const page=await browser.newPage();
 page.on('pageerror',err=>console.error(err));page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text())});
 await page.goto(pathToFileURL(path.resolve('web/fixture.html')).href);
 for(const f of ['sample.txt','gbk.txt','sample.pptx','sample.docx','sample.pdf','scan.pdf']){
  await page.setInputFiles('#file',path.join(root,f));
  const data=await page.evaluate(async()=>{try{return await Importer.parse(document.querySelector('#file').files[0])}catch(e){return {error:e.message}}});
  if(f==='scan.pdf')assert.match(data.error,/OCR/);
  else if(f==='gbk.txt')assert.match(data.text,/一条河流经过城市/);
  else {assert.ok(!data.error,data.error);assert.match(data.text,/A river runs through the city\.[\s\S]*The bank of the river is green\./);}
  console.log('PASS',f,data.error||data.text.length);
 }
 }finally{await browser.close()}
}
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1});module.exports={launch,findChrome,chromeCandidates};
