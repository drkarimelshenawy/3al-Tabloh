'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const gps=require('../cockpit/gps-speed.js');
const read=p=>fs.readFileSync(p,'utf8');
test('GPS speed derives only from fresh, accurate, real sensor speed',()=>{
 const now=1780000000000;
 const make=(speed,accuracy=8,timestamp=now)=>({timestamp,coords:{speed,accuracy}});
 assert.equal(gps.speedKmh(make(0),now),0);
 assert.equal(gps.speedKmh(make(10),now),36);
 assert.equal(gps.speedKmh(make(10.25),now),37);
 for(const value of [null,NaN,-1,Infinity,'10',101])assert.equal(gps.speedKmh(make(value),now),null);
 for(const accuracy of [-1,NaN,Infinity,50.1])assert.equal(gps.speedKmh(make(20,accuracy),now),null);
 assert.equal(gps.speedKmh(make(5,8,now-16000),now),null);
 assert.equal(gps.speedKmh(make(5,8,now+2500),now),null);
 assert.equal(gps.speedKmh(null,now),null);
 assert.equal(gps.speedKmh({},now),null);
});
test('GPS session is opt-in, requests precise permission and stops active watch',async()=>{
 const events=[],calls=[];
 let cb;
 const mock={
  async checkPermissions(){calls.push('check');return {location:'prompt'};},
  async requestPermissions(request){assert.deepEqual(request,{permissions:['location']});calls.push('request');return {location:'granted'};},
  async watchPosition(options,callback){assert.equal(options.enableHighAccuracy,true);assert.equal(options.maximumAge,10000);calls.push('watch');cb=callback;return 'watch-1';},
  async clearWatch({id}){calls.push('clear:'+id);}
 };
 const session=gps.createSession(mock,e=>events.push(e),()=>100000);
 assert.equal(session.isActive(),false);
 assert.deepEqual(calls,[]);
 assert.equal(await session.start(),true);
 cb({timestamp:100000,coords:{speed:20,accuracy:8}});
 assert.equal(events.at(-1).kmh,72);
 assert.equal(session.isActive(),true);
 await session.stop();
 assert.equal(events.at(-1).phase,'stopped');
 cb({timestamp:100000,coords:{speed:90,accuracy:7}});
 assert.equal(events.at(-1).phase,'stopped','late callback may not re-enable speed');
 assert.deepEqual(calls,['check','request','watch','clear:watch-1']);
});
test('GPS session refuses permission denial and cannot activate while stop occurs during request',async()=>{
 const events=[];
 const denied={checkPermissions:async()=>({location:'denied'}),requestPermissions:async()=>({location:'denied'}),watchPosition:async()=>{throw Error('should not watch');},clearWatch:async()=>{}};
 const deniedSession=gps.createSession(denied,e=>events.push(e));
 assert.equal(await deniedSession.start(),false);
 assert.equal(events.at(-1).phase,'denied');
 let resolvePermission;
 let watches=0;
 const pending={
  checkPermissions:()=>new Promise(resolve=>{resolvePermission=resolve}),
  requestPermissions:async()=>({location:'granted'}),
  watchPosition:async()=>{watches++;return 'bad-watch';},
  clearWatch:async()=>{}
 };
 const s=gps.createSession(pending,e=>events.push(e));
 const waiting=s.start();
 await s.stop();
 resolvePermission({location:'granted'});
 assert.equal(await waiting,false);
 assert.equal(watches,0,'stopped session must not open a delayed watch');
});
test('GPS late watch resolution is immediately cleared after user stop',async()=>{
 const cleared=[];
 let resolveWatch;
 const mock={
  checkPermissions:async()=>({location:'granted'}),
  requestPermissions:async()=>({location:'granted'}),
  watchPosition:()=>new Promise(resolve=>{resolveWatch=resolve}),
  clearWatch:async({id})=>{cleared.push(id)}
 };
 const s=gps.createSession(mock,()=>{});
 const starting=s.start();
 // Let permission microtasks reach watchPosition before resolving it.
 await Promise.resolve();await Promise.resolve();await Promise.resolve();
 await s.stop();
 resolveWatch('delayed-id');
 assert.equal(await starting,false);
 assert.deepEqual(cleared,['delayed-id']);
});
test('GPS Android plugin and UI are packaged but PWA never silently accesses location',()=>{
 const html=read('cockpit/index.html'),pkg=JSON.parse(read('package.json')),sw=read('sw.js'),ci=read('.github/workflows/android-capacitor-debug.yml');
 for(const id of ['gpsPanel','gpsStart','gpsStop','gpsStatus','gpsDescription'])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(html,/gps-speed\.js\?v=8/);
 assert.match(html,/gps-speed\.css\?v=1/);
 assert.equal(pkg.dependencies['@capacitor/geolocation'],'8.2.5');
 assert.match(pkg.scripts.check,/node --check cockpit\/gps-speed.js/);
 assert.match(sw,/cockpit\/gps-speed\.js\?v=8/);
 assert.match(sw,/cockpit\/gps-speed\.css\?v=1/);
 assert.match(ci,/feat\/v4-cockpit-gps-speed-20261123/);
 const code=read('cockpit/gps-speed.js');
 for(const name of ['checkPermissions','requestPermissions','watchPosition','clearWatch','visibilitychange','pagehide'])
  assert.ok(code.includes(name),name);
 assert.doesNotMatch(code,/fetch\s*\(|XMLHttpRequest|WebSocket|localStorage|indexedDB|navigator\.geolocation|setInterval|ACCESS_BACKGROUND_LOCATION/);
});

test('GPS watch error remains user-stoppable and does not fabricate a reading',async()=>{
 let onUpdate,clearId=null;
 const events=[];
 const plugin={
  checkPermissions:async()=>({location:'granted'}),
  requestPermissions:async()=>({location:'granted'}),
  watchPosition:async(options,callback)=>{onUpdate=callback;return 'watch-error';},
  clearWatch:async({id})=>{clearId=id;}
 };
 const session=gps.createSession(plugin,e=>events.push(e));
 assert.equal(await session.start(),true);
 onUpdate(null,new Error('GPS disabled'));
 assert.deepEqual(events.at(-1),{phase:'error-active',kmh:null});
 assert.equal(session.isActive(),true,'error does not silently end an active native watch');
 await session.stop();
 assert.equal(clearId,'watch-error');
 assert.equal(session.isActive(),false);
});

test('generated Android manifest injects foreground precise/coarse GPS permission without excluding head units',()=>{
 const inject=read('scripts/inject-obd-wifi-native.cjs');
 assert.ok(inject.includes("'ACCESS_COARSE_LOCATION','ACCESS_FINE_LOCATION'"));
 assert.ok(inject.includes('android.hardware.location.gps'));
 assert.ok(inject.includes('android:required="false"'));
 assert.ok(inject.includes('android\\.permission\\.ACCESS_FINE_LOCATION'));
 assert.doesNotMatch(inject,/\['android\.permission\.ACCESS_FINE_LOCATION',' android:maxSdkVersion="30"'\]/);
 assert.doesNotMatch(inject,/ACCESS_BACKGROUND_LOCATION/);
});

test('GPS UI keeps Stop enabled after an active watch error',async()=>{
 const vm=require('node:vm');let init,callback,cleared;
 const element=()=>({disabled:false,textContent:'',setAttribute(){},addEventListener(name,fn){this[name]=fn;}});
 const start=element(),stop=element(),status=element(),description=element(),number=element(),dial=element();dial.querySelector=()=>number;
 const elements={gpsStart:start,gpsStop:stop,gpsStatus:status,gpsDescription:description};
 const document={documentElement:{lang:'en'},visibilityState:'visible',getElementById:id=>elements[id],querySelector:()=>dial,addEventListener(name,fn){if(name==='DOMContentLoaded')init=fn;}};
 const plugin={checkPermissions:async()=>({location:'granted'}),requestPermissions:async()=>({location:'granted'}),watchPosition:async(o,cb)=>{callback=cb;return 'watch-ui';},clearWatch:async({id})=>{cleared=id;}};
 vm.runInNewContext(read('cockpit/gps-speed.js'),{document,TablohNativeApp:true,Capacitor:{Plugins:{Geolocation:plugin}},setTimeout,clearTimeout,addEventListener(){}});init();start.click();await new Promise(resolve=>setImmediate(resolve));
 callback(null,Error('GPS disabled'));assert.equal(start.disabled,true);assert.equal(stop.disabled,false);assert.equal(number.textContent,'—');stop.click();await new Promise(resolve=>setImmediate(resolve));assert.equal(cleared,'watch-ui');assert.equal(start.disabled,false);
});

test('auto-resume for a previously enabled map does not request Android location permission',async()=>{
 let requests=0,watches=0,granted=false;
 const events=[];
 const session=gps.createSession({checkPermissions:async()=>({location:granted?'granted':'prompt'}),
  requestPermissions:async()=>{requests++;return {location:'granted'}},
  watchPosition:async()=>String(++watches),clearWatch:async()=>{}},x=>events.push(x));
 assert.equal(await session.start(false),false);assert.equal(requests,0);assert.equal(watches,0);
 assert.equal(events.at(-1).phase,'denied');
 granted=true;assert.equal(await session.start(false),true);assert.equal(watches,1);assert.equal(requests,0);
 await session.stop();
});

function nativeWatchFixture(){
 let callback,current=100000,id=0,requests=0;
 const events=[],jobs=new Map(),sequence=[];
 const timers={
  setTimeout(fn,ms){jobs.set(ms,fn);return ms;},
  clearTimeout(ms){jobs.delete(ms);}
 };
 const plugin={
  checkPermissions:async()=>({location:'granted'}),
  requestPermissions:async()=>{requests++;return {location:'granted'};},
  watchPosition:async(options,cb)=>{assert.ok(options.timeout>options.interval);callback=cb;sequence.push('watch:'+String(++id));return String(id);},
  clearWatch:async({id})=>sequence.push('clear:'+id)
 };
 const session=gps.createSession(plugin,e=>events.push(e),()=>current,timers);
 const update=(accuracy,speed=null,timestamp=current)=>callback({timestamp,coords:{latitude:30.04,longitude:31.23,accuracy,speed,heading:60}});
 const timeout=()=>callback(null,{code:'OS-PLUG-GLOC-0010'});
 const run=async ms=>{const job=jobs.get(ms);assert.equal(typeof job,'function');jobs.delete(ms);job();await new Promise(resolve=>setImmediate(resolve));};
 return {session,events,jobs,sequence,update,timeout,run,advance:ms=>{current+=ms},requests:()=>requests};
}
test('fresh map coordinates do not require speed; moderate accuracy is map-only and briefly poor samples cannot replace a fresh precise fix',async()=>{
 const f=nativeWatchFixture(),latest=()=>f.events.at(-1);
 await f.session.start(false);
 f.update(110,25);assert.equal(latest().phase,'approximate');assert.equal(latest().mapFix.accuracy,110);
 assert.equal(latest().fix,null);assert.equal(latest().mapFix.heading,null);assert.equal(latest().kmh,null);
 f.advance(100);f.update(12);assert.equal(latest().phase,'located');assert.equal(latest().fix.accuracy,12);
 f.advance(2000);f.update(175);assert.equal(latest().mapFix.accuracy,12);assert.equal(latest().kmh,null);
 f.advance(16000);f.update(175);assert.equal(latest().phase,'weak');assert.equal(latest().mapFix,null);
});
test('native timeout replaces the watch serially without a permission prompt, keeps a fresh map and recovers automatically',async()=>{
 const f=nativeWatchFixture(),latest=()=>f.events.at(-1);
 await f.session.start(false);f.update(12,3);f.timeout();f.timeout();
 assert.equal(latest().phase,'recovering');assert.equal(latest().fix.accuracy,12);assert.equal(latest().kmh,null);
 assert.equal(f.jobs.size,1);await f.run(2000);
 assert.deepEqual(f.sequence,['watch:1','clear:1','watch:2']);assert.equal(f.requests(),0);
 assert.ok(!f.events.some(e=>e.phase==='stopped'));
 f.advance(1000);f.update(15);assert.equal(latest().phase,'located');
 f.timeout();f.advance(100);f.update(11);assert.deepEqual([...f.jobs.keys()],[15001],'a fresh fix cancels restart and rearms the health deadline');
 f.timeout();await f.session.stop();
 assert.equal(f.jobs.size,0);assert.equal(latest().phase,'stopped');
});
test('automatic native retry is bounded and leaves a real timeout actionable',async()=>{
 const f=nativeWatchFixture();
 await f.session.start(false);
 for(const ms of [2000,5000,10000]){f.timeout();await f.run(ms);}
 f.timeout();assert.equal(f.events.at(-1).phase,'error-active');assert.equal(f.jobs.size,0);
 assert.deepEqual(f.sequence,['watch:1','clear:1','watch:2','clear:2','watch:3','clear:3','watch:4']);
 await f.session.stop();assert.equal(f.sequence.at(-1),'clear:4');
});

test('heading falls back to measured forward travel only after displacement clears GPS uncertainty',()=>{
 const tracker=gps.createCourseTracker();
 const f=(lat,lon,elapsed,accuracy=5,heading=null)=>({lat,lon,timestamp:100000+elapsed,accuracy,heading});
 assert.equal(tracker.direction(f(30,31,0),8),null);
 assert.equal(tracker.direction(f(30,31.00002,1000),8),null,'jitter is not direction');
 const east=tracker.direction(f(30,31.00022,3000),8);
 assert.ok(Math.abs(east-90)<1,'course should point east');
 assert.equal(tracker.direction(f(30,31.00023,4000),0),null,'stopped marker is a dot');
 assert.equal(tracker.direction(f(30,31.0005,5000),null),null,'no evidence of current motion');
 assert.equal(tracker.direction(f(30,31.001,6000,5,274),8),274,'real sensor course takes precedence');
 assert.equal(tracker.direction(f(30,31.00101,7000,35),8),null,'no course from noisy fallback');
 assert.equal(tracker.direction(f(40,51,8000),8),null,'new anchor only');
 assert.equal(tracker.direction(f(40,52,10000),8),null,'GPS jump must not look like travel');
});

test('restarting waits for the previous native watch to clear after a delayed start',async()=>{
 let resolveWatch;
 const events=[];
 let opens=0;
 const plugin={
  checkPermissions:async()=>({location:'granted'}),
  requestPermissions:async()=>({location:'granted'}),
  watchPosition:()=>{
   const id=String(++opens);events.push('watch:'+id);
   return id==='1'?new Promise(resolve=>{resolveWatch=resolve}):Promise.resolve(id);
  },
  clearWatch:async({id})=>{events.push('clear:'+id)}
 };
 const session=gps.createSession(plugin,()=>{});
 const first=session.start();
 await new Promise(resolve=>setImmediate(resolve));
 await session.stop();
 const second=session.start();
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(events,['watch:1']);
 resolveWatch('1');
 assert.equal(await first,false);
 assert.equal(await second,true);
 assert.deepEqual(events,['watch:1','clear:1','watch:2']);
 await session.stop();
});


test('a silent Android watch expires, clears its old handle and accepts a fresh fix after replacement',async()=>{
 const f=nativeWatchFixture();
 await f.session.start(false);
 f.update(7,11);
 f.advance(15001);
 await f.run(15001);
 assert.equal(f.events.at(-1).phase,'recovering');
 assert.equal(f.events.at(-1).fix,null);
 await f.run(2000);
 assert.deepEqual(f.sequence,['watch:1','clear:1','watch:2']);
 f.update(7,11);
 assert.equal(f.events.at(-1).phase,'tracking');
 await f.session.stop();
});

test('a pending native registration cannot keep the interface waiting or open a duplicate watch',async()=>{
 let resolveWatch,watchCount=0;
 const events=[],timers=new Map(),cleared=[];
 const plugin={
  checkPermissions:async()=>({location:'granted'}),
  requestPermissions:async()=>({location:'granted'}),
  watchPosition(){watchCount++;return watchCount===1?new Promise(resolve=>{resolveWatch=resolve}):Promise.resolve('new');},
  clearWatch:async({id})=>{cleared.push(id);}
 };
 const session=gps.createSession(plugin,event=>events.push(event),Date.now,{
  setTimeout(callback,delay){timers.set(delay,callback);return delay;},
  clearTimeout(delay){timers.delete(delay);}
 });
 const first=session.start(),tick=()=>new Promise(resolve=>setImmediate(resolve));
 await tick();
 timers.get(15001)();
 assert.equal(events.at(-1).phase,'error-active');
 assert.equal(session.isPending(),false);
 const next=session.start();
 await tick();
 assert.equal(watchCount,1);
 resolveWatch('late');
 assert.equal(await first,false);
 assert.equal(await next,true);
 assert.deepEqual(cleared,['late']);
 await session.stop();
});

test('Android approximate-only permission opens one coarse watch without publishing trusted speed or guidance', async () => {
 const engine = require('../cockpit/gps-speed.js');
 const timestamp = Date.now();
 const updates = [];
 let callback, watches = 0;
 const plugin = {
  checkPermissions: async () => ({ location: 'denied', coarseLocation: 'granted' }),
  requestPermissions: async () => { throw Error('already granted coarse permission'); },
  watchPosition: async (options, handler) => {
   assert.equal(options.enableHighAccuracy, false);
   callback = handler;
   watches++;
   return 'coarse';
  },
  clearWatch: async () => {}
 };
 const session = engine.createSession(plugin, update => updates.push(update));
 try {
  assert.equal(await session.start(), true);
  assert.equal(await session.start(), false);
  callback({ timestamp, coords: { latitude: 30, longitude: 31, accuracy: 40, speed: 10, heading: 150 } });
  assert.equal(watches, 1);
  assert.equal(updates.at(-1).phase, 'approximate');
  assert.equal(updates.at(-1).fix, null);
  assert.equal(updates.at(-1).kmh, null);
  assert.equal(updates.at(-1).mapFix.approximatePermission, true);
 } finally {
  await session.stop();
 }
});

test('Android movement uses course, not device heading; contradictory zero does not fake a speed',async()=>{
 let clock=1780000000000,push;const events=[];
 const provider={checkPermissions:async()=>({location:'granted'}),requestPermissions:async()=>({location:'granted'}),
  watchPosition:async(_,callback)=>{push=callback;return 'w'},clearWatch:async()=>{}};
 const session=gps.createSession(provider,e=>events.push(e),()=>clock,globalThis,{nativeCourse:true});
 assert.equal(await session.start(),true);
 const fix=(latitude,speed,course)=>{
  clock+=2000;push({timestamp:clock,coords:{latitude,longitude:31,accuracy:4,speed,course,heading:0}});
  return events.at(-1);
 };
 let last=fix(30,15,180);
 assert.equal(last.fix.heading,180);assert.equal(last.kmh,54);
 last=fix(29.99975,0,-1);
 assert.equal(last.fix.heading,180);assert.equal(last.kmh,null);assert.equal(last.phase,'located');
 last=fix(29.99975,0,-1);
 assert.equal(last.fix.heading,null);assert.equal(last.kmh,0);assert.equal(last.phase,'tracking');
 last=fix(29.99975,null,-1);
 assert.equal(last.fix.heading,null);assert.equal(last.kmh,null);
 await session.stop();
});
