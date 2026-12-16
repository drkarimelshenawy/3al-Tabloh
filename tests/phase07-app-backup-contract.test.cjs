'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const A=require('../design-studio/appearance-integration.js'),C=require('../design-studio/core.js');
const source=fs.readFileSync(path.join(__dirname,'../src/app/06-install-and-settings.part'),'utf8');
const make=source.slice(source.indexOf('async function makeBackupObject('),source.indexOf('async function driveBackup('));
const apply=source.slice(source.indexOf('async function applyBackupObject('),source.indexOf('let driveSyncBusy='));
function context(){
 const m=new Map(),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)},events=[],alerts=[];
 const clean={settings:[],vehicles:[]},ctx={localStorage:storage,TablohAppearanceIntegration:A,TablohCore:{validateBackup:()=>structuredClone(clean)},TablohDriveSession:{compareSnapshots:()=>({localOnly:0,remoteOnly:0,changed:0})},STORES:['settings','vehicles'],VER:6,APP_VERSION:'test',currentLang:'en',T:(a,b)=>b,now:()=> '2026-12-13T00:00:00Z',backupDisplayPreferences:()=>({}),dataServices:{snapshot:async()=>({settings:[],vehicles:[]}),restore:async()=>{events.push('restore')}},confirm:()=>true,getSetting:async()=>null,chatForget:async()=>{},driveSession:{assertOwner:async()=>{events.push('owner')}},alert:s=>alerts.push(s),applyTheme:()=>{},applyLocale:()=>{},uiGoogleProfile:null};
 ctx.window=ctx;return {ctx,storage,events,alerts};
}
test('actual application backup builder includes saved designs but no active appearance or photo bytes',async()=>{const {ctx,storage}=context();A.saveProfile(storage,{...C.defaults,surface:'drive',theme:'retro',photo:'secret'});const fn=vm.runInNewContext(make+';makeBackupObject',ctx),b=await fn();assert.equal(b.surfaceAppearance.profiles.drive.theme,'retro');assert.ok(!JSON.stringify(b).includes('secret'));});
test('actual restore validates before write, checks Drive owner and preserves conflicting local appearance',async()=>{const {ctx,storage,events,alerts}=context();A.saveProfile(storage,{...C.defaults,surface:'drive',theme:'retro'});const fn=vm.runInNewContext(apply+';applyBackupObject',ctx);const data={surfaceAppearance:{format:'tabloh-surface-appearance',version:1,profiles:{drive:{...C.defaults,surface:'drive',theme:'luxury'},autohome:{...C.defaults,surface:'autohome',theme:'future'}}}};assert.equal(await fn(data,{owner:'mock',epoch:1}),true);assert.deepEqual(events,['owner','restore','owner']);assert.equal(A.loadProfile(storage,'drive').theme,'retro');assert.equal(A.loadProfile(storage,'autohome').theme,'future');assert.equal(alerts.length,1);});
test('invalid surface payload fails before replacing any data',async()=>{const {ctx,events}=context();const fn=vm.runInNewContext(apply+';applyBackupObject',ctx);await assert.rejects(()=>fn({surfaceAppearance:{format:'tabloh-surface-appearance',version:1,profiles:{drive:{version:1,surface:'app'}}}}));assert.deepEqual(events,[]);});

test('the real app backup and restore carry Road layout separately from the Studio palette',async()=>{
 const from=context(),to=context(),mk=vm.runInNewContext(make+';makeBackupObject',from.ctx);
 A.saveProfile(from.storage,{...C.defaults,surface:'drive',theme:'luxury'});
 from.storage.setItem(A.keys.driveLayout,JSON.stringify({selected:'on-the-road',profiles:{'on-the-road':{layout:'on-the-road',side:'end',doNotExport:'synthetic-private'}},other:'synthetic-private'}));
 const serialized=JSON.stringify(await mk());
 assert.ok(!serialized.includes('synthetic-private'));
 const data=JSON.parse(serialized);
 assert.deepEqual(data.surfaceAppearance.roadLayout,{side:'end'});
 assert.equal(await vm.runInNewContext(apply+';applyBackupObject',to.ctx)(data,{owner:'fixture',epoch:1}),true);
 assert.deepEqual(JSON.parse(to.storage.getItem(A.keys.driveLayout)),{selected:'on-the-road',profiles:{'on-the-road':{layout:'on-the-road',side:'end'}}});
 assert.equal(A.loadProfile(to.storage,'drive').theme,'luxury');
});
test('Road-only backup needs no Studio profile, and old backups preserve the destination layout',async()=>{
 const from=context(),to=context(),road={selected:'on-the-road',profiles:{'on-the-road':{layout:'on-the-road',side:'start'}}};
 from.storage.setItem(A.keys.driveLayout,JSON.stringify(road));
 const data=await vm.runInNewContext(make+';makeBackupObject',from.ctx)();
 assert.deepEqual(Object.keys(data.surfaceAppearance.profiles),[]);
 const restore=vm.runInNewContext(apply+';applyBackupObject',to.ctx);
 assert.equal(await restore(data),true);
 assert.deepEqual(JSON.parse(to.storage.getItem(A.keys.driveLayout)),road);
 assert.equal(await restore({surfaceAppearance:{format:'tabloh-surface-appearance',version:1,profiles:{}}}),true);
 assert.deepEqual(JSON.parse(to.storage.getItem(A.keys.driveLayout)),road);
});
test('invalid Road input stops before record writes and conflicting local layout is retained',async()=>{
 const to=context(),restore=vm.runInNewContext(apply+';applyBackupObject',to.ctx),base={format:'tabloh-surface-appearance',version:1,profiles:{}};
 const local='{"selected":"hybrid","profiles":{}}';
 to.storage.setItem(A.keys.driveLayout,local);
 for(const roadLayout of [null,{side:'other'},{side:'end',extra:true}]) await assert.rejects(()=>restore({surfaceAppearance:{...base,roadLayout}}),/invalid-road-layout/);
 assert.deepEqual(to.events,[]);
 assert.equal(await restore({surfaceAppearance:{...base,roadLayout:{side:'end'}}}),true);
 assert.equal(to.storage.getItem(A.keys.driveLayout),local);
 assert.equal(to.alerts.length,1);
});

test('sync safety copy preserves original appearance without changing the records-only journal',async()=>{
 const from=context(), writes=[], op={owner:'fixture',epoch:1}, journal=source.slice(source.indexOf('function syncObject('),source.indexOf('function restoreChoices('));
 const local={settings:[{id:'googleProfile',value:'private'}, {id:'fuelPrices',value:{test:1}}],vehicles:[]};
 A.saveProfile(from.storage,{...C.defaults,surface:'drive',theme:'luxury'});
 from.storage.setItem(A.keys.driveLayout,JSON.stringify({selected:'on-the-road',profiles:{'on-the-road':{side:'end'}}}));
 let snapshots=0; from.ctx.dataServices.snapshot=async()=>{snapshots++;return local};
 from.ctx.dataServices.commitDriveSync=async()=>writes.push({type:'device'});
 Object.assign(from.ctx,{driveSyncBusy:false,document:{getElementById:()=>null},localStorage:from.storage,
  driveSession:{capture:async()=>op,assertOwner:async()=>{}},DRIVE_BACKUP_PREFIX:'backup-',crypto:{randomUUID:()=> 'qa'},
  listDriveBackups:async()=>[],writeSyncBackup:async (data,name,props)=>{writes.push({data,name,props});return {id:name}},
  TablohDriveSync:{journal:()=>({head:writes[1]?.name||null,files:new Map()}),plan:()=>({conflicts:[],changes:{added:0,updated:0,deleted:0}}),resolve:()=>({settings:[],vehicles:[]})},
  toast:()=>{},routePath:()=>{}});
 await vm.runInNewContext(make.slice(0,make.indexOf('async function driveFetch('))+journal+';driveSynchronize()',from.ctx);
 assert.equal(snapshots,1,'rescue must reuse the checked local snapshot');
 assert.equal(writes.length,3);
 assert.match(writes[0].name,/rescue/);
 assert.equal(writes[0].data.surfaceAppearance.profiles.drive.theme,'luxury');
 assert.equal(writes[0].data.surfaceAppearance.roadLayout.side,'end');
 assert.deepEqual(writes[0].data.stores.settings.map(x=>x.id),['fuelPrices']);
 assert.equal(local.settings.length,2,'rescue must not mutate the sync comparison snapshot');
 assert.equal(writes[1].props.tablohSync,'1');
 assert.equal(writes[1].data.surfaceAppearance,undefined);
 assert.equal(writes[2].type,'device');
});
test('restore offers full copies before records-only journal entries without dropping either',()=>{
 const start=source.indexOf('function restoreChoices('),end=source.indexOf('async function driveRestore(',start);
 const pick=vm.runInNewContext(source.slice(start,end)+';restoreChoices');
 const files=[{id:'new-journal',appProperties:{tablohSync:'1'}},{id:'rescue'},{id:'old-journal',appProperties:{tablohSync:'1'}},{id:'older-full'}];
 assert.deepEqual(Array.from(pick(files),x=>x.id),['rescue','older-full','new-journal','old-journal']);
 assert.equal(files[0].id,'new-journal');
});
