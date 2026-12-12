'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {followUpStatus,readFollowUp}=require('../diagnostics/smart-obd-reports.js');
const profile=require('../assets/obd-profile-store.js');
const report={id:'sample-report-123',at:Date.UTC(2026,11,12),transport:'wifi',storedDtc:['P0300']};
const vehicleId='car-a',match={id:'obd-review:'+vehicleId+':'+report.id,vehicleId,source:'obd-inspection',sourceRef:report.id,status:'planned',nextDueDate:'2026-12-14',notes:'private work detail'};
function fixture(row=match,active=vehicleId,abort=false){
 const calls=[];let closed=0;
 const db={close(){closed++},transaction(names,mode){
  calls.push([names,mode]);
  const tx={objectStore(key){
   if(key==='vehicles')return {getAll:()=>({result:[{id:vehicleId},{id:'car-b'}]})};
   if(key==='settings')return {get:name=>{assert.equal(name,'activeVehicleId');return {result:{value:active}}}};
   if(key==='maintenanceEntries')return {get:id=>{assert.equal(id,match.id);return {result:row}}};
   throw Error('unexpected store');
  },error:abort?Error('indexeddb-aborted'):null};
  queueMicrotask(()=>abort?tx.onabort():tx.oncomplete());
  return tx;
 }};
 return {garage:{open:async()=>db,list:async()=>({active:{id:active,name:'QA vehicle'}})},calls,get closed(){return closed}};
}
test('only a strictly linked follow-up contributes its minimal date/status',()=>{
 assert.deepEqual(followUpStatus(match,vehicleId,report.id),{state:'planned',due:'2026-12-14'});
 assert.deepEqual(followUpStatus({...match,status:'completed',nextDueDate:'2026-02-30'},vehicleId,report.id),{state:'completed',due:null});
 assert.deepEqual(followUpStatus({...match,status:'irrelevant'},vehicleId,report.id),{state:'unknown',due:'2026-12-14'});
 for(const row of [{...match,vehicleId:'car-b'},{...match,source:'manual'},{...match,sourceRef:'wrong'},{...match,id:'bad'},null])assert.equal(followUpStatus(row,vehicleId,report.id),null);
});
test('reads one local keyed row without writing, enforces current vehicle and closes on errors',async()=>{
 const f=fixture();assert.deepEqual(await readFollowUp(f.garage,vehicleId,report.id),{state:'planned',due:'2026-12-14'});
 assert.equal(f.calls.length,1);assert.equal(f.calls[0][1],'readonly');assert.equal(f.closed,1);
 const bad=fixture(match,'car-b');await assert.rejects(()=>readFollowUp(bad.garage,vehicleId,report.id),/active-vehicle-changed/);assert.equal(bad.closed,1);
 const stopped=fixture(match,vehicleId,true);await assert.rejects(()=>readFollowUp(stopped.garage,vehicleId,report.id),/indexeddb-aborted/);assert.equal(stopped.closed,1);
 await assert.rejects(()=>readFollowUp(f.garage,vehicleId,'invalid'),/invalid-plan/);assert.equal(f.calls.length,1);
});
test('the saved-report review button shows Garage state only after an explicit click',async()=>{
 const f=fixture(),elements=[];
 const node=tag=>{const n={tag,children:[],append(...els){this.children.push(...els)},replaceChildren(){this.children=[]},setAttribute(){}};elements.push(n);return n};
 vm.runInNewContext(fs.readFileSync(require.resolve('../diagnostics/smart-obd-reports.js'),'utf8'),{
  document:{readyState:'complete',documentElement:{lang:'en'},getElementById:()=>node('main'),createElement:node},
  TablohActiveVehicle:f.garage,TablohObdProfiles:{...profile,listInspections:async()=>[profile.normalizeInspection(report)],listCoverage:async()=>[]},
  addEventListener(){},setTimeout(){}
 });
 await new Promise(setImmediate);assert.equal(f.calls.length,0);
 const b=elements.find(n=>n.tag==='button'&&n.textContent==='Check maintenance follow-up');
 const link=elements.find(n=>n.tag==='a'&&n.href==='../index.html#/maintenance');
 assert.ok(b);assert.equal(link.hidden,true);
 b.onclick();await new Promise(setImmediate);
 assert.equal(f.calls.length,1);assert.equal(link.hidden,false);
 assert.ok(elements.some(n=>n.textContent==='Follow-up planned · 2026-12-14'));
 assert.ok(!elements.some(n=>n.textContent?.includes('private work detail')));
});
