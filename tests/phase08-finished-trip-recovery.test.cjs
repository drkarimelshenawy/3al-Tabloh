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
