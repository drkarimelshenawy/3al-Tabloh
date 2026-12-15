'use strict';
const test=require('node:test'), a=require('node:assert/strict');
const {summarizeInspection,verifiedLiveVoltage,createInspectionReader}=require('../assets/obd-profile-store.js');
const {cardData}=require('../assets/autohome-obd-cards.js');
const {steps}=require('../diagnostics/diagnostic-assistant.js');
const complete={storedDtc:[],pendingDtc:[],permanentDtc:[],readiness:{mil:false}};
test('only a verified scan can show no observed codes, in both UI languages',()=>{
 for(const lang of ['ar','en']){
  for(const report of [{...complete,pendingDtc:null},{...complete,readiness:null},{...complete,readiness:{mil:false,partial:true}},{...complete,dtcEvidence:{pendingDtc:{partial:true}}},{...complete,storedDtc:['bad']}]){
   a.equal(summarizeInspection(report).state,'incomplete');
   a.equal(cardData({report,lang}).obd.state,'unknown');
   a.equal(steps({report},lang).steps[0].id,'rescan');
  }
  a.equal(cardData({report:complete,lang}).obd.state,'ok');
  const explanation=steps({report:complete},lang).steps[0];
  a.equal(explanation.id,'clear');a.doesNotMatch(explanation.because,/voltage|الجهد/iu);
 }
});
test('pending or permanent codes and an observed MIL remain visible on partial scans',()=>{
 for(const report of [{...complete,storedDtc:null,pendingDtc:['P0300']},{...complete,pendingDtc:null,permanentDtc:['P0300']},{...complete,readiness:{mil:true,partial:true}}]){
  a.equal(cardData({report}).health.state,'attention');
  a.equal(cardData({report}).obd.state,'attention');
  a.ok(steps({report}).steps.some(x=>x.id==='mil'||x.id==='code:P0300'));
 }
});
test('module voltage requires same vehicle, active stream, verified source and timestamp',()=>{
 const row={pid:'42',timestamp:10000,reading:{pid:'42',source:'obd-mode01-response',unit:'V',value:12.4}};
 const event={vehicleId:'car-a',connected:true,live:true,rows:[row]};
 a.deepEqual(verifiedLiveVoltage(event,'car-a',15000),{value:12.4,at:10000});
 for(const x of [{...event,connected:false},{...event,live:false},{...event,rows:[{...row,reading:{...row.reading,source:'simulated'}}]},{...event,rows:[{...row,reading:{...row.reading,unit:'rpm'}}]},{...event,rows:[{...row,reading:{...row.reading,value:-1}}]}])
  a.equal(verifiedLiveVoltage(x,'car-a',10000),null);
 a.equal(verifiedLiveVoltage(event,'car-b',10000),null);
 a.equal(verifiedLiveVoltage(event,null,10000),null);
 a.equal(verifiedLiveVoltage(event,'car-a',15001),null);
 a.equal(verifiedLiveVoltage(event,'car-a',9999),null);
});
test('a slow previous-vehicle read cannot overwrite the newly selected vehicle',async()=>{
 let id='car-a',finish,started;const ready=new Promise(r=>{started=r});
 const store={current:async()=>id,listInspections:async car=>car==='car-a'?new Promise(r=>{finish=r;started()}):[{id:'report-b'}]};
 const seen=[];const reader=createInspectionReader(store,x=>seen.push(x));
 const old=reader.refresh();await ready;id='car-b';reader.invalidate();await reader.refresh();finish([{id:'report-a'}]);await old;
 a.deepEqual(seen.map(x=>x.report?.id??null),[null,'report-b']);
});
test('reader rechecks ownership and ignores completion after card cleanup',async()=>{
 let id='a',seen=[];
 const store={current:async()=>id,listInspections:async()=>{id='b';return [{id:'old'}]}};
 const reader=createInspectionReader(store,x=>seen.push(x));
 await reader.refresh();a.deepEqual(seen,[]);
 const cancelled=reader.refresh();reader.cancel();await cancelled;a.deepEqual(seen,[]);
});
test('archived report still loads if optional alert storage is unavailable',async()=>{
 const seen=[];
 const reader=createInspectionReader({current:async()=> 'a',listInspections:async()=>[{id:'good'}],listAlerts:async()=>{throw Error('unavailable')}},x=>seen.push(x),{alerts:true});
 await reader.refresh();
 a.deepEqual(seen,[{vehicleId:'a',report:{id:'good'},alerts:[]}]);
});
test('AutoHome renderer responds to live expiry, vehicle change, saved scans and cleanup',async()=>{
 const vm=require('node:vm'),fs=require('node:fs');
 let active='car-a',now=10000;
 const handlers=new Map(),docHandlers=new Map(),timers=new Map();let lastTimer=0;
 const rows={'car-a':[complete],'car-b':[{...complete,pendingDtc:null}]};
 const bind=map=>({
  addEventListener(name,fn){map.set(name,fn)},
  removeEventListener(name,fn){if(map.get(name)===fn)map.delete(name)}
 });
 function node(tag){
  return {tag,dataset:{},classList:{add(){}},children:[],textContent:'',append(...children){this.children.push(...children)},replaceChildren(){this.children=[]}};
 }
 const document={...bind(docHandlers),documentElement:{lang:'en'},createElement:node,hidden:false};
 const root={...bind(handlers),document,
  TablohObdProfiles:{createInspectionReader,verifiedLiveVoltage:(event,id)=>verifiedLiveVoltage(event,id,now),summarizeInspection,voltageMaxAgeMs:5000,
   current:async()=>active,listInspections:async id=>rows[id]},
  Date:class extends Date{static now(){return now}},
  setTimeout(fn){timers.set(++lastTimer,fn);return lastTimer},clearTimeout(id){timers.delete(id)}
 };
 vm.runInNewContext(fs.readFileSync(require.resolve('../assets/autohome-obd-cards.js'),'utf8'),root);
 const card=node('section'),instance=root.TablohAutohomeObdCards.register(card);
 const emit=(name,detail)=>handlers.get(name)?.({detail});
 const tick=()=>new Promise(resolve=>setImmediate(resolve));
 const status=i=>card.children[0].children[i].dataset.state;
 const battery=()=>card.children[0].children[2].children[1].textContent;
 const event=id=>({vehicleId:id,connected:true,live:true,rows:[{pid:'42',timestamp:now,reading:{pid:'42',unit:'V',value:12.4,source:'obd-mode01-response'}}]});
 await tick();a.equal(status(1),'ok');a.equal(status(2),'empty');
 emit('tabloh-obd-readings',event('car-a'));a.equal(battery(),'12.4 V');a.equal(timers.size,1);
 now+=5001;[...timers.values()][0]();a.equal(status(2),'empty');
 emit('tabloh-obd-readings',event('car-a'));active='car-b';emit('tabloh-active-vehicle',{vehicleId:active});
 a.equal(status(2),'empty');await tick();a.equal(status(1),'unknown');
 emit('tabloh-obd-readings',event('car-a'));a.equal(status(2),'empty');
 emit('tabloh-obd-readings',event('car-b'));a.equal(battery(),'12.4 V');
 emit('tabloh-obd-readings',{...event('car-b'),connected:false});a.equal(status(2),'empty');
 rows['car-b']=[{...complete,pendingDtc:['P0300']}];
 emit('tabloh-obd-inspection-changed',{vehicleId:'car-b'});await tick();a.equal(status(1),'attention');
 instance.cleanup();a.equal(handlers.size,0);a.equal(docHandlers.size,0);a.equal(timers.size,0);
});
