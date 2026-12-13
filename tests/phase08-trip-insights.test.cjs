'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {statistics}=require('../assets/trip-session.js');
const at=new Date(2026,11,13,12,0).getTime();
const trip=(id,vehicleId,distanceM=10000,durationMs=1800000)=>({id,vehicleId,phase:'finished',startedAt:at-3600000,endedAt:at-1000,locationAt:at-5000,distanceM,durationMs});
const calc=(rows,vehicleId=null,since=0)=>statistics(rows,'day',at,since,{vehicleId});
test('Garage scope filters before deduplication, preserves all-vehicles and does not expose row identifiers',()=>{
 const rows=[trip('same','another-car',25000),trip('same','active-car'),trip('second','active-car',6000),trip('second','active-car')];
 const active=calc(rows,'active-car');
 assert.equal(active.count,2);assert.equal(active.distanceM,16000);
 assert.equal(calc(rows,'missing-car').count,0);
 assert.equal(calc(rows).count,2); // existing history identity remains deduplicated
 assert.doesNotMatch(JSON.stringify(active),/same|active-car/);
});
test('uses distance/time weighted average and reports coverage, not moving speed',()=>{
 const rows=[trip('long','car',20000,1800000),trip('short','car',2000,360000),{...trip('legacy','car'),phase:undefined},trip('bad','car',Infinity,1800000)];
 const result=calc(rows,'car');
 assert.equal(result.speedSamples,2);assert.equal(result.count,4);
 assert.ok(Math.abs(result.recordedAverageKmh-(22000/2160000*3600))<1e-10);
 assert.equal(rows[0].distanceM,20000);
 assert.equal(Object.hasOwn(statistics(rows,'day',at),'speedSamples'),false);
});
test('unfinished records, absent/invalid evidence and periods after reset do not claim a speed',()=>{
 const noEvidence=[{...trip('a','car'),phase:'paused'},trip('b','car',230000,60000),trip('c','car',8000,-1),trip('d','car',8000,7200000),{...trip('e','car'),startedAt:at}];
 assert.equal(calc(noEvidence,'car').recordedAverageKmh,null);
 assert.equal(calc(noEvidence,'car').speedSamples,0);
 assert.equal(calc([trip('z','car')],'car',at-500).count,0);
});
test('zero distance, absent accepted GPS fixes and disabled statistics cannot imply zero speed',()=>{
 const result=calc([trip('zero','car',0,60000),{...trip('no-fix','car'),locationAt:undefined},{...trip('disabled','car'),statistics:false}],'car');
 assert.equal(result.count,3);assert.equal(result.speedSamples,0);assert.equal(result.recordedAverageKmh,null);
});
test('reuses the existing statistics surface and loads the updated script in app and offline',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
 const ui=read('assets/trip-session.js');
 assert.match(ui,/vehicleSelect\.onchange=\(\)=>draw\(\)/);
 assert.match(ui,/vehicleSelect\.value=activeIndex<0\?'all':String\(activeIndex\)/);
 assert.match(ui,/drivingSafety!=='active'/);
 assert.match(ui,/closeTripStatistics\?\.\(\)/);
 for(const p of ['index.html','cockpit/index.html','trips/index.html','sw.js'])
  assert.ok(read(p).includes('trip-session.js?v=6'));
 assert.match(read('sw.js'),new RegExp('-r'+JSON.parse(read('package.json')).cacheRevision+"'"));
});

test('actual dialog defaults to active Garage vehicle and reads after opening only',async()=>{
 const {mountTripStatistics}=require('../assets/trip-session.js');
 class Node extends EventTarget{
  constructor(tag){super();this.tag=tag;this.children=[];this.dataset={};this.textContent='';this.open=false;this.value='';}
  append(...children){this.children.push(...children)}
  replaceChildren(...children){this.children=children}
  setAttribute(){}
  focus(){}
  showModal(){this.open=true}
  close(){this.open=false;this.dispatchEvent(new Event('close'))}
  find(tag){if(this.tag===tag)return this;for(const child of this.children){const match=child.find(tag);if(match)return match;}}
 }
 const doc={hidden:false,body:new Node('body'),createElement:tag=>new Node(tag)};
 const container=new Node('section');let loads=0;
 const loadStats=async()=>{loads++;return{
   partial:false, rows:[trip('active-trip','active',8000),trip('other-trip','other',3000)],
   garage:{active:{id:'active'},vehicles:[{id:'other',make:'Other car'},{id:'active',make:'Active car'}]}}};
 const close=mountTripStatistics(doc,container,true,loadStats,()=>at);
 const launch=container.find('button'),dialog=doc.body.find('dialog'),select=dialog.find('select');
 assert.equal(loads,0);
 doc.body.dataset.drivingSafety='active';await launch.onclick();assert.equal(loads,0);
 doc.body.dataset.drivingSafety='inactive';await launch.onclick();
 assert.equal(loads,1);assert.equal(select.value,'1');
 assert.equal(dialog.find('bdi').textContent,'1 trips');
 select.value='all';select.onchange();assert.equal(dialog.find('bdi').textContent,'2 trips');
 close();assert.equal(dialog.open,false);assert.equal(select.children.length,1);
});

test('auto trip evidence requires distinct fresh samples over sustained movement',()=>{
 const {createAutoTripEvidence}=require('../assets/trip-session.js');
 const gate=createAutoTripEvidence(),base=100000;
 const sample=(timestamp,kmh=25,source='gps')=>({timestamp,kmh,source});
 assert.equal(gate.observe(sample(base),base,'car').moving,false);
 assert.equal(gate.observe(sample(base),base+8000,'car').moving,false);
 gate.reset();
 for(let i=0;i<=4;i++)assert.equal(gate.observe(sample(base+i*2000),base+i*2000,'car').moving,i===4);
 assert.equal(gate.read(base+18001,'car').moving,false);
 assert.equal(gate.read(base+8000,'other-car').moving,false);
});
test('source change, missing or reversed sample and vehicle changes reset movement evidence',()=>{
 const {createAutoTripEvidence}=require('../assets/trip-session.js');
 const gate=createAutoTripEvidence(),sample=(timestamp,source='gps')=>({timestamp,kmh:20,source});
 gate.observe(sample(100000),100000,'car');gate.observe(sample(104000),104000,'car');
 assert.equal(gate.observe(sample(108000,'obd'),108000,'car').moving,false);
 assert.equal(gate.observe(sample(112000,'obd'),112000,'other').moving,false);
 assert.equal(gate.observe(sample(116000,'obd'),116000,'other').moving,false);
 assert.equal(gate.observe(sample(115000,'obd'),116000,'other').moving,false);
 assert.deepEqual(gate.observe(null,117000,'other'),{moving:false,stationary:false});
 assert.equal(gate.observe(sample(100000),120000,'car').moving,false);
 assert.equal(gate.observe(sample(121000),120000,'car').moving,false);
});
test('manual finish rearm needs real sustained stationary samples, not UI repaint time',()=>{
 const {createAutoTripEvidence}=require('../assets/trip-session.js');
 const gate=createAutoTripEvidence(),base=100000;
 const sample=timestamp=>({source:'obd',timestamp,kmh:0});
 gate.observe(sample(base),base,'car');
 assert.equal(gate.observe(sample(base),base+30000,'car').stationary,false);
 for(let i=0;i<=6;i++)assert.equal(gate.observe(sample(base+i*5000),base+i*5000,'car').stationary,i===6);
 gate.reset();assert.equal(gate.read(base+30000,'car').stationary,false);
});
test('production trip gate uses selected source acquisition timestamp and checks foreground and vehicle',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
 assert.ok(read('cockpit/speed-source.js').includes('timestamp:readings[current.source].timestamp'));
 const trip=read('assets/trip-session.js');
 assert.ok(trip.includes("doc.body.dataset.runtime==='drive'&&prefs.autoStart&&!doc.hidden"));
 assert.ok(trip.includes("autoEvidence.read(Date.now(),expectedVehicleId).moving"));
 assert.ok(trip.includes("request('start',true,vehicleId)"));
});

test('native first-use empty state is idle, but interrupted and invalid states are not',()=>{
 const {autoTripIdle}=require('../assets/trip-session.js');
 assert.equal(autoTripIdle({}),true);
 assert.equal(autoTripIdle({phase:'finished',id:'old-trip'}),true);
 for(const state of [null,[],{error:'trip-storage-unreadable'},{phase:'paused',interrupted:true},{phase:'running'},{id:'unknown'},{phase:'unexpected'}])assert.equal(autoTripIdle(state),false);
});

test('finish suggestion requires two minutes of distinct stationary evidence for the same trip',()=>{
 const {createAutoTripEvidence}=require('../assets/trip-session.js');
 const gate=createAutoTripEvidence({stationaryMs:120000}),base=100000;
 const sample=(at,kmh=0)=>({source:'obd',timestamp:at,kmh});
 for(let i=0;i<=24;i++){const t=base+i*5000;assert.equal(gate.observe(sample(t),t,'trip-a/car').stationary,i===24)}
 assert.equal(gate.observe(sample(base+121000,20),base+121000,'trip-a/car').stationary,false);
 assert.equal(gate.observe(sample(base+122000),base+122000,'trip-b/car').stationary,false);
 assert.equal(gate.observe(null,base+123000,'trip-b/car').stationary,false);
});
test('finished summary validates timing and reports only measured metrics',()=>{
 const {finishedTripSummary}=require('../assets/trip-session.js');
 const row=trip('a','car'),summary=finishedTripSummary(row,at);
 assert.equal(summary.elapsedMs,3599000);
 assert.equal(summary.durationMs,1800000);
 assert.equal(summary.distanceM,10000);
 assert.equal(summary.recordedAverageKmh,20);
 assert.equal(finishedTripSummary({...row,phase:'running'},at),null);
 assert.equal(finishedTripSummary({...row,endedAt:at+1},at),null);
 assert.equal(finishedTripSummary({...row,statistics:false},at).distanceM,null);
 assert.equal(finishedTripSummary({...row,locationAt:undefined},at).recordedAverageKmh,null);
 assert.equal(finishedTripSummary({...row,distanceM:0},at).distanceM,null);
 assert.equal(finishedTripSummary({...row,distanceM:99999999},at).recordedAverageKmh,null);
 assert.equal(finishedTripSummary({...row,durationMs:99999999},at).durationMs,null);
 assert.ok(!JSON.stringify(summary).includes('car'));
});
test('end hint is opt-in and historical detail closes through the existing safety flow',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const source=fs.readFileSync(path.join(__dirname,'../assets/trip-session.js'),'utf8');
 assert.ok(source.includes('endSuggestion:false'));
 assert.ok(source.includes('stationaryMs:prefs.endStopMinutes*60000'));
 assert.ok(source.includes('updateEndHint(endScope())'));
 assert.ok(source.includes('This may be a temporary stop.'));
 assert.ok(source.includes('.trip-finished-summary[open]'));
 assert.ok(source.includes("if(!summarySafe()){fold.open=false;return}"));
 assert.ok(source.includes('Date.now()-lastSummarySpeed.timestamp<=5000'));
 assert.ok(source.includes('lastSummarySpeed.kmh<=2'));
});

test('stop duration is bounded and the finish hint is scoped to a valid active trip',()=>{
 const {normalizeEndStopMinutes,endSuggestionScope,createAutoTripEvidence}=require('../assets/trip-session.js');
 for(const value of [undefined,null,0,1,11,'5',true,Infinity])assert.equal(normalizeEndStopMinutes(value),2);
 for(const minutes of [2,3,5,10]){
  assert.equal(normalizeEndStopMinutes(minutes),minutes);
  const gate=createAutoTripEvidence({stationaryMs:minutes*60000}),base=100000;
  const scope=endSuggestionScope({phase:'running',id:'t',vehicleId:'v'},true);
  for(let i=0;i<=minutes*12;i++){const at=base+i*5000;assert.equal(gate.observe({source:'obd',kmh:0,timestamp:at},at,scope).stationary,i===minutes*12)}
  assert.equal(gate.read(base+minutes*60000+5001,scope).stationary,false);
  assert.equal(gate.read(base+minutes*60000,endSuggestionScope({phase:'running',id:'t2',vehicleId:'v'},true)).stationary,false);
 }
 for(const state of [null,{}, {phase:'paused',id:'t',vehicleId:'v'},{phase:'running',id:'t'},{phase:'running',id:'t',vehicleId:'v',error:true}])assert.equal(endSuggestionScope(state,true),null);
 assert.equal(endSuggestionScope({phase:'running',id:'t',vehicleId:'v'},false),null);
});
