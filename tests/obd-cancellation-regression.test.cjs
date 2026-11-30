'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {snapshot,PIDS}=require('../cockpit/obd-transports.js');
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
