'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {snapshot,livePollPlan,PIDS}=require('../cockpit/obd-transports.js');
function fixture(delay=100){
 let now=0,running=true;const calls=[];
 const schedule={cursor:0,now:()=>now,continueLive:()=>running};
 const plugin={readPid:async({pid})=>{calls.push(pid);now+=delay;return {pid,raw:'NO DATA'}}};
 const decoder={decode:()=>null};
 return {calls,schedule,plugin,decoder,stop:()=>{running=false}};
}
test('fast live cycles prioritize motion and coolant, rotate secondary signals',async()=>{
 const f=fixture();
 for(let i=0;i<2;i++)await snapshot(f.plugin,f.decoder,()=>true,null,null,true,f.schedule);
 assert.deepEqual(f.calls,['0D','0C','05','0F','11','0D','0C','05','2F','42']);
});
test('slow live cycles request only one rotating secondary after priorities',async()=>{
 const f=fixture(400);
 for(let i=0;i<4;i++)await snapshot(f.plugin,f.decoder,()=>true,null,null,true,f.schedule);
 assert.deepEqual(f.calls,['0D','0C','05','0F','0D','0C','05','11','0D','0C','05','2F','0D','0C','05','42']);
});
test('known unsupported signals are skipped and manual snapshots are unchanged',async()=>{
 const f=fixture();
 assert.deepEqual(livePollPlan(new Set(['0C','42']),0),{priority:['0C'],secondary:['42']});
 await snapshot(f.plugin,f.decoder,()=>true,new Set(['0C','42']),null,true,f.schedule);
 assert.deepEqual(f.calls,['0C','42']);
 f.calls.length=0;
 await snapshot(f.plugin,f.decoder,()=>true,null,null,false,f.schedule);
 assert.deepEqual(f.calls,[...PIDS]);
});
test('stopping live polling while a request is pending starts no additional requests',async()=>{
 const f=fixture();
 const read=f.plugin.readPid;
 f.plugin.readPid=async p=>{const r=await read(p);f.stop();return r};
 await snapshot(f.plugin,f.decoder,()=>true,null,null,true,f.schedule);
 assert.deepEqual(f.calls,['0D']);
});
test('connection cancellation does not start a second request',async()=>{
 const f=fixture();let active=true;
 const read=f.plugin.readPid;
 f.plugin.readPid=async p=>{const r=await read(p);active=false;return r};
 await assert.rejects(snapshot(f.plugin,f.decoder,()=>active,null,null,true,f.schedule),/read-cancelled/);
 assert.deepEqual(f.calls,['0D']);
});
