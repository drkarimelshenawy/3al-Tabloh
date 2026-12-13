'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {normalize,create}=require('../cockpit/native-local-media.js');
test('native queue is sanitized and never forwards provider URIs',()=>{
 const state=normalize({loaded:true,playing:true,id:'one',title:'a\u202e',positionMs:-1,queue:[{id:'one',title:'Song',uri:'content://secret',current:true}]});
 assert.equal(state.title,'a');assert.equal(state.positionMs,0);
 assert.deepEqual(state.queue,[{id:'one',title:'Song',current:true}]);
 assert.deepEqual(normalize({loaded:false,playing:true,queue:[{id:'x'}]}).queue,[]);
});
test('no observer initiates playback; parked picker, transport and driving lock are separated',async()=>{
 const calls=[],events=[],doc={hidden:false,body:{dataset:{}}};
 let observe;
 const api=create({getDocument:()=>doc,emit:x=>events.push(x),bridge:()=>({
  addListener:async(_,fn)=>{observe=fn;return {remove:async()=>calls.push(['remove'])}},
  snapshot:async()=>{calls.push(['snapshot']);return {loaded:false}},
  chooseAudio:async()=>{calls.push(['choose']);return {loaded:true,title:'Chosen',queue:[{id:'1',title:'Chosen'}]}},
  control:async args=>{calls.push([args.action]);return {loaded:args.action!=='stop',playing:args.action==='play'}}
 })});
 await api.mount();assert.deepEqual(calls,[['snapshot']]);
 await api.choose();assert.equal(api.read().playing,false);assert.equal(api.read().title,'Chosen');
 await api.command('play');assert.equal(api.read().playing,true);
 doc.body.dataset.drivingSafety='active';
 await assert.rejects(api.choose(),/PICKER/);await assert.rejects(api.command('seek',{positionMs:40}),/DRIVING_LOCK/);
 observe({loaded:true,title:'Fresh',playing:true});assert.equal(api.read().title,'Fresh');
 await api.command('stop');assert.equal(api.read().loaded,false);
 await api.unmount();assert.deepEqual(calls,[['snapshot'],['choose'],['play'],['stop'],['remove']]);
 assert.ok(events.length>=4);
});
test('a slow snapshot cannot override a newer local player event',async()=>{
 let old,observe;
 const native={addListener:async(_,on)=>{observe=on;return {remove:async()=>{}}},
  snapshot:()=>new Promise(resolve=>{old=resolve})};
 const api=create({bridge:()=>native,getDocument:()=>({body:{dataset:{}}}),emit:()=>{}});
 const ready=api.mount();await Promise.resolve();observe({loaded:true,title:'New'});
 old({loaded:false});await ready;assert.equal(api.read().title,'New');
});
test('Android output inventory is only available kinds, not a claimed active output',async()=>{
 const {normalizeOutputs}=require('../cockpit/native-local-media.js');
 assert.deepEqual(normalizeOutputs({available:true,active:'bluetooth',devices:['speaker','bluetooth','speaker','unknown','usb']}),
  {available:true,devices:['speaker','bluetooth','usb']});
 let output,callback;
 const native={addListener:async(name,fn)=>{if(name==='outputsChanged')callback=fn;return {remove:async()=>{}}},
  snapshot:async()=>({}),outputs:()=>new Promise(resolve=>{output=resolve})};
 const api=create({bridge:()=>native,getDocument:()=>({body:{dataset:{}}}),emit:()=>{}});
 const ready=api.mount();
 while(!output)await Promise.resolve();
 callback({available:true,devices:['speaker']});
 output({available:true,devices:['speaker','bluetooth']});
 await ready;
 assert.deepEqual(api.readOutputs(),{available:true,devices:['speaker']});
 await api.unmount();
});

test('folder selection is a distinct, parked-only opt-in and exposes no provider URIs',async()=>{
 let cancelled=false,calls=0,release;
 const document={hidden:false,body:{dataset:{drivingSafety:'active'}}};
 const native={chooseAudioFolder:()=>{calls++;return new Promise(resolve=>{release=()=>resolve(cancelled
  ?{cancelled:true}:{loaded:true,playing:false,folderLimited:true,queue:[{id:'opaque',title:'Song',uri:'content://private'}]})})}};
 const api=create({bridge:()=>native,getDocument:()=>document,emit:()=>{}});
 await assert.rejects(api.chooseFolder(),/LOCAL_PICKER_UNAVAILABLE/);assert.equal(calls,0);
 document.body.dataset.drivingSafety='parked';
 const first=api.chooseFolder();
 await assert.rejects(api.chooseFolder(),/LOCAL_PICKER_UNAVAILABLE/);release();
 const chosen=await first;
 assert.deepEqual(chosen.state.queue,[{id:'opaque',title:'Song',current:false}]);
 assert.equal(chosen.limited,true);assert.equal(chosen.state.playing,false);
 cancelled=true;const second=api.chooseFolder();release();
 assert.equal((await second).cancelled,true);assert.equal(api.read().queue.length,1);
});

test('native restore command is forwarded only while parked and is not a Play',async()=>{
 const docs={hidden:false,body:{dataset:{drivingSafety:'parked'}}},commands=[];
 const native={snapshot:async()=>({loaded:true,id:'original'}),control:async args=>{commands.push(args);return {loaded:true,id:'original'}}};
 const api=create({bridge:()=>native,getDocument:()=>docs,emit:()=>{}});
 await api.refresh();
 await api.command('restorePosition',{expectedId:'original',positionMs:12000});
 assert.deepEqual(commands,[{expectedId:'original',positionMs:12000,action:'restorePosition'}]);
 docs.body.dataset.drivingSafety='active';
 await assert.rejects(api.command('restorePosition',{expectedId:'original',positionMs:12000}),/DRIVING_LOCK/);
 assert.equal(commands.length,1);
});

test('source-loss remains visible with no queue, and reconnect never autoplays',async()=>{
 const calls=[];let cb;
 const document={hidden:false,body:{dataset:{drivingSafety:'parked'}}};
 const state={loaded:false,error:'SOURCE_RESELECT_REQUIRED',uri:'content://private'};
 const native={addListener:async(_,handler)=>{cb=handler;return {remove:async()=>{}}},snapshot:async()=>state,
  chooseAudioFolder:async()=>({loaded:true,playing:false,queue:[{id:'new',title:'Song'}]}),
  control:async value=>calls.push(value)};
 const api=create({bridge:()=>native,getDocument:()=>document,emit:()=>{}});
 await api.mount();
 assert.equal(api.read().error,'SOURCE_RESELECT_REQUIRED');
 assert.equal(api.read().loaded,false);
 assert.equal(Object.hasOwn(api.read(),'uri'),false);
 await assert.rejects(api.command('play'),/LOCAL_PLAYER_UNAVAILABLE/);
 cb({loaded:true,id:'old',error:'SOURCE_RESELECT_REQUIRED'});
 await assert.rejects(api.command('play'),/SOURCE_RESELECT_REQUIRED/);
 const again=await api.chooseFolder();
 assert.equal(again.state.queue[0].id,'new');
 assert.equal(again.state.playing,false);
 assert.deepEqual(calls,[]);
});
test('native source-loss handler is exact-item guarded, read-only and has no auto-resume',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const service=fs.readFileSync(path.join(__dirname,'../src/native/android/TablohLocalPlaybackService.java'),'utf8');
 const plugin=fs.readFileSync(path.join(__dirname,'../src/native/android/TablohLocalPlaybackPlugin.java'),'utf8');
 const guarded=service.slice(service.indexOf('private void discardUnreadableQueue'),service.indexOf('private static boolean isSourceReadFailure'));
 assert.match(guarded,/!now\.mediaId\.equals\(expected\.mediaId\)/);
 assert.match(guarded,/reselectRequired = true/);
 assert.match(guarded,/player\.pause\(\);[\s\S]*player\.stop\(\);[\s\S]*player\.clearMediaItems\(\);[\s\S]*stopForeground\(STOP_FOREGROUND_REMOVE\)/);
 assert.doesNotMatch(guarded,/player\.play\(|setPlayWhenReady\(true\)/);
 const verify=service.slice(service.indexOf('private void verifySelectedExternalStorageItem'),service.indexOf('@Override public void onCreate'));
 assert.match(verify,/com\.android\.externalstorage\.documents/);
 assert.match(verify,/openFileDescriptor\(uri, "r", probe\)/);
 assert.match(verify,/FileNotFoundException \| SecurityException/);
 assert.match(verify,/if \(verified && !probe\.isCanceled\(\)\)/);
 assert.doesNotMatch(service+plugin,/MANAGE_EXTERNAL_STORAGE|READ_MEDIA_AUDIO/);
 assert.doesNotMatch(guarded+verify,/takePersistableUriPermission|restoreRemembered|setPlayWhenReady\(true\)/);
 const errors=service.slice(service.indexOf('private static boolean isSourceReadFailure'),service.indexOf('private void watchMountedStorage'));
 assert.match(errors,/ERROR_CODE_IO_FILE_NOT_FOUND|ERROR_CODE_IO_NO_PERMISSION/);
 assert.doesNotMatch(errors,/ERROR_CODE_DECODER|ERROR_CODE_PARSING/);
});

test('bridge snapshot failure clears stale playback and a later snapshot recovers without playing',async()=>{
 let fail=false,controls=0;
 const native={snapshot:async()=>{if(fail)throw Error('offline');return {loaded:true,id:'live',playing:true}},control:async()=>{controls++}};
 const api=create({bridge:()=>native,getDocument:()=>({body:{dataset:{}}}),emit:()=>{}});
 await api.refresh();assert.equal(api.read().playing,true);
 fail=true;await api.refresh();assert.equal(api.read().loaded,false);assert.equal(api.read().error,'LOCAL_PLAYER_UNAVAILABLE');
 await assert.rejects(api.command('play'),/LOCAL_PLAYER_UNAVAILABLE/);
 fail=false;await api.refresh();assert.equal(api.read().id,'live');assert.equal(controls,0);
});
test('an optional output listener failure leaves exactly one working state listener',async()=>{
 let callback,subscriptions=0,removed=0;
 const native={addListener:async(name,on)=>{if(name==='outputsChanged')throw Error('denied');subscriptions++;callback=on;return {remove:async()=>{removed++}}},snapshot:async()=>({loaded:false}),outputs:async()=>({available:true,devices:['speaker']})};
 const api=create({bridge:()=>native,getDocument:()=>({body:{dataset:{}}}),emit:()=>{}});
 await api.mount();await api.mount();assert.equal(subscriptions,1);
 callback({loaded:true,id:'live'});assert.equal(api.read().id,'live');
 await api.unmount();assert.equal(removed,1);
 callback({loaded:true,id:'stale'});assert.equal(api.read().id,'live');
});
test('late observer registration from a previous mount cannot overwrite the new player',async()=>{
 let resolveOld,oldCallback,newCallback,removed=0,count=0;
 const native={addListener:(_,cb)=>{count++;if(count===1){oldCallback=cb;return new Promise(r=>{resolveOld=r})}newCallback=cb;return Promise.resolve({remove:async()=>{}})},snapshot:async()=>({loaded:false})};
 const api=create({bridge:()=>native,getDocument:()=>({body:{dataset:{}}}),emit:()=>{}});
 const first=api.mount();await api.unmount();await api.mount();
 newCallback({loaded:true,id:'new'});oldCallback({loaded:true,id:'old'});
 resolveOld({remove:async()=>{removed++}});await first;
 assert.equal(api.read().id,'new');assert.equal(removed,1);await api.unmount();
});

test('remembered USB queue is opt-in, explicitly restored and never plays on restore',async()=>{
 const calls=[],doc={hidden:false,body:{dataset:{drivingSafety:'parked'}}};
 let disconnected=true;
 const native={
  chooseAudio:async args=>{calls.push(['choose',args]);return {loaded:true,id:'first',rememberDenied:args.remember}},
  restoreRemembered:async args=>{calls.push(['restore',args]);if(disconnected)throw Error('SOURCE_RESELECT_REQUIRED');return {loaded:true,id:'first',positionMs:12000,playing:false,queue:[{id:'first',title:'One'},{id:'second',title:'Two'}]}},
  forgetRemembered:async()=>{calls.push(['forget']);return {loaded:false}},
  control:async args=>{calls.push(['control',args]);return {}}
 };
 const api=create({bridge:()=>native,getDocument:()=>doc,emit:()=>{}});
 await api.choose();assert.deepEqual(calls[0],['choose',{remember:false}]);
 const denied=await api.choose(true);assert.equal(denied.rememberDenied,true);
 await api.forgetRemembered();
 await assert.rejects(api.restoreRemembered(),/SOURCE_RESELECT_REQUIRED/);
 assert.equal(api.read().loaded,false);
 disconnected=false;doc.body.dataset.drivingSafety='active';
 await assert.rejects(api.restoreRemembered(),/LOCAL_PICKER_UNAVAILABLE/);
 doc.body.dataset.drivingSafety='parked';
 const restored=await api.restoreRemembered();
 assert.equal(restored.state.playing,false);assert.equal(restored.state.positionMs,12000);assert.equal(restored.state.queue.length,2);
 assert.deepEqual(calls.filter(x=>x[0]==='control'),[]);
});

test('artwork cache accepts only current bounded JPEG and clears on source loss',async()=>{
 let state={loaded:true,id:'a',artworkAvailable:true},calls=0,reply={id:'a',dataUrl:'data:image/jpeg;base64,YQ=='};
 const native={snapshot:async()=>state,artwork:async()=>{calls++;return reply}};
 const api=create({bridge:()=>native,getDocument:()=>({hidden:false,body:{dataset:{}}}),emit:()=>{}});
 await api.refresh();assert.equal(await api.artwork('a'),reply.dataUrl);
 assert.equal(await api.artwork('a'),reply.dataUrl);assert.equal(calls,1);
 assert.equal(await api.artwork('other'),null);
 state={loaded:false,error:'SOURCE_RESELECT_REQUIRED'};await api.refresh();
 assert.equal(await api.artwork('a'),null);
 state={loaded:true,id:'a',artworkAvailable:true};reply={id:'a',dataUrl:'https://example.test/private'};await api.refresh();
 assert.equal(await api.artwork('a'),null);assert.equal(calls,2);
 reply={id:'stale',dataUrl:'data:image/jpeg;base64,YQ=='};assert.equal(await api.artwork('a'),null);
});

test('route predictions are sanitized and are never relabeled as measured active routes',()=>{
 const {normalizeOutputs}=require('../cockpit/native-local-media.js');
 assert.deepEqual(normalizeOutputs({available:true,devices:['speaker'],expected:['bluetooth','bad','bluetooth'],active:'speaker'}),{available:true,devices:['speaker'],expected:['bluetooth']});
});
test('artwork cache does not publish a late result after source loss',async()=>{
 const {createArtworkCache}=require('../cockpit/native-local-media.js');
 let state={loaded:true,id:'a',artworkAvailable:true},finish;
 const cache=createArtworkCache(()=>new Promise(r=>finish=r),()=>state);
 const pending=cache.get('a');await Promise.resolve();state={loaded:false};cache.clear();
 finish({id:'a',dataUrl:'data:image/jpeg;base64,YQ=='});
 assert.equal(await pending,null);
});

test('late restore response after USB loss cannot replace a newer source state',async()=>{
 let resolve,observe,control=0;
 const native={addListener:async(_,cb)=>{observe=cb;return {remove:async()=>{}}},snapshot:async()=>({loaded:false,remembered:true}),restoreRemembered:()=>new Promise(r=>resolve=r),control:async()=>{control++}};
 const api=create({bridge:()=>native,getDocument:()=>({hidden:false,body:{dataset:{}}}),emit:()=>{}});
 await api.mount();const pending=api.restoreRemembered();
 observe({loaded:false,remembered:true,error:'SOURCE_RESELECT_REQUIRED'});
 resolve({loaded:true,id:'old',playing:false});await pending;
 assert.equal(api.read().loaded,false);assert.equal(api.read().error,'SOURCE_RESELECT_REQUIRED');assert.equal(control,0);
});

test('measured route comes only from playing local AudioTrack and remains independent of policy or inventory',()=>{
 const {normalizeOutputs}=require('../cockpit/native-local-media.js');
 assert.deepEqual(normalizeOutputs({available:true,devices:['speaker','wired'],expected:['wired'],
   localPlaybackRoute:['bluetooth','unknown','bluetooth','usb'],active:'speaker'}),
   {available:true,devices:['speaker','wired'],expected:['wired'],localPlaybackRoute:['bluetooth','usb']});
 assert.deepEqual(normalizeOutputs({available:true,devices:['speaker'],expected:['speaker'],localPlaybackRoute:[]}),
   {available:true,devices:['speaker'],expected:['speaker'],localPlaybackRoute:[]});
 const fs=require('node:fs'), path=require('node:path');
 const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
 const service=read('src/native/android/TablohLocalPlaybackService.java');
 const plugin=read('src/native/android/TablohLocalPlaybackPlugin.java');
 const center=read('cockpit/media-center.js');
 assert.match(service,/AudioTrackProvider\.DEFAULT\s*\.getAudioTrack\(config, attributes, audioSessionId, trackContext\)/);
 const actual=service.slice(service.indexOf('static List<Integer> actualLocalOutputTypes()'),service.indexOf('static boolean isRunning()'));
 assert.match(actual,/!service\.session\.getPlayer\(\)\.isPlaying\(\)/);
 assert.match(actual,/track\.getPlayState\(\) != AudioTrack\.PLAYSTATE_PLAYING/);
 assert.match(actual,/track\.getRoutedDevices\(\)/);assert.match(actual,/track\.getRoutedDevice\(\)/);
 assert.doesNotMatch(actual,/getAudioDevicesForAttributes|getDevices|setPreferredDevice/);
 assert.match(plugin,/localPlaybackRoute", local/);
 assert.match(center,/state\?\.playing&&outputs\.localPlaybackRoute\?\.length/);
});

test('unconfirmed saved access deletion is a separate state and is not presented as restorable',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const file=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
 const center=file('cockpit/media-center.js');
 const service=file('src/native/android/TablohLocalPlaybackService.java');
 const plugin=file('src/native/android/TablohLocalPlaybackPlugin.java');
 const state=normalize({loaded:false,remembered:false,rememberCleanupPending:true});
 assert.equal(state.remembered,false);
 assert.equal(state.rememberCleanupPending,true);
 assert.match(center,/state\?\.remembered&&!state\?\.rememberCleanupPending/);
 assert.match(center,/remembered\|\|state\?\.rememberCleanupPending/);
 const clear=service.slice(service.indexOf('static synchronized boolean forget(Context c)'));
 assert.ok(clear.indexOf('write(c, old.put("cleanupPending", true))')<clear.indexOf('release(c, owned'));
 assert.ok(clear.indexOf('remaining.contains(uri)')<clear.indexOf('target.delete()'));
 assert.match(plugin,/SAVED_ACCESS_REVOCATION_UNVERIFIED/);
});
