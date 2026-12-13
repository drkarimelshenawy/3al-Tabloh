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

test('handoff must match a fresh stored profile and unique Bluetooth binding without changing Garage',async()=>{
 const {verifyHandoffBinding}=require('../cockpit/obd-transports.js');
 const core=require('../intelligence/core.js'),now=100000,key='a'.repeat(64);
 const saved={vehicle:'car-a',transport:'classic',key,at:now};
 const profile={kind:'classic',id:'AA:BB:CC:DD:EE:FF'};
 const binding={vehicleId:'car-a',adapter:profile};
 const api={read:async()=>profile,adapterFingerprint:async()=>key,adapterBindings:async()=>[binding],current:async()=>'car-a'};
 assert.equal(await verifyHandoffBinding(saved,'car-a',api,core,()=>now),true);
 for(const patch of [{key:null},{at:now-15001},{at:now+1},{vehicle:'car-b'},{transport:'wifi'}])assert.equal(await verifyHandoffBinding({...saved,...patch},'car-a',api,core,()=>now),false);
 for(const patch of [{adapterFingerprint:async()=>'b'.repeat(64)},{adapterBindings:async()=>[binding,{...binding,vehicleId:'car-b'}]},{current:async()=>'car-b'},{read:async()=>{throw Error('private')}}])assert.equal(await verifyHandoffBinding(saved,'car-a',{...api,...patch},core,()=>now),false);
 assert.equal(await verifyHandoffBinding(saved,'car-a',api,null,()=>now),false);
 const fs=require('node:fs'),path=require('node:path'),html=fs.readFileSync(path.join(__dirname,'../diagnostics/index.html'),'utf8');
 assert.ok(html.indexOf('../intelligence/core.js')>=0&&html.indexOf('../intelligence/core.js')<html.indexOf('../cockpit/obd-transports.js'));
});
test('service edges work independently of automation and quiet inbox retains warnings',async()=>{
 const {createSession,createNoticeInbox}=require('../cockpit/automation-center.js');
 let now=100000;const events=[],inbox=createNoticeInbox(()=>now);
 const session=createSession({clock:()=>now,onEvent:e=>events.push(e),onSuggestion:()=>{throw Error('unexpected suggestion')}});
 await session.observe('network',true);assert.deepEqual(await session.observe('network',false),[]);
 assert.deepEqual(events,[{type:'internet.lost',at:now}]);assert.equal(session.history().length,0);
 assert.equal(inbox.add(events[0].type,now),true);
 inbox.setQuiet(true);assert.equal(inbox.add('gps.restored',now),false);assert.equal(inbox.add('mil',now),true);
 assert.equal(inbox.list('unread').length,2);inbox.readAll();assert.equal(inbox.list('unread').length,0);
 inbox.setQuiet(false);assert.equal(inbox.add('gps.restored',now),true);
 assert.equal(inbox.add('gps.lost',-1),false);
});

test('optional retained notices are bounded, expiring and device-only',()=>{
 const {createNoticeInbox,normalizeDeviceNotices}=require('../cockpit/automation-center.js');
 const now=8*86400000,age=7*86400000;
 const raw=[{kind:'gps.lost',at:now-100,read:false,secret:'private'},{kind:'gps.lost',at:now-100,read:true},{kind:'mil',at:now,read:false},{kind:'navigation.ended',at:now,read:false},{kind:'internet.lost',at:now-age-1,read:false},{kind:'power.changed',at:now+1,read:false},{kind:'gps.restored',at:now,read:false}];
 const rows=normalizeDeviceNotices(raw,now);
 assert.deepEqual(rows,[{kind:'gps.lost',at:now-100,read:true},{kind:'gps.restored',at:now,read:false}]);
 const inbox=createNoticeInbox(()=>now);inbox.restoreDevice(rows);assert.equal(inbox.list('unread').length,1);
 assert.equal(inbox.add('mil',now),true);assert.equal(inbox.add('gps.lost',now),false);
 assert.deepEqual(inbox.deviceSnapshot(),rows);inbox.readAll();assert.equal(inbox.deviceSnapshot().every(x=>x.read),true);
 inbox.clear();assert.deepEqual(inbox.deviceSnapshot(),[]);
 assert.equal(normalizeDeviceNotices(Array.from({length:60},(_,i)=>({kind:'gps.lost',at:now-i,read:false})),now).length,30);
});

test('changing vehicles clears vehicle and trip notices but keeps redacted device history',()=>{
 const now=8*86400000;
 const inbox=createNoticeInbox(()=>now);
 inbox.add('gps.lost',now);inbox.add('internet.lost',now);
 inbox.add('mil',now);inbox.add('navigation.ended',now);inbox.add('suggest.trip.end',now);
 const internet=inbox.list().find(row=>row.kind==='internet.lost');
 inbox.read(internet.id);
 const retained=inbox.deviceSnapshot();
 inbox.clearVehicleContext();
 assert.deepEqual(inbox.deviceSnapshot(),retained);
 assert.deepEqual(inbox.list().map(row=>row.kind).sort(),['gps.lost','internet.lost']);
 assert.equal(inbox.list().find(row=>row.kind==='internet.lost').id,internet.id);
 assert.equal(inbox.list().find(row=>row.kind==='internet.lost').read,true);
 assert.equal(inbox.add('gps.lost',now),false,'a device notification keeps its cooldown');
 assert.equal(inbox.add('mil',now),true,'a new vehicle is not subject to prior vehicle cooldown');
});
