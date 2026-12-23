'use strict';
(()=>{
  const KEY='jd.study', MAX_GAP=15000;
  const periods=Object.freeze([1,7,30]);
  // Consecutive local calendar dates are one apart even across a DST transition.
  function dayNumber(now){
    const d=new Date(now);
    return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
  }
  const validTime=t=>Number.isSafeInteger(t)&&Number.isFinite(new Date(t).getTime());
  const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  const validRange=r=>Array.isArray(r)&&r.length===2&&Number.isSafeInteger(r[0])&&
    Number.isSafeInteger(r[1])&&r[0]>=0&&r[0]<r[1];

  function merge(seen,ranges){
    if(!Array.isArray(ranges)||!ranges.length)return seen;
    const sorted=seen.concat(ranges.filter(validRange)).sort((a,b)=>a[0]-b[0]);
    const result=[];
    for(const [start,end] of sorted){
      const tail=result[result.length-1];
      if(tail&&start<=tail[1])tail[1]=Math.max(tail[1],end);
      else result.push([start,end]);
    }
    return result;
  }

  function create(storage){
    const days=Object.create(null);
    // A new instance must never bill the interval since the previous session.
    let last=null;
    function day(n){return days[n]??={ms:0,docs:Object.create(null)}}
    function addDocument(n,id,ranges,done){
      const old=days[n]?.docs[id];
      const merged=merge(old?.ranges||[],ranges);
      const completed=old?.done===true||done===true;
      if(merged.length||completed)day(n).docs[id]={ranges:merged,done:completed};
    }

    let saved;
    try{
      if(storage===undefined&&typeof window!=='undefined')storage=window.localStorage;
      saved=JSON.parse(storage?.getItem(KEY)??'null');
    }catch{} // Storage may be unavailable, or its contents damaged.
    if(record(saved))for(const [n,row] of Object.entries(saved)){
      if(!Number.isSafeInteger(+n)||String(+n)!==n||!record(row))continue;
      if(Number.isSafeInteger(row.ms)&&row.ms>0)day(n).ms=row.ms;
      if(record(row.docs))for(const [id,doc] of Object.entries(row.docs)){
        if(id&&record(doc))addDocument(n,id,doc.ranges,doc.done);
      }
    }
    let lastSave=true;
    function save(){
      try{storage?.setItem(KEY,JSON.stringify(days));lastSave=true}
      catch{lastSave=false} // Keep this session usable on quota errors.
      return lastSave;
    }

    function settle(now){
      if(last===null||now<=last||now-last>MAX_GAP)return;
      // A valid heartbeat can cross at most one local midnight.
      const midnight=new Date(now).setHours(0,0,0,0);
      if(last<midnight)day(dayNumber(last)).ms+=midnight-last;
      const elapsed=now-Math.max(last,midnight);
      if(elapsed>0)day(dayNumber(now)).ms+=elapsed;
    }
    function observe(docId,ranges,done,now=Date.now()){
      const validId=typeof docId==='string'?docId.length>0:Number.isSafeInteger(docId);
      if(!validTime(now)||!validId){last=null;return false}
      settle(now);
      last=now;
      addDocument(dayNumber(now),docId,ranges,done);
      return save();
    }
    function pause(now=Date.now()){
      if(last===null)return true;
      if(validTime(now))settle(now);
      last=null;
      return save();
    }
    function summary(now=Date.now(),period=1){
      const n=dayNumber(now),count=periods.includes(period)?period:1;
      let ms=0,words=0,completed=0,streak=0;
      // Sum daily records, including today. Ordinals avoid 23/25-hour DST days.
      for(let i=n;i>n-count;i--){
        const row=days[i];if(!row)continue;
        ms+=row.ms;
        for(const doc of Object.values(row.docs)){
          for(const [start,end] of doc.ranges)words+=end-start;
          if(doc.done)completed++;
        }
      }
      // Today's streak is still open until the next midnight.
      for(let i=days[n]?n:n-1;days[i];i--)streak++;
      return {ms,words,completed,streak};
    }
    return {observe,pause,summary,ok:()=>lastSave};
  }

  const api={create,periods};
  if(typeof window!=='undefined')window.JDStudy=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})();
