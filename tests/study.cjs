'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {create}=require('../web/study.js');
const empty={ms:0,words:0,completed:0,streak:0};
const t=new Date(2026,2,8,12).getTime();
function store(raw=null){
  const data=new Map([['jd.study',raw]]);
  return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,String(value))};
}

{
  const storage=store(),window={localStorage:storage};
  vm.runInNewContext(fs.readFileSync(require.resolve('../web/study.js'),'utf8'),{window});
  const browser=window.JDStudy.create();
  browser.observe('river',[[0,2]],false,t);
  assert.deepEqual(create(storage).summary(t),{ms:0,words:2,completed:0,streak:1});
  Object.defineProperty(window,'localStorage',{get(){throw Error('Access denied')}});
  const fallback=window.JDStudy.create();
  fallback.observe('river',[[0,1]],true,t);
  assert.equal(fallback.summary(t).words,1);
  console.log('PASS browser global and CommonJS share local storage, denied localStorage getter');
}
{
  const storage=store(),study=create(storage);
  assert.deepEqual(study.summary(t),empty);
  const visible=[[8,11],[2,4],[0,3],[4,6]];
  study.observe('river',visible,false,t);
  assert.deepEqual(visible,[[8,11],[2,4],[0,3],[4,6]]);
  assert.equal(study.summary(t).words,9);
  study.observe('river',[[5,9],[1,4]],true,t+1000);
  study.observe('river',[[0,11]],true,t+2000);
  study.observe('river',[],false,t+2000);
  study.observe('stars',[[0,3],[5,6]],true,t+2000);
  assert.deepEqual(study.summary(t+2000),{ms:2000,words:15,completed:2,streak:1});
  const [day]=Object.values(JSON.parse(storage.getItem('jd.study')));
  assert.deepEqual(day.docs.river.ranges,[[0,11]]);
  assert.deepEqual(day.docs.stars.ranges,[[0,3],[5,6]]);
  const restored=create(storage);
  restored.observe('river',[[8,12]],true,t+4000);
  assert.deepEqual(restored.summary(t+4000),{ms:2000,words:16,completed:2,streak:1});
  console.log('PASS disjoint, overlapping, adjacent and repeated ranges, per-document completion, restart');
}
{
  const storage=store(),study=create(storage);
  study.observe('river',[[0,3]],false,t);
  assert.equal(study.summary(t+500).ms,0);
  study.pause(t+750);
  study.pause(t+1750);
  study.observe('river',[[0,3]],false,t+2000);
  study.pause(t+2750);
  assert.deepEqual(create(storage).summary(t+2750),{ms:1500,words:3,completed:0,streak:1});
  study.observe('river',[[3,4]],false,t+3000);
  study.observe('river',[[4,5]],true,t+18001);
  study.observe('river',[],false,t+19001);
  study.pause(t+60000);
  assert.deepEqual(study.summary(t+60000),{ms:2500,words:5,completed:1,streak:1});
  console.log('PASS pause flushes foreground time only, stale observations and stale pauses discard gaps');
}
{
  const storage=store(),study=create(storage);
  const midnight=new Date(2027,0,1).getTime();
  study.observe('river',[[0,5]],true,midnight-1250);
  study.observe('river',[[2,5]],true,midnight+750);
  study.pause(midnight+1000);
  const restored=create(storage);
  assert.deepEqual(restored.summary(midnight-1),{ms:1250,words:5,completed:1,streak:1});
  assert.deepEqual(restored.summary(midnight+1000),{ms:1000,words:3,completed:1,streak:2});
  assert.deepEqual(restored.summary(+new Date(2027,0,2)),{...empty,streak:2});
  const later=+new Date(2027,0,3);
  assert.deepEqual(restored.summary(later),empty);
  restored.observe('river',[[0,5]],true,later);
  assert.equal(restored.summary(later).streak,1);
  const paused=create(null);
  paused.observe('river',[[0,3]],true,midnight-250);
  paused.pause(midnight+250);
  assert.deepEqual(paused.summary(midnight-1),{ms:250,words:3,completed:1,streak:1});
  assert.deepEqual(paused.summary(midnight+250),{ms:250,words:0,completed:0,streak:2});
  console.log('PASS local midnight and year rollover split, daily deduplication, streak expiry');
}
{
  const study=create(null);
  for(const d of [7,8,9])study.observe('stars',[[1,2]],false,+new Date(2026,2,d,12));
  assert.deepEqual(study.summary(+new Date(2026,2,9,12)),{ms:0,words:1,completed:0,streak:3});
  const exact=create(null);
  exact.observe('stars',[[0,1]],false,0);
  exact.pause(15000);
  assert.equal(exact.summary(15000).ms,15000);
  console.log('PASS calendar streak across DST dates, timestamp zero and timeout boundary');
}
{
  const storage=store(),study=create(storage);
  const date=days=>+new Date(2026,2,10-days,12);
  for(const days of [30,29,7,6,1,0,-1]){
    const now=date(days);
    study.observe('repeat',[[0,days+2]],true,now);
    study.observe('repeat',[[0,days+2]],true,now+1000);
    study.pause(now+2000);
  }
  const restored=create(storage),today=date(0);
  assert.deepEqual(restored.summary(today),{ms:2000,words:2,completed:1,streak:2});
  assert.deepEqual(restored.summary(today,7),{ms:6000,words:13,completed:3,streak:2});
  assert.deepEqual(restored.summary(today,30),{ms:10000,words:53,completed:5,streak:2});
  assert.deepEqual(restored.summary(today,Infinity),restored.summary(today));
  assert.deepEqual(restored.summary(date(31),30),empty);
  assert.deepEqual(restored.summary(date(-3),7),{ms:6000,words:6,completed:3,streak:0});
  console.log('PASS inclusive 7/30 local dates, missing days, per-day deduplication, no future records, independent streak');
}
{
  let full=false;
  const data=new Map();
  const storage={getItem:key=>data.get(key)??null,setItem:(key,value)=>{if(full)throw Error('QuotaExceededError');data.set(key,String(value))}};
  const study=create(storage);
  assert.equal(study.ok(),true);
  assert.equal(study.observe('river',[[0,2]],false,t),true);
  full=true;
  assert.equal(study.observe('river',[[2,4]],false,t+1000),false);
  assert.equal(study.ok(),false);
  assert.equal(study.pause(t+2000),false);
  assert.equal(study.ok(),false);
  full=false;
  assert.equal(study.observe('river',[[4,5]],false,t+3000),true);
  assert.equal(study.ok(),true);
  assert.equal(create(storage).summary(t+1000).words,5);
  console.log('PASS save reports quota failures and recovers on the next successful write');
}
{
  const fail=()=>{throw Error('Storage unavailable')};
  for(const storage of [null,store('{'),store('null'),store('[]'),{getItem:fail,setItem:fail},{getItem:()=>null,setItem:fail}]){
    const study=create(storage);
    assert.deepEqual(study.summary(t),empty);
    study.observe('__proto__',[[0,2]],true,t);
    study.pause(t+1000);
    assert.deepEqual(study.summary(t+1000),{ms:1000,words:2,completed:1,streak:1});
  }
  const storage=store();
  create(storage).observe('river',[[0,2]],false,t);
  const raw=JSON.parse(storage.getItem('jd.study')),[day]=Object.values(raw);
  day.ms=-4;
  day.docs.bad={ranges:[null,[4,4],[-3,1],[4.5,6],['2',4],[2,3,4],[7,1]],done:'true'};
  day.docs.other=null;
  const study=create(store(JSON.stringify(raw)));
  assert.deepEqual(study.summary(t),{ms:0,words:2,completed:0,streak:1});
  study.observe('constructor',[[0,1],null,[3,2]],true,t);
  assert.deepEqual(study.summary(t),{ms:0,words:3,completed:1,streak:1});
  console.log('PASS missing, corrupt, denied and full storage, invalid ranges and special document IDs');
}
