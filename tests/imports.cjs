const {chromium}=require('playwright-core');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const launch=()=>chromium.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const root=path.resolve('tests/imports');
async function run(){
 const browser=await launch();try{
 const page=await browser.newPage();
 page.on('pageerror',err=>console.error(err));page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text())});
 await page.setContent('<h1>A river runs through the city.</h1><section style="break-before:page">The bank of the river is green.</section>');
 await page.pdf({path:path.join(root,'sample.pdf')});
 await page.setContent('<canvas width="400" height="120"></canvas><script>let c=document.querySelector("canvas").getContext("2d"); c.font="26px serif"; c.fillText("Image-only document",12,55)</script>');
 await page.pdf({path:path.join(root,'scan.pdf')});
 await page.goto(pathToFileURL(path.resolve('web/fixture.html')).href);
 for(const f of ['sample.txt','gbk.txt','sample.pptx','sample.docx','sample.pdf','scan.pdf']){
  await page.setInputFiles('#file',path.join(root,f));
  const data=await page.evaluate(async()=>{try{return await Importer.parse(document.querySelector('#file').files[0])}catch(e){return {error:e.message}}});
  if(f==='scan.pdf')assert.match(data.error,/OCR/);
  else if(f==='gbk.txt')assert.match(data.text,/一条河流经过城市/);
  else {assert.ok(!data.error,data.error);assert.match(data.text,/A river runs through the city\.[\s\S]*The bank of the river is green\./);}
  console.log('PASS',f,data.error||data.text.length);
 }
 const local=process.env.FEED_FIXTURE||'.dsh/feed-test.xml';
 if(fs.existsSync(local)){
 const feed=await page.evaluate(raw=>Importer.feed(raw),fs.readFileSync(local,'utf8'));
 assert.ok(feed.length&&feed[0].text.length>250&&feed[0].url.startsWith('https://'));console.log('PASS NASA RSS',feed.length, feed[0].title,feed[0].text.substring(0,120));}
 }finally{await browser.close()}
}
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1});module.exports={launch};
