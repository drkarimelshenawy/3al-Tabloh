'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {normalize,normalizeHistory,createSession}=require('../cockpit/automation-center.js');
const {assistantSuggestions,mountAssistant,collect}=require('../intelligence/cockpit-health.js');
const {prepare}=require('../intelligence/support-report.js');
const {routeEvidence,interruptedTripState}=require('../assets/trip-session.js');
test('local assistant derives bounded suggestions only from compatible observed statuses',()=>{
 const records=[{channel:'gps',state:'degraded',reason:'limited',raw:'SECRET'},{channel:'gps',state:'unknown',reason:'stale'},{channel:'obd',state:'degraded',reason:'disconnected'},{channel:'internet',state:'degraded',reason:'offline'},{channel:'internet',state:'ok',reason:'offline'}];
 assert.deepEqual(assistantSuggestions(records),[{id:'adapter',priority:2},{id:'location',priority:2},{id:'offline',priority:1}]);
 assert.deepEqual(assistantSuggestions([{channel:'gps',state:'ok',reason:'limited'},{channel:'gps',state:'unknown',reason:'not-observed'}]),[]);
 assert.doesNotMatch(JSON.stringify(assistantSuggestions(records)),/SECRET/);
});
test('support report preview requires stationary observation and copy is explicit',async()=>{
 class Node extends EventTarget{
  constructor(){super();this.children=[];this.open=true;this.hidden=false;this.dataset={};this.value='';this.textContent=''}
  append(...x){this.children.push(...x)}
  replaceChildren(...x){this.children=x}
  setAttribute(){}
 }
 const win=new Node(),doc=new Node(),panel=new Node(),copies=[];
 doc.documentElement={lang:'en',dataset:{}};doc.body=new Node();doc.createElement=()=>new Node();win.document=doc;
 win.TablohSupportReport={prepare};win.navigator={clipboard:{writeText:async s=>copies.push(s)}};
 const state=collect();state.network(false);mountAssistant(win,panel,state);
 const [area]=panel.children,[heading,ask,preview,out,report,copy]=area.children;
 preview.onclick();assert.equal(report.hidden,true);assert.equal(copies.length,0);
 function speed(kmh){const e=new Event('tabloh-speed');Object.defineProperty(e,'detail',{value:{source:'gps',kmh,timestamp:Date.now()}});win.dispatchEvent(e)}
 speed(0);preview.onclick();assert.equal(report.hidden,false);assert.match(report.value,/Device offline/);assert.equal(copies.length,0);
 await copy.onclick();assert.equal(copies.length,1);
 speed(20);assert.equal(report.hidden,true);assert.equal(report.value,'');await copy.onclick();assert.equal(copies.length,1);
});
test('automation priorities select higher priority and persisted history is redacted and bounded',async()=>{
 const now=1000000000,base={version:1,enabled:true,retainHistory:true,rules:[{id:'r1',when:'obd.lost',action:'suggest.health',condition:'always',enabled:true,priority:-3},{id:'r2',when:'obd.lost',action:'suggest.health',condition:'always',enabled:true,priority:9}]};
 const config=normalize(base);assert.equal(config.retainHistory,true);assert.equal(config.rules[1].priority,9);
 const s=createSession({clock:()=>now});s.configure(config);await s.observe('obd',{connected:true});
 const rows=await s.observe('obd',{connected:false});assert.equal(rows[0].ruleId,'r2');assert.equal(rows[0].result,'executed');assert.equal(rows[1].result,'conflict');
 const entries=Array.from({length:60},(_,i)=>({...rows[0],at:now-i,private:'secret'}));
 const history=normalizeHistory([...entries,{...rows[0],at:now-8*86400000},{...rows[0],at:now+1},{...rows[0],action:'unsafe'}],now);
 assert.equal(history.length,50);assert.doesNotMatch(JSON.stringify(history),/secret|ruleId|unsafe/);
});
test('route evidence does not connect across missing or invalid samples and does not claim a diagnosis',()=>{
 const row={id:'trip',vehicleId:'car',phase:'finished',startedAt:100000,endedAt:200000,durationMs:100000,points:[{lat:30,lon:31,at:101000},{lat:30.001,lon:31,at:105000},{lat:30.002,lon:31,at:140000},{lat:999,lon:31,at:141000},{lat:30.003,lon:31,at:145000},{lat:30.004,lon:31,at:144000},{lat:30.005,lon:31,at:150000}],routeTruncated:true};
 const result=routeEvidence(row,200000);
 assert.equal(result.valid,5);assert.equal(result.rejected,2);assert.equal(result.gaps,1);assert.equal(result.longestGapMs,35000);assert.equal(result.truncated,true);
 assert.deepEqual(result.segments.map(x=>x.length),[2,1,1,1]);
 assert.equal(routeEvidence({...row,phase:'running'},200000),null);
 assert.equal(interruptedTripState({phase:'paused',id:'a',vehicleId:'b',interrupted:true}),'interrupted');
 assert.equal(interruptedTripState({phase:'running',interrupted:true}),null);
 assert.equal(interruptedTripState({error:'trip-storage-unreadable'}),'unreadable');
});
