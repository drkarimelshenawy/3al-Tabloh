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
