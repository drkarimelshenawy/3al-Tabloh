'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {latestForVehicle}=require('../assets/parking-ui.js');
const {checkup,mountAssistant}=require('../intelligence/cockpit-health.js');
test('last parking stays scoped to the same selected vehicle across async reads',async()=>{
 const calls=[],car={vehicleId:'a'},log={list:async x=>{calls.push(x);return [
 {id:'other',vehicleId:'b',parkedAt:'2026-12-13T12:00:00Z'},{id:'old',vehicleId:'a',parkedAt:'2026-12-10T12:00:00Z'},{id:'new',vehicleId:'a',parkedAt:'2026-12-12T12:00:00Z'},{id:'invalid',vehicleId:'a',parkedAt:'bad'}]}};
 assert.equal((await latestForVehicle(async()=>car,log)).id,'new');assert.deepEqual(calls,[{vehicleId:'a'}]);
 let n=0;assert.equal(await latestForVehicle(async()=>++n===1?car:{vehicleId:'b'},log),null);
 assert.equal(await latestForVehicle(async()=>({}),log),null);assert.equal(calls.length,2);
});
test('native checkup reuses read-only Android counters and excludes paths and package IDs',async()=>{
 const win={navigator:{onLine:true},Capacitor:{isNativePlatform:()=>true},TablohDriveNative:{plugin:n=>n==='TablohOfflineTrip'?{
 storageSummary:async()=>({schema:1,availableBytes:123,partialBytes:45,packageBusy:false,packages:[{id:'private-id'}]}),
 appStorageStats:async()=>({appBytes:1000,dataBytes:500,cacheBytes:200,path:'private-path'})
 }:null}};
 const x=await checkup(win);assert.deepEqual(x.nativeStorage,{availableBytes:123,partialBytes:45,packagesBusy:false});
 assert.deepEqual(x.appStorage,{appBytes:1000,dataBytes:500,cacheBytes:200});assert.doesNotMatch(JSON.stringify(x),/private/);
 const y=await checkup({...win,TablohDriveNative:{plugin:n=>n==='TablohOfflineTrip'?{storageSummary:async()=>({schema:1,availableBytes:-1,partialBytes:45,packageBusy:true}),appStorageStats:async()=>({appBytes:-1,dataBytes:null,cacheBytes:Infinity})}:null}});
 assert.deepEqual(y.nativeStorage,{availableBytes:null,partialBytes:null,packagesBusy:true});assert.equal(y.appStorage,null);
});
test('AppCore assistant switch hides local assistant and invalidates support preview',()=>{
 class Node extends EventTarget{
  constructor(){super();this.children=[];this.open=true;this.hidden=false;this.dataset={};this.value='';this.textContent=''}
  append(...x){this.children.push(...x)}replaceChildren(...x){this.children=x}setAttribute(){}
 }
 const win=new Node(),doc=new Node(),panel=new Node();let enabled=false;
 doc.documentElement={lang:'en',dataset:{}};doc.body=new Node();doc.createElement=()=>new Node();win.document=doc;
 win.TablohManagement={allowed:name=>{assert.equal(name,'assistant');return enabled}};
 win.TablohSupportReport={prepare:()=>({status:'ready',text:'safe'})};
 win.navigator={clipboard:{writeText:async()=>{throw Error('unexpected copy')}}};
 mountAssistant(win,panel,{read:()=>[]});const [area]=panel.children;assert.equal(area.hidden,true);
 enabled=true;win.dispatchEvent(new Event('tabloh-management-change'));assert.equal(area.hidden,false);area.open=true;
 const e=new Event('tabloh-speed');Object.defineProperty(e,'detail',{value:{source:'gps',kmh:0,timestamp:Date.now()}});win.dispatchEvent(e);
 const report=area.children[4];area.children[2].onclick();assert.equal(report.value,'safe');
 enabled=false;win.dispatchEvent(new Event('tabloh-management-change'));assert.equal(report.value,'');assert.equal(area.hidden,true);
});
