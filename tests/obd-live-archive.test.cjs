'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const decoder=require('../diagnostics/obd-pid-core.js'),profiles=require('../assets/obd-profile-store.js');
const {createLiveCapture}=require('../cockpit/obd-transports.js');
const at=Date.UTC(2026,11,12);
const sample=(time=at)=>({startedAt:time,rows:[{pid:'0D',at:time,value:0,unit:'km/h',raw:'private'},{pid:'42',at:time+1,value:13.6,unit:'V'}],vehicleId:'forged',vin:'private'});
test('validated snapshot preserves actual zero and strips all unneeded identifiers',()=>{
 const v=profiles.normalizeLiveCapture(sample());
 assert.deepEqual(v,{startedAt:at,rows:[{pid:'0D',at,value:0,unit:'km/h'},{pid:'42',at:at+1,value:13.6,unit:'V'}]});
 assert.doesNotMatch(profiles.liveCaptureCsv(v),/forged|private/);
 assert.match(profiles.liveCaptureCsv(v),/0D,0,km\/h/);
 for(const row of [{pid:'0D',at,value:0,unit:'malformed'},{pid:'0D',at:at-1,value:1,unit:'km/h'},{pid:'__proto__',at,value:7,unit:'V'},{pid:'0D',at,value:NaN,unit:'km/h'}])
  assert.equal(profiles.normalizeLiveCapture({startedAt:at,rows:[row]}),null);
 assert.equal(profiles.normalizeLiveCapture({startedAt:at,rows:Array(1001).fill(v.rows[0])}),null);
 assert.equal(profiles.normalizeLiveCapture({startedAt:at,rows:[v.rows[0],v.rows[0]]}),null);
});
test('only a stopped recording can be saved and snapshot mutation cannot alter live buffer',()=>{
 const capture=createLiveCapture();capture.start(at);
 capture.add([{pid:'0D',timestamp:at,reading:decoder.decode('0D','41 0D 00')}],at);
 assert.throws(()=>capture.savedSnapshot(),/capture-unavailable/);
 capture.stop();const record=capture.savedSnapshot();record.rows[0].value=120;
 assert.equal(capture.savedSnapshot().rows[0].value,0);
});
function fixture(){
 const dbRows=new Map(),openNames=[],modes=[];let active='one';
 const key=x=>JSON.stringify(x);
 const db={close(){},transaction(name,mode){
  assert.equal(name,'captures');modes.push(mode);
  let pending=0,aborted=false;const tx={abort(){aborted=true;queueMicrotask(()=>tx.onabort?.())},objectStore(){
   const req=fn=>{
    pending++;const r={};
    queueMicrotask(()=>{if(!aborted){r.result=fn();r.onsuccess?.()}pending--;if(!pending&&!aborted)tx.oncomplete?.()});
    return r;
   };
   return {get:k=>req(()=>dbRows.get(key(k))),count:()=>req(()=>dbRows.size),add:row=>req(()=>dbRows.set(key([row.vehicleId,row.startedAt]),row)),
    delete:k=>req(()=>dbRows.delete(key(k))),index:name=>{assert.equal(name,'byVehicle');return {
     count:v=>req(()=>[...dbRows.values()].filter(r=>r.vehicleId===v).length),
     getAll:(v,n)=>req(()=>[...dbRows.values()].filter(r=>r.vehicleId===v).slice(0,n))};}};
  }};
  return tx;
 }};
 const ctx={TablohObdReadOnly:decoder,TablohActiveVehicle:{open:async()=>({close(){}}),list:async()=>({active:{id:active}})},
  indexedDB:{open:name=>{openNames.push(name);const req={result:db};queueMicrotask(()=>req.onsuccess());return req;}}};
 const source=fs.readFileSync(require.resolve('../assets/obd-profile-store.js'),'utf8');vm.runInNewContext(source,ctx);
 return {api:ctx.TablohObdProfiles,dbRows,openNames,modes,select:v=>{active=v}};
}
test('archive uses local DB, keeps vehicle separation, does not duplicate, and only deletes a selected row',async()=>{
 const f=fixture(),p=f.api;
 assert.deepEqual(Array.from(await p.listLiveCaptures('one')),[]);
 assert.equal(await p.saveLiveCapture('one',sample()),true);
 assert.equal(await p.saveLiveCapture('one',sample()),false);
 assert.equal(f.dbRows.size,1);assert.ok(f.openNames.every(n=>n==='3al-tabloh-obd-live-local'));
 assert.match(p.liveCaptureCsv(await p.loadLiveCapture('one',at)),/0D,0/);
 f.select('two');await assert.rejects(()=>p.loadLiveCapture('one',at),/active-vehicle-changed/);
 assert.equal(await p.loadLiveCapture('two',at),null);
 assert.equal(await p.saveLiveCapture('two',sample()),true);
 assert.equal(await p.deleteLiveCapture('two',at),true);assert.equal(f.dbRows.size,1);
 f.select('one');assert.equal((await p.listLiveCaptures('one'))[0].count,2);
});
test('per-vehicle quota refuses to replace earlier sessions and canceled requests never write',async()=>{
 const f=fixture(),p=f.api;
 for(let i=0;i<5;i++)assert.equal(await p.saveLiveCapture('one',sample(at+i*10)),true);
 await assert.rejects(()=>p.saveLiveCapture('one',sample(at+100)),/capture-storage-full/);
 let checks=0;
 await assert.rejects(()=>p.deleteLiveCapture('one',at,()=>++checks<=3),/active-vehicle-changed/);
 assert.equal(f.dbRows.size,5);assert.ok(await p.loadLiveCapture('one',at));
});
