'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const decoder=require('../diagnostics/obd-pid-core.js');
const {snapshot,vehicleHealthSnapshot,powertrainEvidence}=require('../cockpit/obd-transports.js');
const simulator=require('../diagnostics/obd-simulator.js');

// Hand-authored adapter responses, not captures from or fitment claims about actual vehicles.
const cases=[
 {label:'parked, plain response', responses:{'05':'41 05 82','0C':'41 0C 00 00','42':'41 42 36 B0'}, expected:{'05':90,'0C':0,'42':14}},
 {label:'11-bit CAN formatted by an adapter', responses:{'05':'7E8 03 41 05 82','0C':'7E8 04 41 0C 0C 80','42':'NO DATA'}, expected:{'05':90,'0C':800,'42':null}},
 {label:'29-bit CAN with incomplete/conflicting replies',responses:{'05':'18DAF110 03 41 05 82\n18DAF111 03 41 05 83','0C':'18DAF110 04 41 0C 00 00','42':'18DAF110 04 41 42 36'},expected:{'05':null,'0C':0,'42':null}}
];
const read=(result,pid)=>result.readings.find(row=>row.pid===pid);
const powerRow=(result,pid)=>[...result.engine.readings,...result.battery.readings].find(row=>row.pid===pid);
for(const {label,responses,expected} of cases)test('synthetic adapter replay: '+label,async()=>{
 const calls=[],supported=new Set(Object.keys(responses));
 const samples=await snapshot({async readPid({pid}){calls.push(pid);return {pid,raw:responses[pid]}}},decoder,()=>true,supported);
 assert.deepEqual(calls,['05','0C','42']); // no probe outside this fixture's advertised list
 const now=Math.max(...samples.map(x=>x.timestamp));
 const view={connected:true,now,supported,samples};
 const health=vehicleHealthSnapshot(view),power=powertrainEvidence(view);
 assert.equal(health.status,'not-scanned');
 for(const [pid,value] of Object.entries(expected)){
  const state=value===null?'missing':'live';
  assert.equal(read(health,pid).value,value);
  assert.equal(read(health,pid).state,state);
  assert.equal(powerRow(power,pid).value,value);
  assert.equal(powerRow(power,pid).state,state);
  assert.equal(read(vehicleHealthSnapshot({...view,connected:false}),pid).state,'disconnected');
 }
 assert.equal(read(health,'0F').state,'unsupported');
});
test('source, units and newest attempted reading agree across both dashboards',()=>{
 const real=decoder.decode('42','414236B0');
 const verified={pid:'42',timestamp:100,reading:real};
 const rejected=[
  {reading:{...real,source:'adapter-voltage'}},
  {reading:{...real,unit:'mV'}},
  {reading:{...real,pid:'0C'}},
  {reading:null}
 ];
 for(const invalid of rejected){
  const view={connected:true,now:500,samples:[verified,{pid:'42',timestamp:200,...invalid}]};
  assert.equal(read(vehicleHealthSnapshot(view),'42').state,'missing');
  assert.equal(powerRow(powertrainEvidence(view),'42').state,'missing');
 }
 const sim=simulator.scenario({pids:['42'],samples:1,startAt:300}).rows[0];
 const rows=[{pid:'42',timestamp:300,simulated:sim.simulated,reading:{...real,value:sim.value}}];
 const view={connected:true,now:500,samples:rows};
 assert.equal(read(vehicleHealthSnapshot(view),'42').state,'waiting');
 assert.equal(powerRow(powertrainEvidence(view),'42').state,'waiting');
 assert.equal(read(vehicleHealthSnapshot({...view,samples:[...rows,verified]}),'42').value,14);
});
