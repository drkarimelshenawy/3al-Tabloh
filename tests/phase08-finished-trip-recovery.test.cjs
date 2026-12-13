'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('native finish persists recovery source before creating history and does not overwrite existing history',()=>{
 const service=read('src/native/android/TablohTripService.java');
 const repair=service.slice(service.indexOf('private static void ensureFinishedHistory'),service.indexOf('private static String metadataText'));
 assert.ok(repair.includes('if(exists)'));
 assert.ok(repair.indexOf('JSONObject existing=readTripRecord(c,id)')<repair.indexOf('write(c,target.getName(),active)'));
 assert.ok(repair.includes('trip-finish-conflict'));
 assert.ok(repair.includes('route-journal-missing'));
 assert.ok(repair.includes('new File(target.getPath()+".bak").exists()'));
 const finish=service.slice(service.indexOf('else if("finish".equals(command))'),service.indexOf('}else throw new IllegalArgumentException("invalid-trip-command")'));
 assert.ok(finish.indexOf('persist();')<finish.indexOf('ensureFinishedHistory(this,state)'));
 assert.ok(finish.includes('catch(Exception incomplete)'));
 assert.ok(finish.includes('stopSelf();return START_NOT_STICKY'));
 assert.doesNotMatch(finish,/state.put\("phase","paused"\)/);
});
test('status and new-trip requests fail closed if interrupted finish cannot be verified',()=>{
 const plugin=read('src/native/android/TablohTripPlugin.java'),service=read('src/native/android/TablohTripService.java');
 assert.ok(plugin.includes('TablohTripService.statusRecord(getContext())'));
 assert.ok(plugin.includes('if(saved.has("error"))'));
 assert.ok(plugin.includes('catch(Exception incomplete){call.reject("trip-storage-unreadable")'));
 assert.ok(service.includes('if(!alive)statusRecord(c)'));
 assert.ok(service.includes('if("finished".equals(state.optString("phase")))ensureFinishedHistory(this,state)'));
});

test('restored navigation bookmark validates age and coordinates and keeps only intended fields',()=>{
 const {navigationBookmark}=require('../assets/trip-session.js');
 const now=1700000000000, point={destinationLat:30,destinationLon:31,at:now-1000};
 assert.deepEqual(navigationBookmark({...point,metadata:'ignore'},now),point);
 for(const patch of [{at:now+1},{at:now-300000},{at:'recent'},{destinationLat:91},{destinationLon:181},{destinationLat:NaN}]){
  assert.equal(navigationBookmark({...point,...patch},now),null);
 }
});
test('only an observed live route renews a navigation bookmark; ending navigation clears the next-trip hint',()=>{
 const vm=require('node:vm'),fs=require('node:fs');let now=1700000000000;
 const calls=[],handlers={},store=new Map([['3al-tabloh:trip-navigation:v1',JSON.stringify({destinationLat:30,destinationLon:31,at:now})]]);
 const root={Date:{now:()=>now},sessionStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},addEventListener:(name,fn)=>{handlers[name]=fn},
  Capacitor:{isNativePlatform:()=>true,Plugins:{TablohTrip:{control:async payload=>calls.push(payload)}}}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../assets/trip-session.js'),'utf8'),root);
 const key='3al-tabloh:trip-navigation:v1',read=()=>JSON.parse(store.get(key)||'null');
 const publish=(name,detail)=>handlers[name]({detail});
 now+=60000;
 publish('tabloh-drive-navigation-summary',{phase:'guidance',routeRevision:1});
 assert.equal(read().at,now-60000,'a restored hint is not live evidence');
 publish('tabloh-navigation-route',{destination:[32,30],routeRevision:2});
 now+=60000;publish('tabloh-drive-navigation-summary',{phase:'guidance',routeRevision:1});
 assert.equal(read().at,now-60000,'an unrelated route cannot refresh a live hint');
 publish('tabloh-drive-navigation-summary',{phase:'guidance',routeRevision:2});
 assert.equal(read().at,now);
 publish('tabloh-drive-navigation-summary',{phase:'arrived',routeRevision:1});
 assert.equal(read().destinationLon,32,'stale arrival does not erase a replacement route');
 publish('tabloh-drive-navigation-summary',{phase:'arrived',routeRevision:2});
 assert.equal(read(),null);
 assert.equal(calls.length,0,'changing a cache hint never starts a native trip');
});
