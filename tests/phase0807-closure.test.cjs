'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const T=require('../intelligence/trip-policy.js'),S=require('../intelligence/service-actions.js'),C=require('../intelligence/core.js');
const {recordedFuelEstimate}=require('../cockpit/obd-transports.js');
const {createNoticeInbox,createSession}=require('../cockpit/automation-center.js');
const {consumptionRow,GAUGES,gaugeSample}=require('../cockpit/instrument-profiles.js');
const now=100000,trip={id:'trip-a',vehicleId:'car-a',phase:'finished',startedAt:10000,endedAt:20000,statistics:true,distanceM:0,durationMs:10000,purpose:'custom',categoryLabel:'=test',notes:'\n@formula,"quoted"'};
test('automatic finish requires opt-in, the same running trip and fresh scoped zero RPM',()=>{
 const context={trip:{...trip,phase:'running'},vehicleId:'car-a',optIn:true,foreground:true,stationary:true,rpm:{connected:true,value:0,vehicleId:'car-a',at:now},now};
 assert.equal(T.canAutoFinish(context),true);
 for(const patch of [{optIn:false},{foreground:false},{stationary:false},{vehicleId:'car-b'},{trip:{...trip,phase:'paused'}},{trip:{...trip,phase:'running',error:'storage'}},{rpm:{...context.rpm,at:now-5001}},{rpm:{...context.rpm,at:now+1}},{rpm:{...context.rpm,vehicleId:'car-b'}},{rpm:{...context.rpm,value:1}},{rpm:{...context.rpm,connected:false}}])assert.equal(T.canAutoFinish({...context,...patch}),false,JSON.stringify(patch));
});
test('export has explicit units, preserves real zero and blocks spreadsheet formulas and route leakage',()=>{
 const text=T.csv({...trip,points:[{lat:30,lon:31}]},now);assert.ok(text.startsWith('\uFEFF'));assert.match(text,/'=test/);assert.match(text,/'\n@formula/);assert.match(text,/"0","10000"/);assert.doesNotMatch(text,/lat|lon|trip-a|car-a/);
 assert.throws(()=>T.csv({...trip,phase:'running'},now));assert.throws(()=>T.csv({...trip,endedAt:now+1},now));
 assert.doesNotMatch(T.csv({...trip,statistics:false},now),/"0","10000"/);
});
const rows=[{pid:'0D',value:60,unit:'km/h',at:10000},{pid:'5E',value:6,unit:'L/h',at:10000},{pid:'0D',value:60,unit:'km/h',at:15000},{pid:'5E',value:6,unit:'L/h',at:15000}];
test('trip fuel uses covered, deduplicated intervals and explicit estimated price without ledger writes',()=>{
 const capture={vehicleId:'car-a',rows};const estimate=T.fuel(trip,[capture,capture,{vehicleId:'other',rows:rows.map(x=>({...x,value:999}))}],recordedFuelEstimate,{vehicleId:'car-a',pricePerLitre:20});
 assert.equal(estimate.coveredMs,5000);assert.equal(estimate.coverage,.5);assert.ok(Math.abs(estimate.litres-6*5/3600)<1e-12);assert.equal(estimate.estimatedCost,estimate.litres*20);assert.equal(estimate.priceSource,'user-entered-estimate');
 assert.equal(T.fuel(trip,[capture],recordedFuelEstimate,{vehicleId:'other'}),null);
 assert.equal(T.fuel(trip,[{vehicleId:'car-a',rows:rows.slice(0,2)}],recordedFuelEstimate,{vehicleId:'car-a'}),null);
 const conflicting={vehicleId:'car-a',rows:[{...rows[1],value:10}]};assert.equal(T.fuel(trip,[capture,conflicting],recordedFuelEstimate,{vehicleId:'car-a'}),null);
 assert.equal(T.fuel(trip,[capture],recordedFuelEstimate,{vehicleId:'car-a',pricePerLitre:0}).estimatedCost,null);
});
test('eight instrument slots keep tyres unavailable and align fuel-flow with speed before calculating consumption',()=>{
 const values=[{pid:'0D',timestamp:now,reading:{unit:'km/h',value:50}},{pid:'5E',timestamp:now,reading:{unit:'L/h',value:2.5}}];
 assert.equal(GAUGES.length,8);assert.equal(consumptionRow(values,true,now).reading.value,5);assert.equal(consumptionRow(values,false,now),null);assert.equal(consumptionRow(values,true,now+5001),null);
 assert.equal(consumptionRow([{...values[0],reading:{unit:'km/h',value:0}},values[1]],true,now),null);
 assert.equal(consumptionRow([{...values[0],timestamp:now-2001},values[1]],true,now),null);
 const tyre=GAUGES.find(g=>g.pid==='tyre');assert.equal(gaugeSample(tyre,{pid:'tyre',timestamp:now,reading:{value:0,unit:'kPa'}},true,now),null);
});
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
test('notification persistence isolates vehicle scopes, read markers, cooldown and explicit deletion',()=>{
 let time=now;const storage=memory(),create=()=>createNoticeInbox(()=>time,{storage,requireScope:true});const inbox=create();assert.equal(inbox.add('mil'),false);inbox.setScope('car-a');assert.equal(inbox.add('mil'),true);inbox.readAll();
 const reloaded=create();reloaded.setScope('car-a');assert.equal(reloaded.list().length,1);assert.equal(reloaded.list('unread').length,0);assert.equal(reloaded.add('mil'),false);
 reloaded.setScope('car-b');assert.equal(reloaded.list().length,0);reloaded.add('disconnect');reloaded.setScope('car-a');assert.equal(reloaded.list()[0].kind,'mil');reloaded.clear();inbox.setScope('car-a');assert.equal(inbox.list().length,0);
 inbox.add('mil');time+=8*86400000;const expired=create();expired.setScope('car-a');assert.equal(expired.list().length,0);
});
test('actual automation actions require fresh stationary evidence; simulation never invokes an action',async()=>{
 let at=now,calls=0;const session=createSession({clock:()=>at,actionHandlers:{'media.pause':async()=>{calls++;return true}}});session.configure({version:1,enabled:true,rules:[{id:'r1',when:'vehicle.alert',action:'media.pause',condition:'always',enabled:true}]});
 assert.equal((await session.observe('vehicle-alert',{kind:'mil',at}))[0].result,'declined');assert.equal(calls,0);
 at+=61000;await session.observe('motion',{source:'gps',kmh:0,timestamp:at});assert.equal((await session.simulate('r1'))[0].result,'would-run');assert.equal(calls,0);
 assert.equal((await session.observe('vehicle-alert',{kind:'mil',at}))[0].result,'executed');assert.equal(calls,1);
});
test('service dispatcher serializes requests, has a bounded cooldown and rejects unknown commands',async()=>{
 let safe=true,count=0,release;const service=S.create({allowed:()=>safe,handlers:{'trip.pause':async check=>{count++;await new Promise(r=>release=r);return check()}}});const first=service.run('trip.pause');assert.equal(await service.run('trip.pause'),false);safe=false;release();assert.equal(await first,false);safe=true;assert.equal(await service.run('trip.pause'),false);assert.equal(await service.run('erase'),false);assert.equal(count,1);
 assert.equal(S.parse('إيقاف الرحلة مؤقتا؟'),'trip.pause');assert.equal(S.parse('recover GPS'),'gps.retry');assert.equal(S.parse('delete all data'),null);
});
test('Wi-Fi and USB matches describe connection profiles and never establish physical vehicle identity',()=>{
 const profiles=[{vehicleId:'car-a',adapter:{kind:'wifi',host:'192.168.0.10',port:35000}},{vehicleId:'car-b',adapter:{kind:'usb',id:'123'}}];
 const observe={...profiles[0].adapter,connected:true,at:now};let result=C.connectionProfileEvidence(profiles,observe,{now});assert.equal(result.state,'profile-match');assert.equal(result.physicalVehicleVerified,false);
 assert.equal(C.connectionProfileEvidence([...profiles,{...profiles[0],vehicleId:'car-c'}],observe,{now}).state,'ambiguous');assert.equal(C.connectionProfileEvidence(profiles,observe,{now,activeTripVehicleId:'car-b'}).state,'conflict');assert.equal(C.connectionProfileEvidence(profiles,{...observe,at:now-15001},{now}).state,'unknown');
 assert.equal(C.connectionProfileEvidence(profiles,{...profiles[1].adapter,connected:true,at:now},{now}).physicalVehicleVerified,false);
});
