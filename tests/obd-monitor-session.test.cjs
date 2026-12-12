'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const monitor=require('../assets/obd-monitor-session.js');
const store=require('../assets/obd-profile-store.js');
const now=Date.UTC(2026,11,10,10);
test('monitoring stays off until the user enables it',()=>{
 assert.equal(monitor.enabled(undefined),false);
 assert.equal(monitor.enabled({}),false);
 assert.equal(monitor.enabled({backgroundMonitor:true}),true);
 assert.equal(monitor.start({flags:{},vehicleId:'v1',now}),null);
 assert.equal(monitor.start({flags:{backgroundMonitor:true},now}),null);
 const session=monitor.start({flags:{backgroundMonitor:true},vehicleId:'v1',now});
 assert.equal(session.vehicleId,'v1');
 assert.equal(session.alerts,0);
});
test('a reading that never arrived is ignored instead of being filled in',()=>{
 const session=monitor.start({flags:{backgroundMonitor:true},vehicleId:'v1',now});
 const missing=monitor.ingest(session,{pid:'05',at:now},now);
 assert.deepEqual(missing.alerts,[]);
 assert.equal(missing.session.ignored,1);
 const stale=monitor.ingest(session,{pid:'05',value:120,at:now-monitor.STALE_MS-1},now);
 assert.deepEqual(stale.alerts,[]);
 const unknown=monitor.ingest(session,{pid:'99',value:1,at:now},now);
 assert.deepEqual(unknown.alerts,[]);
});
test('a breached threshold raises one alert and then respects the cooldown',()=>{
 const session=monitor.start({flags:{backgroundMonitor:true},vehicleId:'v1',now});
 const first=monitor.ingest(session,{pid:'05',value:112,at:now},now);
 assert.equal(first.alerts.length,1);
 const alert=first.alerts[0];
 assert.equal(alert.type,'threshold');
 assert.equal(alert.severity,'warning');
 assert.equal(alert.source,'monitor');
 assert.equal(alert.rule,'05');
 assert.equal(alert.limit,105);
 assert.equal(alert.direction,'high');
 assert.ok(store.normalizeAlert(alert),'the alert must pass the store validation');
 const again=monitor.ingest(first.session,{pid:'05',value:113,at:now+1000},now+1000);
 assert.deepEqual(again.alerts,[]);
 const later=monitor.ingest(again.session,{pid:'05',value:114,at:now+monitor.COOLDOWN_MS+1},now+monitor.COOLDOWN_MS+1);
 assert.equal(later.alerts.length,1);
 assert.equal(later.session.alerts,2);
});
test('a normal reading raises nothing and the low-side rule works',()=>{
 const session=monitor.start({flags:{backgroundMonitor:true},vehicleId:'v1',now});
 assert.deepEqual(monitor.ingest(session,{pid:'05',value:90,at:now},now).alerts,[]);
 const low=monitor.ingest(session,{pid:'42',value:11.1,at:now},now);
 assert.equal(low.alerts.length,1);
 assert.equal(low.alerts[0].direction,'low');
 assert.equal(low.alerts[0].limit,11.5);
 assert.deepEqual(monitor.ingest(session,{pid:'0C',value:3000,at:now},now).alerts,[]);
});
test('the session can be stopped and reports when it has gone quiet',()=>{
 const session=monitor.start({flags:{backgroundMonitor:true},vehicleId:'v1',now});
 const live=monitor.ingest(session,{pid:'05',value:90,at:now},now).session;
 assert.equal(monitor.active(live,now+1000),true);
 assert.equal(monitor.active(live,now+monitor.STALE_MS*5),false);
 const stopped=monitor.stop(live,now+2000);
 assert.equal(stopped.stoppedAt,now+2000);
 assert.equal(monitor.active(stopped,now+2000),false);
 assert.equal(monitor.stop(null),null);
});
test('the alert text names the rule, the reading and the limit in both languages',()=>{
 const session=monitor.start({flags:{backgroundMonitor:true},vehicleId:'v1',now});
 const alert=monitor.ingest(session,{pid:'05',value:112,at:now},now).alerts[0];
 assert.match(monitor.describe(alert,'ar').title,/حرارة التبريد/);
 assert.match(monitor.describe(alert,'en').detail,/112°C/);
 assert.equal(monitor.describe({rule:'zz',value:1},'ar'),null);
});
test('an explicitly stopped session does not accept or emit a queued reading',()=>{
 const session=monitor.start({flags:{backgroundMonitor:true},vehicleId:'v1',now});
 const stopped=monitor.stop(session,now+1);
 const received=monitor.ingest(stopped,{pid:'05',value:112,at:now+2},now+2);
 assert.equal(received.session,stopped);
 assert.deepEqual(received.alerts,[]);
});
test('a queued window event after Stop neither saves nor displays a new alert',()=>{
 const vm=require('node:vm'),fs=require('node:fs');
 const source=fs.readFileSync(require.resolve('../assets/obd-monitor-session.js'),'utf8');
 const listeners=new Map(),badge={textContent:''},saved=[];
 const sandbox={document:{documentElement:{lang:'en'},getElementById:()=>badge,addEventListener(){}},
  TablohObdMonitorFlags:{backgroundMonitor:true},
  TablohObdProfiles:{saveAlert:async(...args)=>{saved.push(args)}},
  addEventListener:(name,handler)=>listeners.set(name,handler)};
 vm.runInNewContext(source,sandbox);
 const event=(name,detail)=>listeners.get(name)({detail});
 event('tabloh-obd-monitor-start',{vehicleId:'v1'});
 assert.match(badge.textContent,/Monitoring on/);
 event('tabloh-obd-monitor-stop');
 assert.match(badge.textContent,/Monitoring is stopped/);
 event('tabloh-obd-reading',{pid:'05',value:112,at:Date.now()});
 assert.equal(saved.length,0);
 assert.match(badge.textContent,/Monitoring is stopped/);
 event('tabloh-obd-monitor-start',{vehicleId:'v1'});
 event('tabloh-obd-reading',{pid:'05',value:113,at:Date.now()});
 assert.equal(saved.length,1,'a deliberate new session can still save an alert');
 sandbox.TablohObdMonitorFlags={backgroundMonitor:false};
 event('tabloh-obd-reading',{pid:'42',value:11,at:Date.now()});
 assert.equal(saved.length,1,'disabling the flag also blocks queued readings');
});
