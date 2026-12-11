'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {adapterPrecheck}=require('../cockpit/obd-transports.js');
const decoder=require('../diagnostics/advanced-core.js');
const connected=async()=>({connected:true});
const never=()=>assert.fail('no ECU request expected');
const probe=(link,request,active=()=>true,clock=()=>10)=>adapterPrecheck(link,request,decoder,active,clock);

test('precheck uses one existing read only; valid empty capability bitmap still proves a reply',async()=>{
 const calls=[],times=[100,127.4];
 const result=await probe(connected,async cmd=>{calls.push(cmd);return '7E8 06 41 00 00 00 00 00';},undefined,()=>times.shift());
 assert.deepEqual(calls,['0100']);
 assert.deepEqual(result,{state:'ecu-responded',elapsedMs:27});
});
test('no-data, truncated or mismatched reply cannot be displayed as ECU success',async()=>{
 for(const raw of ['NO DATA','7E8 06 41 00 12 34','41 01 80 00 00 01','7F 01 11']){
  assert.deepEqual(await probe(connected,async()=>raw),{state:'ecu-unverified',elapsedMs:0});
 }
});
test('a false native link is distinct from a failed or unknown status',async()=>{
 assert.deepEqual(await probe(async()=>({connected:false}),never),{state:'disconnected'});
 assert.deepEqual(await probe(async()=>null,never),{state:'link-unknown'});
 assert.deepEqual(await probe(async()=>{throw Error('internal link details')},never),{state:'link-unknown'});
});
test('request failure is distinct from an invalid reply and emits no raw error',async()=>{
 assert.deepEqual(await probe(connected,async()=>{throw Error('private adapter details')}),{state:'request-failed'});
});
test('precheck cancelled before starting never calls the native bridge',async()=>{
 assert.deepEqual(await probe(never,never,()=>false),{state:'cancelled'});
});
test('cancellation while checking the link prevents ECU traffic',async()=>{
 let active=true;
 assert.deepEqual(await probe(async()=>{active=false;return {connected:true};},never,()=>active),{state:'cancelled'});
});
test('leaving during the ECU read discards both replies and failures',async()=>{
 for(const fail of [false,true]){
  let active=true;
  assert.deepEqual(await probe(connected,async()=>{active=false;if(fail)throw Error();return '410000000000';},()=>active),{state:'cancelled'});
 }
});
