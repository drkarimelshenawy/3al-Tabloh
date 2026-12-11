'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs');
const source=fs.readFileSync('cockpit/hybrid-navigation.js','utf8');
const start=source.indexOf('  const MAP_FOLLOW_DELAY='),end=source.indexOf('  function centerOnPosition(',start);
assert(start>=0&&end>start);
function setup(){
 let clock=0,last=0;const timers=new Map(),positions=[];
 const controller=new Function('now','setTimeout','clearTimeout','positions',`
  const Date={now};
  let guiding=true,following=true,visible=true,fix={point:[30,31],accuracy:25},compass;
  function cancelMotion(){} function refreshFollow(){}
  const mapIsVisible=()=>visible,freshMapFix=()=>fix;
  function centerOnPosition(point){cancelMapFollow(true);following=true;positions.push(point)}
  ${source.slice(start,end)}
  return {exploreMap,scheduleMapFollow,cancelMapFollow,mapPointers,setFix:p=>fix=p,setGuiding:v=>guiding=v,setVisible:v=>visible=v};
 `)(()=>clock,(f,ms)=>{timers.set(++last,{f,at:clock+ms});return last},id=>timers.delete(id),positions);
 const tick=at=>{clock=at;for(const [id,v] of [...timers])if(v.at<=clock){timers.delete(id);v.f()}};
 return {controller,tick,positions};
}
test('guidance recovers at ten seconds, not beforehand',()=>{
 const c=setup();c.controller.exploreMap();c.tick(9999);assert.deepEqual(c.positions,[]);c.tick(10000);assert.deepEqual(c.positions,[[31,30]]);
});
test('finger down suspends follow and resets delay on release',()=>{
 const c=setup();c.controller.mapPointers.add(1);c.controller.exploreMap();c.tick(12000);assert.deepEqual(c.positions,[]);
 c.controller.mapPointers.clear();c.controller.scheduleMapFollow(true);c.tick(21999);assert.deepEqual(c.positions,[]);c.tick(22000);assert.deepEqual(c.positions,[[31,30]]);
});
test('no automatic recovery in preview, while hidden, or using an approximate position',()=>{
 for(const configure of [x=>x.setGuiding(false),x=>x.setVisible(false),x=>x.setFix({point:[30,31],accuracy:20,approximatePermission:true}),x=>x.setFix(null)]){
  const c=setup();configure(c.controller);c.controller.exploreMap();c.tick(10000);assert.deepEqual(c.positions,[]);
 }
});
test('stopping guidance cancels a scheduled recovery',()=>{
 const c=setup();c.controller.exploreMap();c.controller.cancelMapFollow(true);c.controller.setGuiding(false);c.tick(10000);assert.deepEqual(c.positions,[]);
});

