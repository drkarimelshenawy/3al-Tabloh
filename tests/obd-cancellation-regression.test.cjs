'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {snapshot,PIDS,allowOptionalRead}=require('../cockpit/obd-transports.js');
const decoder=require('../diagnostics/obd-pid-core.js');
test('disconnect during PID read prevents subsequent requests',async()=>{
 let active=true,calls=[];
 const plugin={readPid:async({pid})=>{calls.push(pid);active=false;return {pid,raw:'41057B'};}};
 await assert.rejects(snapshot(plugin,decoder,()=>active),/read-cancelled/);
 assert.deepEqual(calls,[PIDS[0]]);
});
test('already cancelled snapshot does not contact adapter',async()=>{
 await assert.rejects(snapshot({readPid:async()=>assert.fail('unexpected request')},decoder,()=>false),/read-cancelled/);
});
test('all seven read-only PIDs retain unavailable readings instead of fake zeros',async()=>{
 const rows=await snapshot({readPid:async({pid})=>({pid,raw:'NO DATA'})},decoder);
 assert.equal(rows.length,7);assert.ok(rows.every(x=>x.reading===null));
});

test('PID snapshots publish each acquired sample before the remaining requests finish',async()=>{
 const progress=[];const rows=await snapshot({readPid:async({pid})=>({pid,raw:'NO DATA'})},{decode:()=>null},()=>true,null,partial=>progress.push(partial.length));
 assert.deepEqual(progress,[1,2,3,4,5,6,7]);assert.equal(rows.length,7);
});

test('live snapshots publish speed and RPM first without extra requests',async()=>{
 const calls=[],emitted=[];
 const plug={readPid:async({pid})=>{calls.push(pid);return {pid,raw:pid==='0D'?'41 0D 19':pid==='0C'?'41 0C 1F 40':'NO DATA'}}};
 const rows=await snapshot(plug,decoder,()=>true,null,part=>emitted.push(part.at(-1)),true);
 assert.deepEqual(calls,['0D','0C','05','0F','11','2F','42']);
 assert.deepEqual(emitted.slice(0,2).map(x=>[x.pid,x.reading.value]),[['0D',25],['0C',2000]]);
 assert.deepEqual(rows.map(x=>x.pid).sort(),[...PIDS].sort());
});
test('live snapshot skips unsupported priority signals, and a missing speed remains unknown',async()=>{
 const calls=[];
 const rows=await snapshot({readPid:async({pid})=>{calls.push(pid);return {pid,raw:'NO DATA'}}},decoder,()=>true,new Set(['05','0D']),null,true);
 assert.deepEqual(calls,['0D','05']);
 assert.equal(rows.find(row=>row.pid==='0D').reading,null);
 assert.equal(rows.find(row=>row.pid==='0C').reading,null);
});
test('optional reads yield when the adapter slows down, live stops, movement begins, or screen hides',()=>{
 const fast={startedLive:true,live:true,driving:false,hidden:false,attempted:1,elapsedMs:500};
 assert.equal(allowOptionalRead(fast),true);
 for(const patch of [{elapsedMs:900},{attempted:2},{live:false},{driving:true},{hidden:true}])assert.equal(allowOptionalRead({...fast,...patch}),false);
 assert.equal(allowOptionalRead({...fast,attempted:0,elapsedMs:2000}),true,'slow cycles still rotate one optional sensor while parked');
 assert.equal(allowOptionalRead({...fast,startedLive:false,live:false,attempted:4,elapsedMs:3000}),true,'manual snapshot keeps its full supported scan');
});
