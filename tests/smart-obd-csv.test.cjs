'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {inspectionCsv}=require('../diagnostics/smart-obd-reports.js');
const at=Date.UTC(2026,11,12,12);
const report={id:'do-not-export-id-0001',at,transport:'wifi',storedDtc:['P0300'],pendingDtc:[],permanentDtc:null,
 dtcEvidence:{storedDtc:{partial:true,controllers:[{source:'18DAF1FE',codes:['P0300']}]}},
 readiness:{mil:false,partial:true,monitors:[{supported:true,complete:true,name:'- SUM 1'},{supported:true,complete:false,name:'EVAP & purge'}]},
 freezeFrame:{'05':{value:-16,unit:'°C'},'0D':{value:0,unit:'km/h'}},
 vin:'PRIVATEVIN',vehicleName:'اسم مركبة خاص',adapterKey:'private-adapter',raw:'PRIVATE RAW'};
test('CSV preserves partial, missing and no-code states without private identifiers',()=>{
 const csv=inspectionCsv(report);
 assert.ok(csv.startsWith('\uFEFFsection,field,status,value,unit\r\n'));
 assert.ok(csv.includes('"inspection","time_utc","recorded","2026-12-12T12:00:00.000Z",""'));
 for(const fragment of ['"storedDtc","partial"','"storedDtc","code","P0300"','"pendingDtc","no_codes_reported"','"permanentDtc","unverified"','"mil","unverified"','"05","recorded","-16","°C"','"0D","recorded","0","km/h"'])assert.ok(csv.includes(fragment),fragment);
 assert.doesNotMatch(csv,/PRIVATE|private-adapter|اسم مركبة|18DAF1FE|do-not-export/);
});
test('CSV neutralizes formula-like text without changing signed numeric readings',()=>{
 const csv=inspectionCsv(report);
 assert.ok(csv.includes('"\'- SUM 1","complete_in_valid_replies"'));
 assert.ok(csv.includes('"EVAP & purge","incomplete"'));
 assert.throws(()=>inspectionCsv({id:'bad'}),/inspection-unavailable/);
});
test('native CSV sharing uses private UTF-8 cache, chooser and owned cleanup',async()=>{
 const writes=[],shares=[],deletes=[],timers=[];
 const filesystem={readdir:async()=>({files:[]}),writeFile:async x=>{writes.push(x);return {uri:'file:///private/cache/'+x.path}},stat:async()=>({size:42}),deleteFile:async x=>deletes.push(x)};
 const share={canShare:async()=>({value:true}),share:async x=>shares.push(x)};
 const window={location:{hash:'#/home'},Capacitor:{Plugins:{Filesystem:filesystem,Share:share,App:{addListener:()=>Promise.resolve()}}}};
 const document={querySelector:()=>null,documentElement:{lang:'ar'}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/native/native-platform.js'),'utf8'),{window,document,console,setTimeout:(fn,ms)=>{timers.push({fn,ms});return 1}});
 const platform=window.TablohPlatform,name='3al-tabloh-obd-report-2026-12-12.csv',csv=inspectionCsv(report);
 assert.equal((await platform.shareObdFile(csv,name)).chooserShown,true);
 assert.equal(writes[0].directory,'CACHE');assert.equal(writes[0].encoding,'utf8');
 assert.match(writes[0].path,/^3al-tabloh-obd-report-2026-12-12-\d{13}-[a-z0-9]+\.csv$/);
 assert.equal(writes[0].data,csv);assert.deepEqual(Array.from(shares[0].files),['file:///private/cache/'+writes[0].path]);
 await assert.rejects(()=>platform.shareObdFile(csv,'../'+name));
 await assert.rejects(()=>platform.shareObdFile('not the expected csv',name));
 await assert.rejects(()=>platform.shareObdFile(csv+'\0',name));
 await assert.rejects(()=>platform.shareObdFile(csv+'x'.repeat(128*1024),name));
 assert.equal(writes.length,1);
 timers.find(t=>t.ms===900000).fn();await Promise.resolve();assert.equal(deletes[0].path,writes[0].path);
 share.share=async()=>{throw Error('chooser cancelled')};
 await assert.rejects(()=>platform.shareObdFile(csv,name),/chooser cancelled/);
 assert.equal(deletes[1].path,writes[1].path);
});

test('saved-report CSV button calls the native chooser or web download only after the user clicks',async()=>{
 const source=fs.readFileSync(require.resolve('../diagnostics/smart-obd-reports.js'),'utf8');
 for(const native of [false,true]){
  const elements=[],calls=[],listeners={};
  const node=(tag)=>{const obj={tag,children:[],append(...els){this.children.push(...els)},replaceChildren(){this.children=[]},setAttribute(){},remove(){},
   click(){if(tag==='a')calls.push(['download',this.download]);else return this.onclick?.()}};elements.push(obj);return obj};
  const host=node('main'),body=node('body'),profile=require('../assets/obd-profile-store.js');
  let vehicle={id:'local-car-1',name:'not-for-csv'};
  const platform={type:'android-capacitor',shareObdFile:async(csv,name)=>calls.push(['native',name,csv])};
  const ctx={document:{readyState:'complete',documentElement:{lang:native?'ar':'en'},getElementById:()=>host,body,createElement:node},
   TablohActiveVehicle:{open:async()=>({close(){}}),list:async()=>({active:vehicle})},
   TablohObdProfiles:{...profile,listInspections:async()=>[profile.normalizeInspection(report)],listCoverage:async()=>[]},
   TablohPlatform:native?platform:undefined,addEventListener:(name,fn)=>{listeners[name]=fn},Blob,
   URL:{createObjectURL:blob=>{assert.equal(blob.type,'text/csv;charset=utf-8');return 'blob:test'},revokeObjectURL(){}},setTimeout(){}};
  vm.runInNewContext(source,ctx);
  await new Promise(setImmediate);
  assert.deepEqual(calls,[]);
  const button=elements.find(x=>x.tag==='button'&&x.textContent===(native?'حفظ أو مشاركة CSV':'Save CSV'));
  assert.ok(button);button.click();
  assert.equal(calls.length,1);assert.equal(calls[0][0],native?'native':'download');
  assert.equal(calls[0][1],'3al-tabloh-obd-report-2026-12-12.csv');
  if(native)assert.doesNotMatch(calls[0][2],/not-for-csv|local-car-1/);
  vehicle={id:'local-car-2'};await listeners['tabloh-active-vehicle']();
  button.click();assert.equal(calls.length,1);
 }
});
