'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createBus,quality,createContext,createAutomation}=require('../intelligence/core.js');
const event=(at,id='a',type='app.start',source='app')=>({at,id,type,source});
test('events deduplicate, reject stale and reentrant events; subscriptions are disposable',()=>{
 let now=100000,calls=0,nested;
 const bus=createBus({clock:()=>now});
 const fn=()=>{calls++;nested=bus.publish(event(now,'nested')).status};
 const dispose=bus.subscribe('app.start',fn),disposeAll=bus.subscribe('*',fn);
 assert.equal(bus.publish(event(now)).status,'delivered');
 assert.equal(calls,1);assert.equal(nested,'reentrant');
 assert.equal(bus.publish(event(now)).status,'duplicate');
 assert.equal(bus.publish(event(now-31000,'old')).status,'invalid');
 dispose();disposeAll();bus.publish(event(now,'b'));assert.equal(calls,1);
});
test('event identity does not collide across sources and capacity is bounded',()=>{
 const now=100000,bus=createBus({clock:()=>now,maxEntries:2});
 assert.equal(bus.publish(event(now,'b:c','app.start','a')).status,'delivered');
 assert.equal(bus.publish(event(now,'c','app.start','a:b')).status,'delivered');
 assert.equal(bus.publish(event(now,'new')).status,'capacity');
});
test('bad GPS samples and purpose-specific accuracy',()=>{
 const now=100000,fix={latitude:30,longitude:31,accuracy:30,timestamp:now};
 assert.equal(quality(fix,{now,purpose:'parking'}),'limited');
 assert.equal(quality(fix,{now,purpose:'trip'}),'good');
 assert.equal(quality({...fix,approximate:true},{now}),'approximate');
 assert.equal(quality({...fix,timestamp:now-16000},{now}),'stale');
 assert.equal(quality({...fix,latitude:91},{now}),'unavailable');
});
test('movement requires continuous vehicle evidence; stale or missing data is unknown',()=>{
 let now=100000;const ctx=createContext({clock:()=>now});
 const sample=(vehicleConfirmed=true,speedKmh=25)=>ctx.update({at:now,source:'gps',locationQuality:'good',speedKmh,vehicleConfirmed});
 assert.equal(sample(false).state,'possible-motion');now+=9000;
 assert.equal(sample().state,'possible-motion');now+=9000;
 assert.equal(sample().state,'driving');assert.equal(ctx.snapshot().driverConfirmed,false);
 now+=1000;assert.equal(sample(true,0).state,'temporary-stop');
 now+=16000;assert.equal(ctx.snapshot().state,'unknown');
 assert.equal(ctx.update({at:now,source:'gps',speedKmh:50,locationQuality:'limited'}).state,'unknown');
});
test('stop grace does not end trip on a brief stop',()=>{
 let now=100000;const ctx=createContext({clock:()=>now,stopMs:30000});
 const sample=speedKmh=>ctx.update({at:now,source:'obd',obdFresh:true,speedKmh,vehicleConfirmed:true});
 sample(30);now+=9000;sample(30);now+=1000;assert.equal(sample(0).state,'temporary-stop');
 for(let i=0;i<3;i++){now+=10000;sample(0)}
 assert.equal(ctx.snapshot().state,'possible-trip-end');
});
test('automation is disabled by default; unknown conditions, simulation and dedup',async()=>{
 let now=100000,count=0;const a=createAutomation({clock:()=>now,handlers:{notify:()=>{count++;return true}}});
 a.setRules([{id:'a',when:'app.start',action:'notify',conditions:[{key:'internet',equals:true}],enabled:true}]);
 const e=event(now);assert.equal((await a.run(e))[0].result,'disabled');
 assert.equal((await a.run(e,{internet:true},{dryRun:true}))[0].result,'would-run');
 assert.equal(count,0);assert.equal(a.history().length,0);
 a.setEnabled(true);assert.equal((await a.run(e,{}))[0].result,'unknown-condition');
 assert.equal((await a.run(e,{internet:false}))[0].result,'condition-false');
 assert.equal((await a.run(e,{internet:true}))[0].result,'executed');
 assert.equal((await a.run(e,{internet:true}))[0].result,'duplicate');assert.equal(count,1);
 a.clearHistory();assert.equal(a.history().length,0);
});
test('rule conflicts, cooldown, unsafe and unsupported actions',async()=>{
 let now=100000;const a=createAutomation({clock:()=>now,handlers:{'suggest.drive':()=>true,'suggest.autohome':()=>true}});
 const rule=(id,action,priority=0)=>({id,when:'app.start',action,priority,enabled:true,conditions:[]});
 assert.throws(()=>a.setRules([rule('bad','ecu.clear')]),/invalid-rule/);
 a.setRules([rule('one','suggest.drive',10),rule('two','suggest.autohome'),rule('three','sync.request')]);
 a.setEnabled(true);
 assert.deepEqual((await a.run(event(now))).map(x=>x.result),['executed','unsupported','conflict']);
 assert.equal((await a.run(event(now,'b')))[0].result,'cooldown');
});
test('handler failures do not leak details; history is bounded',async()=>{
 let now=100000;const a=createAutomation({clock:()=>now,maxHistory:2,cooldownMs:0,handlers:{notify:()=>{throw Error('secret')}}});
 a.setRules([{id:'a',when:'app.start',action:'notify',enabled:true,conditions:[]}]);a.setEnabled(true);
 for(let i=0;i<3;i++){assert.equal((await a.run(event(now,String(i))))[0].result,'failed')}
 assert.equal(a.history().length,2);assert.ok(!JSON.stringify(a.history()).includes('secret'));
});

test('vehicle recognition requires a recent connected explicit adapter binding and never resolves ambiguity',()=>{
 const {recognizeVehicle}=require('../intelligence/core.js');
 const now=100000,observation={kind:'classic',id:'AA:BB:CC:DD:EE:FF',connected:true,at:now};
 const profiles=[{vehicleId:'car-a',adapter:{kind:'classic',id:'aa:bb:cc:dd:ee:ff'}}];
 assert.deepEqual(recognizeVehicle(profiles,observation,{now}),{state:'candidate',reason:'matching-adapter',vehicleId:'car-a'});
 assert.equal(recognizeVehicle(profiles,{...observation,at:now-15001},{now}).state,'unknown');
 assert.equal(recognizeVehicle(profiles,{...observation,connected:false},{now}).state,'unknown');
 assert.equal(recognizeVehicle(profiles,{...observation,kind:'wifi'},{now}).reason,'identity-unverified');
 assert.equal(recognizeVehicle(profiles,{...observation,id:'Car Bluetooth'},{now}).state,'unknown');
 assert.equal(recognizeVehicle([...profiles,{...profiles[0],vehicleId:'car-b'}],observation,{now}).state,'ambiguous');
 assert.equal(recognizeVehicle(profiles,observation,{now,activeTripVehicleId:'car-b'}).state,'conflict');
 assert.doesNotMatch(JSON.stringify(recognizeVehicle(profiles,observation,{now})),/AA:BB/i);
});
test('all eight automation starter templates are valid, opt-in and independently editable',async()=>{
 const {automationTemplates,createAutomation}=require('../intelligence/core.js');
 const now=100000,rules=automationTemplates(),a=createAutomation({clock:()=>now,handlers:{'suggest.autohome':()=>{throw Error('must not run')}}});
 assert.equal(rules.length,8);
 assert.ok(rules.every(r=>r.enabled===false));
 a.setRules(rules);a.setEnabled(true);
 assert.deepEqual(await a.run(event(now,'template','bluetooth.connected')),[]);
 rules[0].enabled=true;assert.equal(automationTemplates()[0].enabled,false);
});

test('GPS quality accepts native lat/lon and rejects conflicting aliases or approximate permission',()=>{
 const {quality,selectedSpeed}=require('../intelligence/core.js'),now=100000,fix={lat:30,lon:31,accuracy:12,timestamp:now};
 assert.equal(quality(fix,{now}),'good');
 assert.equal(quality({...fix,latitude:30,longitude:31},{now}),'good');
 assert.equal(quality({...fix,latitude:29},{now}),'unavailable');
 assert.equal(quality({...fix,lon:181},{now}),'unavailable');
 assert.equal(quality({...fix,approximatePermission:true},{now}),'approximate');
 assert.equal(quality({...fix,timestamp:now-15001},{now}),'stale');
 assert.deepEqual(selectedSpeed({source:'gps',kmh:2,timestamp:now-5000},now),{at:now-5000,motion:'stationary'});
 assert.deepEqual(selectedSpeed({source:'obd',kmh:2.1,timestamp:now},now),{at:now,motion:'moving'});
 for(const value of [null,{source:'unknown',kmh:0,timestamp:now},{source:'gps',kmh:0,timestamp:now-5001},{source:'obd',kmh:0,timestamp:now+1},{source:'gps',kmh:-1,timestamp:now}])assert.equal(selectedSpeed(value,now),null);
});

test('invalidating an in-flight context drops its result and prevents later rules from acting',async()=>{
 let unblock;const invoked=[];
 const engine=createAutomation({clock:()=>100000,handlers:{
  notify:()=>{invoked.push('notify');return new Promise(resolve=>{unblock=resolve})},
  'suggest.health':()=>{invoked.push('health');return true}
 }});
 const rule=(id,action,priority)=>({id,when:'app.start',action,priority,enabled:true,conditions:[]});
 engine.setRules([rule('first','notify',10),rule('second','suggest.health',0)]);
 engine.setEnabled(true);
 const pending=engine.run(event(100000));
 assert.deepEqual(invoked,['notify']);
 engine.invalidate();unblock(true);
 assert.deepEqual(await pending,[]);
 assert.deepEqual(engine.history(),[]);
 assert.deepEqual(invoked,['notify']);
 assert.equal((await engine.run(event(100000,'fresh')))[1].result,'executed');
});
test('turning automation off and back on cannot revive earlier in-flight rules',async()=>{
 let unblock;const fired=[];
 const engine=createAutomation({clock:()=>100000,handlers:{
  notify:()=>new Promise(resolve=>{unblock=resolve}),
  'suggest.health':()=>{fired.push('old-context');return true}
 }});
 engine.setRules([
  {id:'first',when:'app.start',action:'notify',priority:1,enabled:true,conditions:[]},
  {id:'second',when:'app.start',action:'suggest.health',enabled:true,conditions:[]}
 ]);
 engine.setEnabled(true);
 const pending=engine.run(event(100000));
 engine.setEnabled(false);engine.setEnabled(true);unblock(true);
 assert.deepEqual(await pending,[]);
 assert.deepEqual(fired,[]);
 assert.deepEqual(engine.history(),[]);
});
