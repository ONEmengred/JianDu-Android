'use strict';
// The native WebView serves these two endpoints on its own origin. Remote markup
// stays inside inert templates. Only normalized strings ever leave this module.
const Nasa = (()=>{
  const clean = text => (text || '').replace(/\s+/gu,' ').trim();
  const textOf = node => clean(node?.textContent);
  // Keep the IDs and article paths in sync with NasaClient. Each publication has
  // a single URL spelling in the catalog, clipboard, queue and offline shelf.
  const sources=[
    {id:'nasa',focus:'太空探索、地球科学与航空技术',name:'NASA',topic:'科技',path:/^https:\/\/(?:www|science)\.nasa\.gov\/[a-z0-9_~-][a-z0-9._~/-]*$/i,slash:true},
    {id:'owid',focus:'用数据解读经济、健康与社会变化',name:'Our World in Data',topic:'社会',path:/^https:\/\/ourworldindata\.org\/[a-z0-9]+(?:-[a-z0-9]+)+\/?$/},
    {id:'mit',focus:'科研发现、工程技术与校园故事',name:'MIT News',topic:'科技',path:/^https:\/\/news\.mit\.edu\/\d{4}\/[a-zA-Z0-9][a-zA-Z0-9_-]*\/?$/},
    {id:'jstor',focus:'从学术研究看历史、文化与日常生活',name:'JSTOR Daily',topic:'人文',path:/^https:\/\/daily\.jstor\.org\/[a-z0-9]+(?:-[a-z0-9]+)+\/?$/,slash:true},
    {id:'loc',focus:'通过馆藏探索文学、艺术与历史',name:'国会图书馆文化',topic:'人文',path:/^https:\/\/blogs\.loc\.gov\/loc\/\d{4}\/(?:0[1-9]|1[0-2])\/[a-z0-9][a-z0-9-]*\/?$/,slash:true},
    {id:'teachers',focus:'把史料、地图与照片带进课堂',name:'国会图书馆教学',topic:'教育',path:/^https:\/\/blogs\.loc\.gov\/teachers\/\d{4}\/(?:0[1-9]|1[0-2])\/[a-z0-9][a-z0-9-]*\/?$/,slash:true}
  ];
  const publication=url=>sources.find(s=>s.path.test(url));
  const source=url=>publication(url)?.name||'';
  function permalink(value) {
    const s=String(value||'').trim();
    if(s.length>2048||/\s/.test(s))return '';
    const address=s.split(/[?#]/)[0],site=publication(address);
    if(!site)return '';
    if(site.id==='nasa' && /\/(?:\.|\/)|^\/(?:wp-|(?:feed|search|tag|category|author)(?:\/|$))/i.test(address.slice(address.indexOf('/',8))))return '';
    const u=new URL(address);
    return u.origin+u.pathname.replace(/\/$/,'')+(site.slash?'/':'');
  }
  function fromText(value){
    const links=String(value||'').slice(0,8192).match(/https:\/\/[^\s<>“”"'，。！？、）】]+/gi)||[];
    for(const link of links){
      const url=permalink(link.replace(/[.,!?;:)\]]+$/,''));
      if(url)return url;
    }
    return '';
  }
  // Prefer the publisher's subject tags and title over incidental words in the article.
  function category(subject,publisher){
    if(/\b(econom(?:y|ics?|ic)|markets?|trade|business|jobs?|finance|financial|funding|budget|development aid|prices?|spending)\b/i.test(subject))return '经济';
    if(/\b(education|teaching|learning|teachers?|students?|schools?|classrooms?|stem)\b/i.test(subject))return '教育';
    if(/\b(history|historical|culture|cultural|arts?|literature|poetry|museums?|biography|music)\b/i.test(subject))return '人文';
    if(/\b(cities|society|social|health|population|communities|community|housing|inequality|poverty|migration)\b/i.test(subject))return '社会';
    if(/\b(science|technology|energy|ai|climate|space|computing)\b/i.test(subject))return '科技';
    return sources.find(s=>s.name===publisher)?.topic||'社会';
  }
  // Use the same English tokens and thresholds for every source, including local texts.
  function metrics(text){
    const tokens=text.match(/[a-z]+(?:['’][a-z]+)*/ig)||[],n=tokens.length;
    if(!n)return {};
    const sentences=Math.max(1,(text.match(/[.!?]+(?=\s|$)/g)||[]).length);
    const score=n/sentences+40*tokens.filter(w=>w.length>=7).length/n;
    const level=1+[13,18,24,31].filter(limit=>score>=limit).length;
    return {n,level};
  }
  function shorten(text,limit){
    if(text.length<=limit)return text;
    const clipped=text.slice(0,limit-1);
    return clipped.replace(/\s+\S*$/,'').replace(/[….,;:]+$/,'')+'…';
  }
  function introduction(row){
    const summary=[row.intro,row.summary].map(clean).find(t=>t&&t!==row.title&&t!==row.zh);
    const lines=summary?[]:(row.text||'').slice(0,4096).split(/\n+/).map(clean).filter(t=>t&&t!==row.title&&t!==row.zh);
    const lead=summary||lines.find(t=>t.length>=48&&!/^[—–-]?\s*(?:this (?:is a guest )?post (?:is )?by|by |image credit)/i.test(t))||lines[0];
    if(!lead){
      // A title-only feed provides no article excerpt. Identify the available clues explicitly.
      const focus=publication(row.url)?.focus||row.topic||'本地文档';
      const terms=(row.title||'').match(/[a-z][a-z'-]{3,}/gi)?.filter(t=>!/^(?:what|when|where|which|with|that|from|this|about|have|into|your|their|will|than|more|they|does|there)$/i.test(t));
      return shorten(focus+(terms?.length?' · 标题关键词 '+terms.slice(0,4).join('、'):''),160);
    }
    // Keep a complete opening sentence when possible, and cap very long publisher blurbs.
    const first=lead.match(/^.{42,159}?[.!?。！？][”’"]?(?=\s|$)/u)?.[0];
    return shorten(first||lead,160);
  }
  function catalogStats(row){
    if(Number.isInteger(row.n) && row.n>0 && Number.isInteger(row.level) && row.level>=1 && row.level<=5)return {n:row.n,level:row.level,estimated:false};
    // A summary can inform difficulty, never a full word count or reading time.
    const level=metrics(row.summary||'').level||metrics(row.title||'').level;
    return {level,estimated:true};
  }
  function fragment(markup){
    const template=document.createElement('template');template.innerHTML=markup;
    const root=template.content;
    root.querySelectorAll('script,style,noscript,svg,math,iframe,form,object,button,template,[hidden],[aria-hidden=true]').forEach(n=>n.remove());
    for(const br of root.querySelectorAll('br'))br.replaceWith('\n');
    return root;
  }
  function excerpt(description,root,title){
    const desc=fragment(description);
    let summary=textOf(desc.querySelector('p')||desc);
    if(summary.startsWith(title+' '))summary=summary.slice(title.length).trim();
    // Some NASA feeds put the site menu in the description. Use a paragraph
    // already in the feed, without fetching or caching the page.
    if(!summary || summary===title || /^(?:APOD Science|BEGINNER[’']S GUIDE TO AERONAUTICS|The post )/i.test(summary)){
      const first=root?.querySelector('.media-detail-hero__description') ||
        [...(root?.querySelectorAll('p')||[])].find(p=>textOf(p).length>40 && !p.closest('nav,header,footer,aside,figure,.daily_email_signup,.j-icon'));
      summary=textOf(first).replace(/^Explanation:\s*/i,'');
    }
    return shorten(summary.replace(/\s*\[…\]$/,'…'),360);
  }
  function catalog(xml,id='nasa'){
    const error=new Error('目录内容无法解析，请稍后刷新。');
    const site=sources.find(s=>s.id===id),atom=id==='owid';
    if(!site || !xml || xml.length>4194304 || /<!DOCTYPE|<!ENTITY/i.test(xml))throw error;
    const doc=new DOMParser().parseFromString(xml,'application/xml');
    if(doc.querySelector('parsererror'))throw error;
    const rows=[],seen=new Set();
    for(const item of doc.querySelectorAll(atom?'feed > entry':'channel > item')){
      const field=name=>item.getElementsByTagNameNS('*',name)[0]?.textContent||'';
      const link=atom?item.querySelector('link[rel="alternate"],link:not([rel])')?.getAttribute('href'):field('link');
      const url=permalink(link);
      if(!url || publication(url)!==site || seen.has(url) || (atom&&url.includes('/were-hiring-')))continue;
      const title=textOf(fragment(field('title'))).slice(0,220);
      if(!title)continue;
      const encoded=field('encoded'),root=encoded?fragment(encoded):null;
      const summary=excerpt(field(atom?'summary':'description'),root,title);
      const date=Date.parse(atom?field('published')||field('updated'):field('pubDate'))||0;
      const tags=Array.from(item.getElementsByTagName('category'),textOf).join(' ');
      const topic=category(title+' '+tags,site.name);
      // Keep only metrics from an attached body. Never store the body on refresh.
      const body=root&&extract(id==='nasa'?nasaBody(root)||root:root,title,id);
      const text=body&&complete(body.prose)?body.text:'';
      const stats=text?metrics(text):{};
      // 0.5.0：目录里附带的完整正文也能直接用新难度算法，卡片不再回退旧公式。
      const diff=text&&typeof Difficulty!=='undefined'&&Difficulty.isReady()?Difficulty.analyze(text):null;
      const row={url,title,summary,date,source:site.name,topic,...stats,...(diff?{diff:{level:diff.level,score:diff.score,estimated:!!diff.estimated,dims:diff.dims}}:{})};
      seen.add(url);rows.push({...row,...catalogStats(row)});
      if(rows.length===40)break;
    }
    if(!rows.length)throw error;
    return rows;
  }
  function nasaBody(section){
    // APOD repeats a site introduction above every explanation on the website.
    const explanation=section.querySelector('.media-detail-hero__description');
    if(/^Explanation:/i.test(textOf(explanation)))return explanation;
    return section.querySelector('.entry-content, .wp-block-post-content, [itemprop="articleBody"], .article-body')
      ||section.querySelector('.usa-article-content')||explanation;
  }
  function articleBody(main,id){
    if(id==='mit')return main.querySelector('.news-article--content--body--inner');
    if(id==='owid')return main.querySelector('article.centered-article-container p.article-block__text')?.closest('article');
    if(id!=='nasa')return main.querySelector('article .entry-content');
    const section=main.querySelector('article')||main;
    if(section!==main && !section.querySelector('h1') && main.querySelectorAll('article').length>1)return null;
    return nasaBody(section)||(section.matches?.('article') && section);
  }
  function complete(prose){
    return prose.length>=250 && (prose.match(/[a-z]+/ig)||[]).length>=40 && !/(?:\[?…\]?|\.\.\.)\s*$/.test(prose);
  }
  function article(html,address){
    const error=new Error('没有提取到完整正文，未保存。可查看原文或稍后重试。');
    const link=permalink(address),site=publication(link);
    if(!html || html.length>4194304 || !site)throw error;
    // HTML parsing silently repairs truncated tags, including the end of an article.
    if((/<html\b/i.test(html)&&!/<\/html\s*>/i.test(html)) ||
       (/<article\b/i.test(html)&&!/<\/article\s*>/i.test(html)))throw error;
    const root=fragment(html),main=root.querySelector('main')||root;
    const body=articleBody(main,site.id);
    if(!body)throw error;
    const heading=body.closest('article')?.querySelector('h1')||main.querySelector('h1')||root.querySelector('h1');
    const title=textOf(heading)||clean(root.querySelector('meta[property="og:title"]')?.content);
    if(!title || /^(?:page not found|404\b|access denied|search results|just a moment)/i.test(title))throw error;
    const url=permalink(root.querySelector('link[rel="canonical"]')?.getAttribute('href'))||link;
    if(publication(url)!==site)throw error;
    const date=Date.parse(root.querySelector('meta[property="article:published_time"]')?.content||main.querySelector('time[datetime]')?.dateTime)||0;
    const {text,prose}=extract(body,title,site.id);
    if(!complete(prose))throw error;
    if(text.length>650000)throw new Error('正文超过 65 万字符，未保存。');
    return {url,title:title.slice(0,220),text,date,topic:category(title,site.name),source:site.name,...metrics(text),kind:'下载',art:site.id==='nasa'?'stars':'paper',full:true};
  }
  function extract(body,title,id){
    body.querySelectorAll('nav,aside,header,footer,figure,figcaption,.article-meta-item,.article-header,.hds-share,.hds-caption,.wp-block-nasa-blocks-related-link,.related-posts,.wp-block-query,.wp-block-buttons,[role="navigation"],.social-share,.read-more,.daily_email_signup,.j-icon,.wp-caption,.comments-area,#comments').forEach(n=>n.remove());
    if(id==='nasa')body.querySelectorAll('.hds-related-articles,.hds-topic-cards,.wp-block-nasa-blocks-credits-and-details,.wp-block-nasa-blocks-secondary-navigation,.wp-block-smd-block-next-prev').forEach(n=>n.remove());
    const blocks=id==='owid'?body.querySelectorAll('p.article-block__text,.article-block__heading,.article-block__list li')
      :body.matches?.('p')?[body]:body.querySelectorAll('p,h2,h3,h4,h5,h6,li,blockquote,pre');
    const lines=[];let prose='';
    for(const block of blocks){
      if(block.matches('li,blockquote') && block.querySelector('p,li'))continue;
      const line=textOf(block).replace(/\s+Tomorrow[’']s picture:.*$/i,'');
      if(!line || line===title || line===lines.at(-1) || /^(?:\d+ min read|image credit[s]?:|last updated:|share this (?:page|article)|(?:back|return) to top|beginner[’']s guide to aeronautics$|keep exploring|related links|read more$|subscribe\b|the post .+ appeared first on )/i.test(line))continue;
      if(block.querySelector('a') && textOf(block.querySelector('a'))===line && line.length<90)continue;
      lines.push(line);
      if(block.matches('p,li,blockquote'))prose+=' '+line;
    }
    return {text:lines.join('\n\n'),prose};
  }
  async function request(url,id){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),25000);
    try{
      const response=await fetch(url?'/api/article?url='+encodeURIComponent(url):'/api/feed?source='+encodeURIComponent(id),{
        credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:controller.signal
      });
      if(!response.ok)throw new Error();
      return {raw:await response.text(),source:permalink(response.headers.get('X-Article-URL'))||url};
    }catch{
      throw new Error(url?'暂时无法下载正文，请检查网络或文章链接。':'暂时无法刷新目录，请检查网络后重试。');
    }finally{clearTimeout(timer)}
  }
  async function loadArticle(url){
    const link=permalink(url);
    if(!link)throw new Error('请使用支持的公开英文文章链接。');
    const {raw,source}=await request(link);
    return article(raw,source);
  }
  async function loadCatalog(id='nasa'){return catalog((await request(null,id)).raw,id)}
  return {sources,catalog,article,permalink,fromText,source,category,metrics,catalogStats,introduction,loadArticle,loadCatalog};
})();
