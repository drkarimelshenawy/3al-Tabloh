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
