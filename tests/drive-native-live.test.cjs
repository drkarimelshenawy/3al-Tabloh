'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {speedSample,rpmSample,mediaSample,tripSample,navigationSample,technicalSample,weatherCard,prayerCard,maintenanceCard,snapshot,commandAllowed,install}=require('../cockpit/drive-native-live.js');
const now=10000;
test('speed and RPM carry actual acquisition timestamps, not repaint times',()=>{
 const speed=speedSample({source:'gps',kmh:12,timestamp:8000});
 const rpm=rpmSample({connected:true,live:true,rows:[{pid:'0C',reading:{value:850},timestamp:8300}]});
 assert.deepEqual(snapshot({speed,rpm},now,true),{guard:true,speed,rpm,media:null,trip:null});
 assert.equal(snapshot({speed,rpm},15000,true).speed,null);
 assert.equal(snapshot({speed,rpm},15000,true).rpm,null);
 assert.equal(speedSample({source:'gps',kmh:null,timestamp:8000}),null);
 assert.equal(rpmSample({connected:false,live:true,rows:[{pid:'0C',reading:{value:850},timestamp:8300}]}),null);
});
test('future, stale and invalid telemetry is discarded',()=>{
 assert.equal(snapshot({speed:speedSample({source:'obd',kmh:0,timestamp:10001})},now,true).speed,null);
 assert.equal(snapshot({speed:speedSample({source:'obd',kmh:0,timestamp:6000})},now,true).speed,null);
 assert.equal(speedSample({source:'fake',kmh:0,timestamp:now}),null);
});
test('media actions reflect real capability, current identity and freshness',()=>{
 const m=mediaSample({id:'a',title:'track',playing:true,canPause:true,canNext:true},now);
 assert.equal(commandAllowed(m,{id:'a',action:'pause'},now),true);
 assert.equal(commandAllowed(m,{id:'a',action:'play'},now),false);
 assert.equal(commandAllowed(m,{id:'b',action:'pause'},now),false);
 assert.equal(commandAllowed(m,{id:'a',action:'next'},now+6001),false);
 assert.equal(commandAllowed(m,{id:'a',action:'seek'},now),false);
 assert.equal(snapshot({media:m},now+6001,false).media,null);
});
test('trip statistics respect existing privacy flags',()=>{
 assert.deepEqual(tripSample({phase:'running',statistics:false,distanceM:300,durationMs:1200},now),{phase:'running',at:now});
 assert.equal(tripSample({phase:'running',error:true},now),null);
 assert.equal(tripSample({phase:'running',statistics:true,distanceM:300,durationMs:1200},now).distanceM,300);
});
test('preview observes owner events and does not create driving sessions',()=>{
 const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
 const native=read('src/native/android/DriveNativeDashboard.java'),plugin=read('src/native/android/DriveNativePreviewPlugin.java'),js=read('cockpit/drive-native-live.js'),media=read('cockpit/smart-media.js');
 assert.doesNotMatch(native+plugin,/watchPosition|requestLocationUpdates|startForegroundService|startService\(|new WebView|BluetoothAdapter|MediaSessionManager/);
 assert.equal((native.match(/startActivity\(/g)||[]).length,1);
 assert.match(native,/new android.content.Intent\(activity,DriveNativePhotoActivity.class\)/);
 assert.match(plugin,/handleOnPause\(\)\{closeDashboard/);
 assert.match(js,/tabloh-media-transport/);assert.match(js,/tabloh-obd-readings/);assert.match(js,/tabloh-trip-summary/);
 assert.match(media,/if\(drive&&root.TablohNativeWidgetMediaActive===true\)/);
 assert.match(native,/\.putString\(key\(\),layout\.encode\(\)\)/);
});
test('independent QA layout editor opens through explicit confirmation without disabling the live safety gate',()=>{
 const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
 const activity=read('src/native/android/DriveModeActivity.java'),dashboard=read('src/native/android/DriveNativeDashboard.java'),plugin=read('src/native/android/DriveNativePreviewPlugin.java');
 assert.match(activity,/setPositiveButton\(t\("متوقف • افتح المحرر","Parked • open editor"\),\(d,which\)->openLayoutEditor\(\)\)/);
 assert.match(activity,/qaLayoutEditor\(getPackageName\(\),true\)/);
 assert.match(activity,/new DriveNativeDashboard[\s\S]+?\},true\)/);
 assert.match(dashboard,/this\(a,ar,immersive,side,offset,events,false\)/);
 assert.match(dashboard,/layoutOnly=DriveNativeLiveState\.qaLayoutEditor\(a\.getPackageName\(\),parkedQaConfirmation\)/);
 assert.match(dashboard,/if\(layoutOnly\)editing=true;render\(\)/);
 assert.match(dashboard,/if\(layoutOnly\)return; \/\/ never consume live/);
 assert.match(dashboard,/!layoutOnly&&!editing&&DriveNativeLiveState\.fresh/);
 assert.match(dashboard,/return DriveNativeLiveState\.editable\(guard,isShowing\(\),/);
 assert.match(activity,/onPause\(\)\{\s*if\(standalone!=null&&standalone\.isShowing\(\)\)standalone\.dismiss/);
 assert.match(activity,/refreshPreview\(\)/);
 assert.match(plugin,/new DriveNativeDashboard/);
 assert.doesNotMatch(plugin,/qaLayoutEditor|parkedQaConfirmation/);
});

test('navigation widget consumes only current bounded owner state and controls',()=>{
 assert.equal(navigationSample({phase:'fake',revision:'1'},now),null);
 assert.equal(navigationSample({phase:'guidance'},now),null);
 const sample=navigationSample({phase:'guidance',revision:'2',instruction:'Left',destination:'Home',distanceLabel:'20 m',canStop:true,mapReady:true,points:[[1,2]]},now);
 assert.deepEqual(sample,{at:now,phase:'guidance',revision:'2',mapReady:true,destination:'Home',instruction:'Left',distanceLabel:'20 m',tripLabel:'',canSearch:false,canStart:false,canStop:true});
 assert.equal(navigationSample({phase:'waiting',revision:'x',instruction:'a'.repeat(800)},now).instruction.length,500);
});
test('map renderer is reparented instead of instantiated a second time, and release restores owner',()=>{
 const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
 const map=read('src/native/android/TablohNavigationMap.java'),owner=read('src/native/android/TablohNavigationPlugin.java'),preview=read('src/native/android/DriveNativePreviewPlugin.java'),dashboard=read('src/native/android/DriveNativeDashboard.java');
 assert.equal((map.match(/new MapView\(/g)||[]).length,1);
 assert.match(map,/void setDriveHost\(FrameLayout host\)/);
 assert.match(map,/removeView\(frame\)/);assert.match(map,/parent.addView\(frame/);
 assert.match(map,/if\(driveHost!=null\)return; \/\/ web layout/);
 assert.match(owner,/navigationMap.setDriveHost\(host\)/);
 assert.match(preview,/getPlugin\("TablohNavigation"\)/);
 assert.match(dashboard,/events.mapHost\(null\)/);
 assert.match(dashboard,/events.mapHost\(mapHost\)/);
});

test('live adapter admits read-only entry for a parked active trip without unlocking editing; hands off search and media',async()=>{
 const win=new EventTarget(),doc=new EventTarget();win.document=Object.assign(doc,{hidden:false,body:{dataset:{runtime:'drive',drivingSafety:'parked'}}});
 win.TablohCockpitLayout={canEditBoard:()=>false};
 let began=0,ended=0,searched=0;const navCalls=[],updates=[],callbacks=new Map(),media=[];
 win.TablohDriveNativeNavigation={begin(){began++},end(){ended++},state(){return{phase:'preview',revision:'4',canSearch:true,canStart:true,mapReady:true}},search(id){searched++;assert.equal(id,'4')},command(...args){navCalls.push(args)}};
 win.addEventListener('tabloh-media-transport',e=>media.push(e.detail.action));
 const p={async addListener(name,cb){callbacks.set(name,cb);return {remove(){callbacks.delete(name)}}},
  async open(){},async update(data){updates.push(data)},async close(){callbacks.get('nativeWidgetClosed')?.()}};
 const adapter=install(win);
 const dispatch=(name,detail)=>win.dispatchEvent(new CustomEvent(name,{detail}));
 await assert.rejects(adapter.open(p,{}),/unavailable/);
 dispatch('tabloh-speed',{kmh:0,source:'gps',timestamp:Date.now()});
 dispatch('tabloh-native-widget-media',{id:'music',title:'Track',playing:true,canPause:true,canPrevious:true});
 try{
  await adapter.open(p,{});assert.equal(began,1);assert.equal(updates[0].guard,false);
  assert.equal(updates[0].navigation.revision,'4');assert.equal(updates[0].media.id,'music');
  callbacks.get('nativeWidgetAction')({action:'previous',id:'music'});assert.deepEqual(media,['previous']);
  doc.body.dataset.drivingSafety='active';callbacks.get('nativeWidgetAction')({action:'previous',id:'music'});assert.deepEqual(media,['previous']);
  doc.body.dataset.drivingSafety='parked';callbacks.get('nativeWidgetAction')({action:'nav-start',id:'4'});assert.deepEqual(navCalls,[['nav-start','4']]);
  callbacks.get('nativeWidgetAction')({action:'nav-search',id:'4'});
  await new Promise(r=>setImmediate(r));assert.equal(searched,1);assert.equal(ended,1);assert.equal(callbacks.size,0);
 }finally{await p.close()}
});

test('technical widgets rely only on actual current OBD PID samples and discard disconnects',()=>{
 const row=(pid,value,timestamp)=>({pid,reading:{value},timestamp});
 const state={connected:true,live:true,rows:[row('05',89,now-10),row('42',13.8,now-100),row('2F',55,now-100)]};
 assert.deepEqual(technicalSample(state,now),{ENGINE_TEMP:{value:89,at:now-10},VOLTAGE:{value:13.8,at:now-100},FUEL:{value:55,at:now-100}});
 assert.deepEqual(technicalSample({...state,connected:false},now),{});
 assert.deepEqual(technicalSample(state,now+5001),{});
 assert.deepEqual(technicalSample({...state,rows:[row('05',999,now)]},now),{});
});
test('optional widget data displays real cached weather, calculated prayer and maintenance only',()=>{
 const weather=weatherCard({temp:26,state:'stale',fetchedAt:now-20,label:['القاهرة','Cairo'],condition:['صافي','Clear']},now,false);
 assert.match(weather.main,/26°C/);assert.match(weather.sub,/Cached.*Open-Meteo/);
 assert.equal(weatherCard({temp:26,state:'expired',fetchedAt:now},now,false),null);
 assert.match(prayerCard({id:'fajr',time:now+60000,minutes:1},now,true).main,/الفجر/);
 assert.equal(prayerCard({id:'unknown',time:now+60000,minutes:1},now,true),null);
 assert.equal(maintenanceCard(null,now,true),null);
 assert.match(maintenanceCard({scheduled:true,ar:'زيت',days:-3,km:300,estimated:true},now,true).sub,/متأخرة.*تقديرية/);
});
