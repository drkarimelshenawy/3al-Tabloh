'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {adapterStabilityCheck}=require('../cockpit/obd-transports.js');
const decoder=require('../diagnostics/advanced-core.js');
const good='41 00 80 00 00 01';
const connected=async()=>({connected:true});
const clock=()=>{let t=0;return ()=>t+=10};
test('manual adapter test uses three serial read-only requests and valid-response mean',async()=>{
 const calls=[];
 const r=await adapterStabilityCheck(connected,async c=>{calls.push(c);return calls.length===2?'NO DATA':good},decoder,()=>true,clock());
 assert.deepEqual(calls,['0100','0100','0100']);
 assert.deepEqual(r,{state:'ecu-partial',attempted:3,verified:2,failed:0,elapsedMs:10});
});
test('all valid replies and all failed requests remain distinct',async()=>{
 const ok=await adapterStabilityCheck(connected,async()=>good,decoder,()=>true,clock());
 assert.deepEqual(ok,{state:'ecu-responded',attempted:3,verified:3,failed:0,elapsedMs:10});
 const fail=await adapterStabilityCheck(connected,async()=>{throw Error('timeout')},decoder,()=>true,clock());
 assert.deepEqual(fail,{state:'ecu-unverified',attempted:3,verified:0,failed:3,elapsedMs:null});
});
test('cancellation or link loss stops further requests',async()=>{
 let active=true,calls=0;
 const cancelled=await adapterStabilityCheck(connected,async()=>{calls++;active=false;return good},decoder,()=>active,clock());
 assert.deepEqual(cancelled,{state:'cancelled'});assert.equal(calls,1);
 calls=0;
 const lost=await adapterStabilityCheck(async()=>({connected:calls===0}),async()=>{calls++;return good},decoder,()=>true,clock());
 assert.deepEqual(lost,{state:'disconnected',attempted:1,verified:1});assert.equal(calls,1);
});
