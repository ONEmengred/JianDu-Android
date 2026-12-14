'use strict';
// The native WebView serves these two endpoints on its own origin. Remote markup
// stays inside inert templates. Only normalized strings ever leave this module.
const Nasa = (()=>{
  const clean = text => (text || '').replace(/\s+/gu,' ').trim();
  const textOf = node => clean(node?.textContent);
  function permalink(value) {
    const s=String(value||'').trim();
    if(s.length>2048 || !/^https:\/\/(?:www|science)\.nasa\.gov\/[a-z0-9_~-][a-z0-9._~/-]*(?:[?#][^\s]*)?$/i.test(s))return '';
    if(/\/(?:\.|\/)/.test(s.slice(8).split(/[?#]/)[0]))return '';
    const u=new URL(s);
    if(/^\/(?:wp-|(?:feed|search|tag|category|author)(?:\/|$))/i.test(u.pathname))return '';
    return u.origin+u.pathname.replace(/\/?$/,'/');
  }
  function fromText(value){
    const links=String(value||'').slice(0,8192).match(/https:\/\/[^\s<>“”"'，。！？、）】]+/gi)||[];
    for(const link of links){
      const url=permalink(link.replace(/[.,!?;:)\]]+$/,''));
      if(url)return url;
    }
    return '';
  }
  function fragment(markup){
    const template=document.createElement('template');template.innerHTML=markup;
    const root=template.content;
    root.querySelectorAll('script,style,noscript,svg,math,iframe,form,object,button,template,[hidden],[aria-hidden=true]').forEach(n=>n.remove());
    for(const br of root.querySelectorAll('br'))br.replaceWith('\n');
    return root;
  }
  function excerpt(description,encoded,title){
    let summary=textOf(fragment(description));
    // Some NASA feeds put the site menu in the description. Reuse a short
    // paragraph already in the feed without fetching or caching the page.
    if(encoded && (!summary || /^(?:APOD Science|BEGINNER[’']S GUIDE TO AERONAUTICS)/i.test(summary))){
      const root=fragment(encoded);
      const first=root.querySelector('.media-detail-hero__description') ||
        [...root.querySelectorAll('p.wp-block-paragraph,p')].find(p=>textOf(p).length>75 && !p.closest('nav,header,footer,aside,figure'));
      if(first)summary=textOf(first).replace(/^Explanation:\s*/i,'');
    }
    if(summary.startsWith(title+' '))summary=summary.slice(title.length).trim();
    return summary.length>360?summary.slice(0,360).replace(/\s+\S*$/,'')+'…':summary;
  }
  function catalog(xml){
    const error=new Error('目录内容无法解析，请稍后刷新。');
    if(!xml || xml.length>4194304 || /<!DOCTYPE|<!ENTITY/i.test(xml))throw error;
    const doc=new DOMParser().parseFromString(xml,'application/xml');
    if(doc.querySelector('parsererror'))throw error;
    const rows=[],seen=new Set();
    for(const item of doc.querySelectorAll('channel > item')){
      const field=name=>item.getElementsByTagNameNS('*',name)[0]?.textContent||'';
      const url=permalink(field('link'));
      if(!url || seen.has(url))continue;
      const title=textOf(fragment(field('title'))).slice(0,220);
      if(!title)continue;
      const summary=excerpt(field('description'),field('encoded'),title);
      const date=Date.parse(field('pubDate'))||0;
      seen.add(url);rows.push({url,title,summary,date});
      if(rows.length===40)break;
    }
    if(!rows.length)throw error;
    return rows;
  }
  function article(html,source){
    const error=new Error('没有提取到完整正文，未保存。可查看原文或稍后重试。');
    if(!html || html.length>4194304 || !permalink(source))throw error;
    // HTML parsing silently repairs truncated tags, including the end of an article.
    if((/<html\b/i.test(html)&&!/<\/html\s*>/i.test(html)) ||
       (/<article\b/i.test(html)&&!/<\/article\s*>/i.test(html)))throw error;
    const root=fragment(html);
    const main=root.querySelector('main')||root;
    const section=main.querySelector('article')||main;
    if(section!==main && !section.querySelector('h1') && main.querySelectorAll('article').length>1)throw error;
    const title=textOf(section.querySelector('h1')||main.querySelector('h1'))||clean(root.querySelector('meta[property="og:title"]')?.content);
    const body=section.querySelector('.entry-content, .wp-block-post-content, [itemprop="articleBody"], .article-body')
      ||section.querySelector('.usa-article-content, .media-detail-hero__description')
      ||(section.matches?.('article') && section);
    if(!title || !body || /^(?:page not found|404\b|access denied|search results|just a moment)/i.test(title))throw error;
    const url=permalink(root.querySelector('link[rel="canonical"]')?.getAttribute('href'))||permalink(source);
    const date=Date.parse(root.querySelector('meta[property="article:published_time"]')?.content||section.querySelector('time[datetime]')?.dateTime)||0;
    body.querySelectorAll('nav,aside,header,footer,figure,figcaption,.article-meta-item,.article-header,.hds-share,.hds-caption,.wp-block-nasa-blocks-related-link,.related-posts,.wp-block-query,.wp-block-buttons,[role="navigation"],.social-share,.read-more').forEach(n=>n.remove());
    const blocks=body.matches('p')?[body]:body.querySelectorAll('p,h2,h3,h4,h5,h6,li,blockquote,pre');
    const lines=[];let prose='';
    for(const block of blocks){
      if(block.matches('li,blockquote') && block.querySelector('p,li'))continue;
      const line=textOf(block).replace(/\s+Tomorrow[’']s picture:.*$/i,'');
      if(!line || line===title || line===lines.at(-1) || /^(?:\d+ min read|image credit[s]?:|last updated:|share this (?:page|article)|back to top|keep exploring|related links|read more$)/i.test(line))continue;
      if(block.querySelector('a') && textOf(block.querySelector('a'))===line && line.length<90)continue;
      lines.push(line);
      if(block.matches('p,li,blockquote'))prose+=' '+line;
    }
    const text=lines.join('\n\n');
    if(prose.length<250 || (prose.match(/[a-z]+/ig)||[]).length<40 || /(?:\[?…\]?|\.\.\.)\s*$/.test(prose))throw error;
    if(text.length>650000)throw new Error('正文超过 65 万字符，未保存。');
    return {url,title:title.slice(0,220),text,date,topic:'NASA',kind:'下载',art:'stars',full:true};
  }
  async function request(url){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),25000);
    try{
      const response=await fetch(url?'/api/article?url='+encodeURIComponent(url):'/api/feed',{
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
    if(!link)throw new Error('请使用 NASA 官方文章链接。');
    const {raw,source}=await request(link);
    return article(raw,source);
  }
  return {catalog,article,permalink,fromText,loadArticle,loadCatalog:async()=>catalog((await request()).raw)};
})();
