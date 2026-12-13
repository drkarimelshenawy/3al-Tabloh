'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {checkup,mountCheckup}=require('../intelligence/cockpit-health.js');

test('on-demand browser checkup uses real battery and origin quota, never assumes internet or precision',async()=>{
 const result=await checkup({navigator:{onLine:true,connection:{saveData:true},getBattery:async()=>({level:.12,charging:false}),storage:{estimate:async()=>({usage:95,quota:100})},permissions:{query:async x=>{assert.equal(x.name,'geolocation');return {state:'granted'}}}},Notification:{permission:'default'}});
 assert.deepEqual(result.battery,{percent:12,charging:false,low:true});
 assert.deepEqual(result.storage,{usedPercent:95,limited:true});
 assert.deepEqual(result.location,{scope:'browser-location',state:'granted'});
 assert.deepEqual(result.notifications,{scope:'browser-notifications',state:'prompt'});
 assert.equal(result.network,'unverified');assert.equal(result.dataSaver,true);
});
test('native checkup only checks existing permissions and distinguishes approximate location',async()=>{
 let geo=0,notification=0;
 const result=await checkup({navigator:{onLine:false},Capacitor:{isNativePlatform:()=>true,Plugins:{LocalNotifications:{checkPermissions:async()=>{notification++;return {display:'denied'}},requestPermissions:()=>{throw Error('unexpected request')}}}},TablohDriveNative:{plugin:name=>{assert.equal(name,'Geolocation');return {checkPermissions:async()=>{geo++;return {location:'denied',coarseLocation:'granted'}},requestPermissions:()=>{throw Error('unexpected request')}}}}});
 assert.deepEqual(result.location,{scope:'native-location',state:'approximate'});
 assert.deepEqual(result.notifications,{scope:'native-notifications',state:'denied'});
 assert.equal(result.network,'offline');assert.equal(geo,1);assert.equal(notification,1);
});
test('unsupported, invalid or failed APIs remain unknown; raw API details are not retained',async()=>{
 const result=await checkup({navigator:{getBattery:async()=>({level:1.2,charging:true}),storage:{estimate:async()=>{throw Error('secret path')}},permissions:{query:async()=>({state:'invented',id:'private'})}}});
 assert.equal(result.battery,null);assert.equal(result.storage,null);assert.equal(result.notifications,null);
 assert.equal(result.location.state,'unknown');assert.equal(result.network,'unverified');assert.equal(result.dataSaver,null);
 assert.doesNotMatch(JSON.stringify(result),/private|secret path/);
});
test('explicit UI check clears late results when panel closes, with no repeated collection',async()=>{
 class Node extends EventTarget{
  constructor(){super();this.open=true;this.hidden=false;this.dataset={};this.children=[];this.disabled=false;this.textContent=''}
  append(...x){this.children.push(...x)}
  replaceChildren(...x){this.children=x;this.textContent=''}
  setAttribute(){}
 }
 const win=new Node(),doc=new Node(),panel=new Node();
 doc.documentElement={lang:'en',dataset:{}};doc.body=new Node();doc.createElement=()=>new Node();win.document=doc;
 let resolve,reads=0,tick=0;const timers=new Set();
 win.navigator={getBattery:()=>{reads++;return new Promise(r=>{resolve=r})}};
 win.setTimeout=()=>{timers.add(++tick);return tick};win.clearTimeout=id=>timers.delete(id);
 mountCheckup(win,panel);const [button,out]=panel.children;
 assert.equal(reads,0);
 const p=button.onclick();assert.equal(reads,1);assert.equal(button.disabled,true);
 panel.open=false;panel.dispatchEvent(new Event('toggle'));
 resolve({level:.1,charging:false});await p;
 assert.equal(out.children.length,0);assert.equal(out.textContent,'');assert.equal(timers.size,0);
 panel.open=true;panel.dispatchEvent(new Event('toggle'));assert.equal(reads,1);
});

test('read-only native device snapshot validates thermal state, Bluetooth and permissions with no identifiers',async()=>{
 const {nativeDeviceSnapshot}=require('../intelligence/cockpit-health.js');
 const native={schema:1,batteryPercent:13,charging:false,powerSaver:true,thermalStatus:3,bluetooth:'enabled',bluetoothConnect:'granted',bluetoothScan:'denied',backgroundLocation:'not-required',mac:'private'};
 const state=nativeDeviceSnapshot(native);
 assert.deepEqual(state.battery,{percent:13,charging:false,low:true});
 assert.equal(state.thermal,'severe');assert.equal(state.bluetooth,'enabled');assert.equal(state.bluetoothScan,'denied');
 assert.doesNotMatch(JSON.stringify(state),/private|mac/);
 const bad=nativeDeviceSnapshot({schema:1,thermalStatus:7,bluetooth:'connected',batteryPercent:101,charging:false,bluetoothConnect:'yes'});
 assert.equal(bad.thermal,null);assert.equal(bad.bluetooth,null);assert.equal(bad.battery,null);assert.equal(bad.bluetoothConnect,'unknown');
 assert.equal(nativeDeviceSnapshot({schema:2}),null);
 const result=await checkup({navigator:{},Capacitor:{isNativePlatform:()=>true,Plugins:{TablohDrive:{deviceCheckup:async()=>native}}}});
 assert.deepEqual(result.nativeDevice,state);assert.deepEqual(result.battery,state.battery);
 const fs=require('node:fs'),path=require('node:path'),java=fs.readFileSync(path.join(__dirname,'../src/native/android/TablohDrivePlugin.java'),'utf8');
 assert.ok(java.includes('@PluginMethod public void deviceCheckup(PluginCall call)'));
 assert.ok(java.includes('Build.VERSION.SDK_INT >= 29'));
 assert.ok(java.includes('getCurrentThermalStatus()'));
});
test('stationary gate clears expired results without additional speed events and refuses replay',()=>{
 const {createStationaryGate}=require('../intelligence/cockpit-health.js');
 let now=100000,next=0,clears=0;const timers=new Map();
 const win={setTimeout:fn=>{timers.set(++next,fn);return next},clearTimeout:id=>timers.delete(id)};
 const gate=createStationaryGate(win,()=>clears++,()=>now),sample={source:'gps',kmh:0,timestamp:now};
 gate.update(sample);assert.equal(gate.fresh(),true);assert.equal(timers.size,0);
 gate.arm();assert.equal(timers.size,1);
 now+=5001;const fn=[...timers.values()][0];timers.clear();fn();
 assert.equal(gate.fresh(),false);assert.equal(clears,1);
 gate.update(sample);assert.equal(gate.fresh(),false);
 gate.update({source:'obd',kmh:0,timestamp:now});assert.equal(gate.fresh(),true);
 gate.arm();gate.update({source:'obd',kmh:20,timestamp:now});assert.equal(gate.fresh(),false);assert.equal(timers.size,0);
 gate.reset();assert.equal(gate.fresh(),false);
});
