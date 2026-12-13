'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createNoticeInbox}=require('../cockpit/automation-center.js');
const {recognizeVehicle}=require('../intelligence/core.js');
const {adapterBindings}=require('../assets/obd-profile-store.js');
test('local notice inbox accepts only supported categories with bounded time and cooldown',()=>{
 let now=100000;const inbox=createNoticeInbox(()=>now);
 assert.equal(inbox.add('mil'),true);assert.equal(inbox.add('mil'),false);
 assert.equal(inbox.add('private-code'),false);assert.equal(inbox.add('new-codes',now+1),false);
 assert.equal(inbox.add('disconnect',now-30001),false);
 assert.equal(inbox.add('suggest.maps'),true);
 assert.equal(inbox.list()[0].severity,'warning');assert.equal(inbox.list('unread').length,2);
 const first=inbox.list()[0];inbox.read(first.id);assert.equal(inbox.list('unread').length,1);
 first.kind='modified';assert.equal(inbox.list('warning')[0].kind,'mil');
 for(let i=0;i<40;i++){now+=90001;inbox.add('mil')}
 assert.equal(inbox.list().length,30);inbox.clear();assert.equal(inbox.list().length,0);
});
test('adapter bindings use existing garage read-only transaction and do not write profiles',async()=>{
 const requests=[],cars=[{id:'car-a'},{id:'car-b'},{id:'car-c'}],profiles={'obdAdapter:car-a':{kind:'classic',id:'AA:BB:CC:DD:EE:FF',label:'private'},'obdAdapter:car-b':{kind:'wifi',host:'private'},'obdAdapter:car-c':{kind:'ble',id:'11:22:33:44:55:66'}};
 let closed=0,tx;
 const old=globalThis.TablohActiveVehicle;
 globalThis.TablohActiveVehicle={open:async()=>({close(){closed++},transaction(stores,mode){assert.deepEqual(stores,['vehicles','settings']);assert.equal(mode,'readonly');tx={objectStore(name){return name==='vehicles'?{getAll(query,count){assert.equal(count,1001);const req={result:cars};requests.push(req);return req}}:{get(key){const req={result:{value:profiles[key]}};requests.push(req);return req}}}};return tx}})};
 try{
  const promise=adapterBindings();await Promise.resolve();
  requests[0].onsuccess();for(const req of requests.slice(1))req.onsuccess();tx.oncomplete();
  const rows=await promise;assert.deepEqual(rows,[{vehicleId:'car-a',adapter:{kind:'classic',id:'AA:BB:CC:DD:EE:FF'}},{vehicleId:'car-c',adapter:{kind:'ble',id:'11:22:33:44:55:66'}}]);
  assert.equal(closed,1);const at=Date.now();
  assert.equal(recognizeVehicle(rows,{kind:'classic',id:'AA:BB:CC:DD:EE:FF',at,connected:true},{now:at}).vehicleId,'car-a');
 }finally{globalThis.TablohActiveVehicle=old}
});
test('live connection recognition precedes measurements and saved profile write; local notice payload is redacted',()=>{
 const fs=require('node:fs'),path=require('node:path');const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
 const s=read('cockpit/obd-transports.js'),anchor=s.indexOf('const observedAt=Date.now();',s.indexOf('connect.addEventListener(\'click\''));
 assert.ok(anchor>0);assert.ok(s.indexOf('recognizeVehicle(await root.TablohObdProfiles.adapterBindings()',anchor)>anchor);
 assert.ok(s.indexOf('if(!preserveProfile)void root.TablohObdProfiles.write',anchor)>anchor);
 assert.ok(s.includes("automatic&&(recognition.state!=='candidate'||recognition.vehicleId!==vehicle)"));
 assert.ok(read('cockpit/smart-obd-alerts.js').includes("detail:{kind:type,at:now}"));
 assert.ok(read('cockpit/automation-center.js').includes("inboxPanel.dataset.localNotificationCenter='true'"));
});
