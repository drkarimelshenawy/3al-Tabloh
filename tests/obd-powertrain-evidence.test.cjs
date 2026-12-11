'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {powertrainEvidence}=require('../cockpit/obd-transports.js');
const decoder=require('../diagnostics/obd-pid-core.js');
const now=100000;
const sample=(pid,raw,timestamp=now)=>({pid,reading:decoder.decode(pid,raw),timestamp});
const view=(samples,overrides={})=>powertrainEvidence({connected:true,now,samples,...overrides});
const read=(group,pid)=>group.readings.find(row=>row.pid===pid);
test('direct evidence keeps genuine zero and does not mistake ECU voltage for battery health',()=>{
 const v=view([sample('0C','410C0000'),sample('05','41057B'),sample('42','414236B0'),sample('2F','412F00')]);
 assert.deepEqual(read(v.engine,'0C'),{pid:'0C',state:'live',value:0,unit:'rpm',timestamp:now,source:'obd-mode01-response'});
 assert.equal(read(v.engine,'05').value,83);
 assert.equal(read(v.battery,'42').value,14);
 assert.equal(v.battery.scope,'control-module-voltage-only');
 assert.equal(read(v.fuel,'2F').value,0);
});
test('stale, malformed, unsupported and unobserved samples remain distinct',()=>{
 const v=view([sample('0C','410C1F40',now-5001),sample('05','41057B',now+1),
  {pid:'42',timestamp:now,reading:{pid:'42',value:13.2,unit:'V',source:'adapter-voltage'}},
  sample('2F','412F7F')],{supported:new Set(['0C','05','42','0F'])});
 for(const pid of ['05','0C']){assert.equal(read(v.engine,pid).state,'stale');assert.equal(read(v.engine,pid).value,null)}
 assert.equal(read(v.engine,'0F').state,'waiting');
 assert.equal(read(v.battery,'42').state,'missing');
 assert.equal(read(v.fuel,'2F').state,'unsupported');
});
test('disconnect suppresses every live value and timestamp',()=>{
 const v=view([sample('0C','410C1F40'),sample('0D','410D64'),sample('5E','415E0090')],{connected:false});
 for(const group of [v.engine,v.battery,v.fuel])assert.ok(group.readings.every(row=>row.state==='disconnected'&&row.value===null&&row.timestamp===null));
 assert.equal(v.fuel.efficiency.state,'disconnected');
});
test('fuel consumption is calculated from fresh aligned measurements, including actual zero flow',()=>{
 const v=view([sample('0D','410D64',now-1200),sample('5E','415E0090')]);
 assert.deepEqual(v.fuel.efficiency,{state:'calculated',value:7.2,unit:'L/100 km',source:'calculated-from-obd-speed-and-fuel-rate',timestamp:now-1200});
 assert.equal(view([sample('0D','410D64'),sample('5E','415E0000')]).fuel.efficiency.value,0);
});
test('stationary, misaligned or missing inputs cannot yield a per-distance estimate',()=>{
 const rate=sample('5E','415E0090');
 for(const [input,state] of [
  [[rate,sample('0D','410D00')],'stationary'],[[rate,sample('0D','410D64',now-2001)],'unaligned-input'],
  [[rate,sample('0D','410D64',now-5001)],'missing-input'],[[sample('2F','412F50'),sample('0D','410D64')],'missing-input']
 ]){const result=view(input).fuel.efficiency;assert.equal(result.state,state);assert.equal(result.value,null)}
});
test('a failed newest sample does not fall back to an older value',()=>{
 const v=view([sample('0C','NO DATA'),sample('0C','410C1F40',now-500)]);
 assert.equal(read(v.engine,'0C').state,'missing');
});
