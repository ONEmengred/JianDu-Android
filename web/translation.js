'use strict';
// A port is transferred only to the packaged page by ReaderActivity. Imported text
// stays in this WebView and the on-device English → Chinese translation engine.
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
  // Split only at sentence/word boundaries where possible. Never truncate a long paragraph.
  async function translate(text,download=false,valid=()=>true){
    const result=[];
    for(let i=0;i<text.length;){
      if(!valid())throw new Error('cancelled');
      let end=Math.min(i+800,text.length);
      if(end<text.length){
        const split=Math.max(...['. ','! ','? '].map(s=>text.lastIndexOf(s,end-1)));
        const space=split>i+250?split:text.lastIndexOf(' ',end-1);
        if(space>i)end=space+1;
        else if(/[\uD800-\uDBFF]/.test(text[end-1]))end--;
      }
      const part=text.slice(i,end).trim();i=end;
      if(part)result.push(await send(part,download));
      download=false;
    }
    if(typeof window!=='undefined')window.dispatchEvent(new Event('translationmodelready'));
    return result.join('');
  }
  return {translate,available:()=>!!port};
})();
