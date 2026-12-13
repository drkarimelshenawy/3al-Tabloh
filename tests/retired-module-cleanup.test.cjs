'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const base=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(base,p),'utf8');
const retired='roadReportJournal:';

test('deleted road-notes module and access routes are absent',()=>{
 for(const filename of [
   'road-reports/index.html','road-reports/report-core.js','road-reports/report-store.js',
   'road-reports/report.js','road-reports/report.css','tests/road-reports.test.cjs',
   'docs/ROAD-REPORTS-PREVIEW-20261121.md'
 ])assert.equal(fs.existsSync(path.join(base,filename)),false,filename);
 for(const filename of ['trips/index.html','roadside/index.html','sw.js','scripts/build-pages.cjs','docs/FEATURE-PORTING-COVERAGE.md']){
  assert.equal(read(filename).includes('road-reports'),false,filename);
 }
 assert.equal(read('trips/index.html').includes('ملاحظات الطريق'),false);
 assert.equal(read('roadside/index.html').includes('ملاحظات الطريق'),false);
 assert.equal(read('sw.js').includes('isRoadNotes'),false);
});
function fakeDB(seed){
 const data=Object.fromEntries(Object.entries(seed).map(([k,rows])=>[k,rows.map(v=>({...v}))]));
 const database=()=>({transaction(){
  const listeners={};
  setTimeout(()=>{for(const f of listeners.complete||[])f()},12);
  const tx={addEventListener(n,fn){(listeners[n]||=[]).push(fn)},objectStore(name){
   if(!data[name])throw Error('unknown-store-'+name);
   return {
    getAll(){
     const req={};
     queueMicrotask(()=>{req.result=data[name].map(v=>({...v}));req.onsuccess?.({target:req})});
     return req;
    },
    clear(){data[name]=[]},
    put(row){const at=data[name].findIndex(v=>v.id===row.id);if(at<0)data[name].push({...row});else data[name][at]={...row}},
    openCursor(){
     const req={},keys=data[name].map(row=>row.id);let ix=0;
     const step=()=>{if(ix>=keys.length){req.onsuccess?.({target:{result:null}});return}
      const key=keys[ix++];
      const c={key,value:data[name].find(row=>row.id===key),delete(){data[name]=data[name].filter(x=>x.id!==key)},continue(){queueMicrotask(step)}};
      req.onsuccess?.({target:{result:c}});
     };
     queueMicrotask(step);return req;
    }
   };
  }};
  return tx;
 }});
 return {data,database};
}
const root={};
vm.runInNewContext(read('assets/data-services.js'),{globalThis:root});
const make=db=>root.createTablohDataServices({database:db.database,stores:['vehicles','settings'],uid:()=>'',now:()=>new Date().toISOString()});

test('retired settings are purged without changing cars or unrelated settings',async()=>{
 const db=fakeDB({vehicles:[{id:'car-1',make:'Toyota'}],settings:[
  {id:retired+'car-1',value:{entries:[{note:'old'}]}},
  {id:retired+'car-2',value:{entries:[]}},
  {id:'tripJournal:car-1',value:{version:1,revision:1,entries:[]}},
  {id:'smartMaintenance:car-1',value:{enabled:true}}
 ]});
 const service=make(db);
 await service.purgeRetiredSettings();
 assert.equal(db.data.settings.some(x=>x.id.startsWith(retired)),false);
 assert.equal(db.data.vehicles.length,1);
 assert.ok(db.data.settings.some(x=>x.id==='tripJournal:car-1'));
 assert.ok(db.data.settings.some(x=>x.id==='smartMaintenance:car-1'));
});

test('new backups and restores exclude removed observations',async()=>{
 const db=fakeDB({vehicles:[{id:'car-1',status:'active'}],settings:[
  {id:retired+'car-1',value:{version:1,entries:[]}},
  {id:'tripJournal:car-1',value:{version:1,revision:1,entries:[]}}
 ]});
 const service=make(db);
 const exported=await service.snapshot();
 assert.equal(exported.settings.some(x=>x.id.startsWith(retired)),false);
 assert.ok(exported.settings.some(x=>x.id==='tripJournal:car-1'));
 await service.restore({
  vehicles:[{id:'car-1',status:'active'}],
  settings:[{id:retired+'car-1',value:{version:1,entries:[]}},
            {id:'smartMaintenance:car-1',value:{enabled:true}}]
 },null,'0.9.9.9');
 assert.equal(db.data.settings.some(x=>x.id.startsWith(retired)),false);
 assert.ok(db.data.settings.some(x=>x.id==='smartMaintenance:car-1'));
 assert.equal(db.data.vehicles.length,1);
});

test('backups retain manual/GPS trips and adapter settings but omit replaceable public map packages',async()=>{
 const db=fakeDB({vehicles:[{id:'car-1',status:'active'}],settings:[
  {id:'tripJournal:car-1',value:{version:1,entries:[]}},
  {id:'trackedTrip:trip-1',value:{id:'trip-1',vehicleId:'car-1',points:[{lat:30,lon:31}]}},
  {id:'obdAdapter:car-1',value:{kind:'wifi',host:'192.168.0.10'}},
  {id:'offlineRoads:test-region',value:{nodes:[[31,30]]}}
 ]});
 const snapshot=await make(db).snapshot();assert.equal(snapshot.settings.length,3);assert.ok(snapshot.settings.some(x=>x.id==='trackedTrip:trip-1'));assert.ok(snapshot.settings.some(x=>x.id==='obdAdapter:car-1'));assert.equal(db.data.settings.length,4,'export must not delete any stored maps or records');
});

test('restore keeps installed offline maps in place and ignores map entries from the backup',async()=>{
 const oldPack={id:'offlineRoads:local',value:{nodes:[[31,30]],source:'local'}};
 const db=fakeDB({vehicles:[{id:'car-1',status:'active'}],settings:[
  oldPack,{id:'parkingLogV1',value:{version:1}},
  {id:'obdInspection:car-1',value:[1]},{id:'obdInspection:other',value:[2]},
  {id:'obsolete',value:true}
 ]});
 const service=make(db);
 await service.restore({vehicles:[{id:'car-1',status:'active'}],settings:[
  {id:'offlineRoads:local',value:{nodes:[],source:'foreign'}},
  {id:'offlineRoads:foreign',value:{nodes:[]}},
  {id:'regular',value:true}
 ]},null,'1.1.7');
 assert.deepEqual(db.data.settings.find(x=>x.id===oldPack.id),oldPack);
 assert.equal(db.data.settings.some(x=>x.id==='offlineRoads:foreign'),false);
 assert.equal(db.data.settings.some(x=>x.id==='parkingLogV1'),true);
 assert.equal(db.data.settings.some(x=>x.id==='obdInspection:car-1'),true);
 assert.equal(db.data.settings.some(x=>x.id==='obdInspection:other'),false);
 assert.equal(db.data.settings.some(x=>x.id==='obsolete'),false);
 assert.equal(db.data.settings.some(x=>x.id==='regular'),true);
 assert.equal((await service.snapshot()).settings.some(x=>x.id.startsWith('offlineRoads:')),false);
});
