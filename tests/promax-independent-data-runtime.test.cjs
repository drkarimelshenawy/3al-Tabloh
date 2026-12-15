'use strict';
const test=require('node:test'),fs=require('node:fs'),path=require('node:path');

async function run(source){
 const root={},module={exports:{}};
 new Function('globalThis','module',source)(root,module);
 const api=module.exports;
 const from=[31.2,30],via=[31.5,30.3],to=[32.2,30.7],points=[from,via,to];
 const route={geometry:{coordinates:points},distance:125000,duration:6200,legs:[{steps:[{maneuver:{location:from}},{maneuver:{location:via}}]},{steps:[{maneuver:{location:via}},{maneuver:{location:to}}]}]};
 const core={meters:(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])*111000,route:r=>r};
 let installed=true,wrongCosting=false,wrongLeg=false,wrongEnd=false,wrongCount=false,called=0;
 const plugin={
  info:async()=>({packages:{}}),
  graphCatalog:async()=>({packages:[{id:'eg-delta-routing-20261215',name:'Delta',bytes:100,installed}]}),
  route:async request=>{
   called++;
   if(request.packageId!=='eg-delta-routing-20261215')throw Error('unexpected package');
   const raw=JSON.parse(JSON.stringify(route));
   if(wrongLeg)raw.legs.pop();
   if(wrongEnd)raw.legs[0].steps[1].maneuver.location=[31.8,30.8];
   return {code:'Ok',tablohCosting:wrongCosting?'auto':request.costing,tablohWaypointCount:wrongCount?2:3,routes:[raw]};
  },
  searchPlaces:async()=>({installedRegions:2,results:[{name:'مكان',location:from},{name:'bad',location:[400,0]}]}),
  searchCatalog:async()=>({packages:[{id:'eg-c-search-20261215',bytes:100},{id:'../bad',bytes:10}]}),
 };
 const bridge=api.connect({getPlatform:()=>'android',isPluginAvailable:()=>true,registerPlugin:()=>plugin},()=>{});
 await new Promise(resolve=>setTimeout(resolve,0));
 let count=0;
 const ok=(v,name)=>{if(!v)throw Error(name);count++;};
 let result=await bridge.route(from,to,false,core,{via:[via],costing:'motorcycle'});
 ok(result?.[0]?.tablohGraphId==='eg-delta-routing-20261215'&&result[0].source==='downloaded','connected regional graph');
 wrongCosting=true;ok(await bridge.route(from,to,false,core,{via:[via],costing:'motorcycle'})===null,'wrong mode rejected');wrongCosting=false;
 wrongLeg=true;ok(await bridge.route(from,to,false,core,{via:[via],costing:'motorcycle'})===null,'missing leg rejected');wrongLeg=false;
 wrongEnd=true;ok(await bridge.route(from,to,false,core,{via:[via],costing:'motorcycle'})===null,'wrong stop endpoint rejected');wrongEnd=false;
 wrongCount=true;ok(await bridge.route(from,to,false,core,{via:[via],costing:'motorcycle'})===null,'wrong stop count rejected');wrongCount=false;
 installed=false;const before=called;ok(await bridge.route(from,to,false,core,{via:[via],costing:'motorcycle'})===null&&called===before,'uninstalled graph never routed');
 const found=await bridge.searchPlaces('مكان',from);ok(found.results.length===1&&found.installedRegions===2,'search results validate coordinates');
 ok((await bridge.searchCatalog()).packages.length===1,'unsafe catalog id excluded');
 ok((await bridge.searchPlaces('x'.repeat(161),from)).results.length===0,'overlong query blocked');
 return count;
}

test('independent search and graph runtime rejects invalid native responses',async()=>{const source=fs.readFileSync(path.join(__dirname,'../cockpit/native-trip.js'),'utf8');if(await run(source)!==9)throw Error('unexpected assertion count');});
