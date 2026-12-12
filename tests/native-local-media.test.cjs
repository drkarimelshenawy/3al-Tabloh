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
