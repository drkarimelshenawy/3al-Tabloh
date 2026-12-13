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
