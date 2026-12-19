'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {partialCleanupCandidates}=require('../content/content.js');
test('partial cleanup preview requires an idle native schema and exact known package bytes',()=>{
 const pack={id:'cairo-suez-balanced-v1',name:'Cairo – Suez',partialBytes:4096,readyPair:true,secret:'private'};
 const state={schema:1,packageBusy:false,packages:[pack,{id:'other',partialBytes:0}]};
 assert.deepEqual(partialCleanupCandidates(state),[{id:pack.id,name:pack.name,bytes:4096}]);
 assert.equal(partialCleanupCandidates({...state,packageBusy:true}).length,0);
 assert.equal(partialCleanupCandidates({...state,packageBusy:undefined}).length,0);
 assert.equal(partialCleanupCandidates({...state,schema:2}).length,0);
 for(const invalid of [{id:'../private',partialBytes:8},{id:'valid',partialBytes:-1},{id:'valid',partialBytes:Infinity},{id:pack.id,partialBytes:7}])
  assert.deepEqual(partialCleanupCandidates({...state,packages:[pack,invalid]}),[]);
 assert.doesNotMatch(JSON.stringify(partialCleanupCandidates(state)),/private|readyPair/);
});
test('production cleanup stays inside the native staging owner and requires an explicit confirmation',()=>{
 const fs=require('node:fs'),path=require('node:path'),read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
 const store=read('src/native/android/TripPackageStore.java'),plugin=read('src/native/android/TablohOfflineTripPlugin.java'),ui=read('content/content.js');
 const method=store.slice(store.indexOf('long discardPartial('),store.indexOf('void remove()'));
 assert.ok(method.includes('synchronized (TripPackageStore.class)'));
 assert.ok(method.includes('total != expectedBytes'));
 assert.ok(method.includes('file.getCanonicalFile()'));
 assert.doesNotMatch(method,/removeDirectory\(|new File\(installed,|\.renameTo\(/);
 const bridge=plugin.slice(plugin.indexOf('void discardPartial('),plugin.indexOf('void remove('));
 assert.ok(bridge.includes('reserveMutation(active)'));
 const reservation=plugin.slice(plugin.indexOf('private boolean reserveMutation('),plugin.indexOf('private void installSelection('));
 assert.match(reservation,/synchronized \(TablohOfflineDownloadWorker\.QUEUE_GATE\)/);
 assert.match(reservation,/active\(getContext\(\)\) == null/);
 assert.match(reservation,/!TablohOfflineDownloadWorker\.FILE_GATE\.isLocked\(\)/);
 assert.match(reservation,/flag\.compareAndSet\(false, true\)/);
 assert.ok(bridge.includes('store.discardPartial(expected)'));
 assert.doesNotMatch(bridge,/store\.remove\(|closeActor\(/);
 assert.ok(ui.includes('root.confirm('));assert.ok(ui.includes('expectedBytes:row.bytes'));
 assert.ok(read('content/index.html').includes('id="partial-cleanup"'));
});
