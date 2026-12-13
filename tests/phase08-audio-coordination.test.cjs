'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createMix,createNativeGuidanceLease,noticeAudioAllowed}=require('../cockpit/media-streams.js');
test('native guidance ducks web adhan and music without changing native music gain twice',()=>{
 let now=1000;const web=[],native=[];
 const mix=createMix(s=>web.push(s),()=>now,(...s)=>native.push(s));
 const end=mix.begin('adhan',10000);assert.equal(web.at(-1).adhan,1);
 assert.equal(native.length,1);mix.setNativeGuidance(true);assert.equal(web.at(-1).adhan,.25);assert.equal(web.at(-1).music,.3);assert.equal(native.length,1);
 mix.setNativeGuidance(false);assert.equal(web.at(-1).adhan,1);
 end();assert.equal(web.at(-1).music,1);assert.equal(mix.busy(),false);
});
test('native voice lease rejects stale, duplicate and unbounded events and expires',()=>{
 let now=0,callback=null;const states=[],timers={setTimeout(fn){callback=fn;return 1},clearTimeout(){callback=null}};
 const lease=createNativeGuidanceLease(v=>states.push(v),timers,()=>now);
 assert.equal(lease.receive({active:true,sequence:2,maxMs:1000}),true);
 assert.equal(lease.busy(),true);
 assert.equal(lease.receive({active:false,sequence:1}),false);
 assert.equal(lease.receive({active:true,sequence:2,maxMs:20000}),false);
 assert.equal(lease.receive({active:true,sequence:3,maxMs:20001}),false);
 now=1000;callback();assert.equal(states.at(-1),false);assert.equal(lease.busy(),false);
 assert.equal(lease.receive({active:true,sequence:3,maxMs:1000}),true);
 assert.equal(lease.receive({active:false,sequence:3}),true);assert.equal(lease.busy(),false);
});
test('quiet mode suppresses optional maintenance only',()=>{
 assert.equal(noticeAudioAllowed('maintenance',true,false),false);
 assert.equal(noticeAudioAllowed('maintenance',false,true),false);
 assert.equal(noticeAudioAllowed('maintenance',false,false),true);
 for(const kind of ['mil','prayer','preview'])assert.equal(noticeAudioAllowed(kind,true,true),true);
 assert.equal(noticeAudioAllowed('unknown',false,false),false);
});
