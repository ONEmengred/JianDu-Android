'use strict';
// Synthetic feeds keep the six-source regression suite fully offline.
const assert=require('node:assert/strict');
const path=require('node:path');
const {launch}=require('./imports.cjs');
const origin='https://appassets.androidplatform.net';
const sites=[
  ['nasa','NASA','https://science.nasa.gov/missions/moon/','Moon rocks'],
  ['owid','Our World in Data','https://ourworldindata.org/global-price-changes','Food prices'],
  ['mit','MIT News','https://news.mit.edu/2026/robot-design-0401','Robot design'],
  ['jstor','JSTOR Daily','https://daily.jstor.org/ancient-maps/','Ancient maps'],
  ['loc','国会图书馆文化','https://blogs.loc.gov/loc/2026/03/vinyl-records/','Vinyl records'],
  ['teachers','国会图书馆教学','https://blogs.loc.gov/teachers/2026/04/a-day-at-school/','School days']
];
const lead='A child sees a tree by the road. She sits in the shade. The path goes up the hill.';
const text=Array(5).fill(lead).join(' ');
const summary='Researchers investigate complicated environmental relationships across generations.';
const intro=title=>`${title} in context. ${summary}`;
function feed([id,,url,title],version){
  const name=title+' '+version;
  if(id==='owid')return `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>${name}</title><link rel="alternate" href="${url}/"/><summary type="html">&lt;p&gt;${intro(title)}&lt;/p&gt;</summary></entry></feed>`;
  return `<rss xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel><item><title>${name}</title><link>${url}?ref=test</link><description><![CDATA[<p>${intro(title)}</p>]]></description><content:encoded><![CDATA[<p>${text}</p>]]></content:encoded></item></channel></rss>`;
}
function html([id,,url,title]){
  const content=id==='owid'?`<p class="article-block__text">${text}</p>`:`<div class="${id==='mit'?'news-article--content--body--inner':'entry-content'}"><p>${text}</p><aside>Related links</aside></div>`;
  return `<html><head><link rel="canonical" href="${url}"></head><body><main><article class="centered-article-container"><h1>${title}</h1>${content}</article></main></body></html>`;
}
async function run(){
  const browser=await launch();
  try{
    const page=await browser.newPage({viewport:{width:320,height:640},isMobile:true,hasTouch:true,locale:'zh-CN'});
    page.setDefaultTimeout(6000);
    const calls=[],errors=[];
    let version=1,down='',offline=false;
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',async route=>{
      const u=new URL(route.request().url());
      if(u.origin!==origin){errors.push(u.href);return route.abort()}
      if(!u.pathname.startsWith('/api/'))return route.fulfill({path:path.join('web',u.pathname)});
      const id=u.searchParams.get('source'),url=u.searchParams.get('url');
      calls.push(id||url);
      const site=sites.find(s=>s[0]===id||s[2]===url);
      if(!site||offline||id===down)return route.fulfill({status:502});
      return route.fulfill({contentType:'text/plain',body:id?feed(site,version):html(site)});
    });
    const click=(name,val,root='')=>page.locator(`${root} [data-do="${name}"]${val?`[data-v="${val}"]`:''}`).first().click();
    const tab=v=>click('tab',v,'#nav');
    const open=async()=>{await page.goto(origin+'/index.html');await page.waitForSelector('.hero')};
    const source=name=>page.selectOption('#discoverSource',name);
    const noOverflow=async()=>assert.equal(await page.locator('#shelf').evaluate(s=>s.scrollWidth>s.clientWidth+1),false);
    const cards=async selector=>page.locator(selector).evaluateAll(nodes=>nodes.map(node=>{
      const get=s=>node.querySelector(s)?.textContent;
      return {title:get('.title')||get('h2'),intro:get('.intro'),level:get('.difficulty .stars'),label:get('.difficulty'),words:get('.meta:not(.difficulty)')};
    }));
    const checkCards=async(selector,count)=>{
      const data=await cards(selector);assert.equal(data.length,count);
      for(const c of data){
        assert.ok(c.intro&&c.intro!==c.title&&c.intro.length<=160,JSON.stringify(c));
        assert.match(c.level,/^★[★☆]{4}$/);assert.match(c.label,/简单|较易|适中|较难|有挑战/);
      }
      await noOverflow();return data;
    };
    await open();await checkCards('.hero,.story',3);
    assert.deepEqual(await page.evaluate(()=>[12,13,17,18,23,24,30,31].map(n=>Nasa.metrics('cat '.repeat(n)+'.').level)),[1,2,2,3,3,4,4,5]);
    assert.equal(await page.evaluate(()=>Nasa.metrics('animals run.').level),3);
    const titleOnly=await page.evaluate(()=>{
      const [row]=Nasa.catalog('<rss><channel><item><title>Moon rocks</title><link>https://science.nasa.gov/missions/moon/</link></item></channel></rss>');
      return [Nasa.introduction(row),row.estimated,row.level,row.n??null,Nasa.introduction({summary:'A'.repeat(159)+'.”'}).length];
    });
    assert.match(titleOnly[0],/Moon、rocks/);assert.deepEqual(titleOnly.slice(1),[true,1,null,160]);
    await page.evaluate(([,,url])=>{
      localStorage.setItem('jd.catalog',JSON.stringify({fetched:1000,rows:[{url,title:'Old sky notes',summary:'We can see the stars.'}]}));
      return new Promise((resolve,reject)=>{
        const q=indexedDB.open('jiandu-library',1);
        q.onsuccess=()=>{
          const db=q.result,tx=db.transaction('docs','readwrite'),store=tx.objectStore('docs');
          store.put({id:'previous',url:'https://www.nasa.gov/old/',kind:'更新',topic:'科技',title:'Old news',text:'A map shows a lake near the old town. The road is still there.',added:1});
          const {intro,...old}=editions[0];store.put({...old,id:'bilingual-old',full:true,kind:'下载',added:2,level:1});
          tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error);
        };
      });
    },sites[0]);
    await open();await click('filter','下载');
    const [bilingual,old]=await checkCards('.story',2);
    assert.equal(bilingual.intro,await page.evaluate(()=>editions[0].intro));
    assert.match(old.intro,/A map/);assert.match(old.label,/预估/);
    await tab('discover');const initial=await checkCards('.discoverCard',6);
    assert.match(initial[0].label,/预估/);assert.equal(initial[1].level,bilingual.level);
    assert.deepEqual(calls,[]);assert.deepEqual(await page.locator('#discoverSource option').allTextContents(),['文章来源',...sites.map(s=>s[1]),'笺读双语']);
    await click('discoverRefresh');await page.getByText('Moon rocks 1',{exact:true}).waitFor();
    assert.deepEqual(calls.slice().sort(),sites.map(s=>s[0]).sort());
    const full=await checkCards('.discoverCard',11);
    for(const [i,[id,,,title]] of sites.entries()){
      assert.equal(full[i].intro,intro(title));
      if(id==='owid'){
        // 11 words in two sentences, seven long words. Score 30.95, just below five stars.
        assert.match(full[i].words,/下载后统计/);assert.match(full[i].label,/预估/);assert.equal(full[i].level,'★★★★☆');
      }else{assert.equal(full[i].level,'★☆☆☆☆');assert.doesNotMatch(full[i].label,/预估/)}
    }
    assert.ok(!await page.evaluate(()=>JSON.parse(localStorage.getItem('jd.catalog')).rows.some(r=>r.text)));
    console.log('PASS six feeds, legacy catalog and documents, card previews, difficulty thresholds and estimated labels');
    await source('MIT News');version=2;await click('discoverRefresh');await page.getByText('Robot design 2',{exact:true}).waitFor();
    assert.deepEqual(calls.slice(6),['mit']);await source('');assert.equal((await checkCards('.discoverCard',11))[3].title,'Ancient maps 1');
    down='jstor';await click('discoverRefresh');await page.getByText(/JSTOR Daily 刷新失败/).waitFor();
    const merged=await checkCards('.discoverCard',11);
    assert.equal(merged[3].title,'Ancient maps 1');assert.equal(merged[0].title,'Moon rocks 2');
    await source('Our World in Data');await page.selectOption('#discoverLevel','4');await click('discoverTopic','经济');
    await page.fill('#discoverQ','environmental');await checkCards('.discoverCard',1);
    await page.fill('#discoverQ','');await click('discoverTopic','全部');await page.selectOption('#discoverLevel','');await source('');
    console.log('PASS single-source and partial refresh, retained catalogs, combined difficulty, topic and summary filters');
    await click('discoverPick');
    for(const [,,url] of sites)await click('discoverSelect',url);
    await click('discoverBatch');await page.waitForFunction(()=>localStorage.getItem('jd.pendingArticles')==='[]');
    assert.deepEqual(calls.slice(13),sites.map(s=>s[2]));
    const refreshed=await checkCards('.discoverCard',11);
    assert.equal(refreshed[1].level,'★☆☆☆☆');assert.doesNotMatch(refreshed[1].label,/预估/);assert.match(refreshed[1].words,/约 \d+ 词/);
    const before=calls.length;offline=true;await open();await tab('discover');await source('Our World in Data');
    assert.equal((await checkCards('.discoverCard',1))[0].level,'★☆☆☆☆');
    await tab('home');await click('filter','下载');await checkCards('.story',8);
    for(const [id,name,url,title] of sites){
      const article=page.locator('.story').filter({has:page.getByText(title,{exact:true})});
      assert.equal(await article.locator('.intro').textContent(),intro(title),id);
      assert.equal(await article.locator('.difficulty .stars').textContent(),'★☆☆☆☆');
      await article.click();assert.ok((await page.innerText('#flow .topic')).includes(name));
      assert.equal(await page.textContent('#flow p[data-p]'),text);await click('back');
      await page.evaluate(link=>window.jianduShare(link+'?via=test'),url);await page.waitForSelector('#sheet [data-do="read"]');await click('close');
    }
    await tab('history');await checkCards('.story',6);await tab('home');
    // Returning to the shelf preserves the Downloads filter. The hero is on All.
    assert.equal(await page.locator('.pill.on').textContent(),'下载');
    await click('filter','全部');const [hero]=await checkCards('.hero',1);
    assert.equal(hero.title,sites.at(-1)[3]);assert.equal(hero.intro,intro(hero.title));
    await page.setViewportSize({width:1100,height:810});await tab('discover');await source('');await checkCards('.discoverCard',11);
    assert.equal(calls.length,before);assert.deepEqual(errors,[]);
    console.log('PASS six offline downloads through restart, full-text recalculation, shelf, history, hero and share deduplication');
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
