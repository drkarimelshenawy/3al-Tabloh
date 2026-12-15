'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {command,decode}=require('../diagnostics/obd-pid-core.js');
const {advertisedOptionalPids,powertrainEvidence,allowOptionalRead}=require('../cockpit/obd-transports.js');
const sample=(pid,raw)=>({pid,reading:decode(pid,raw),timestamp:1000});
test('optional readings stay off unless the current ECU advertises the exact known PID',()=>{
 assert.deepEqual(advertisedOptionalPids(null),[]);
 assert.deepEqual(advertisedOptionalPids(new Set(['05','00','22','80'])),[]);
 for(const pid of ['33','45','49']){
  assert.deepEqual(advertisedOptionalPids(new Set([pid])),[pid]);
  assert.equal(command(pid),'01'+pid);
 }
 assert.deepEqual(new Set(advertisedOptionalPids(new Set(['33','45','49']))),new Set(['33','45','49']));
 for(const flags of [{driving:true},{hidden:true}])assert.equal(allowOptionalRead({startedLive:false,...flags}),false);
});
test('supported standard sensors decode correctly without treating no data as zero',()=>{
 const input=[sample('33','41 33 65'),sample('45','7E8 03 41 45 80'),sample('49','41 49 FF')];
 assert.deepEqual(input.map(x=>[x.reading.value,x.reading.unit]),[[101,'kPa'],[50.2,'%'],[100,'%']]);
 assert.equal(decode('49','414900').value,0);
 assert.equal(decode('33','NO DATA'),null);
 assert.equal(decode('45','414980'),null);
 for(const [pid,raw] of [['33','4133'],['45','414500\n4145FF'],['49','7E8 03 41 49']])assert.equal(decode(pid,raw),null);
 const view=(supported,connected=true)=>powertrainEvidence({connected,now:1000,samples:input,supported}).engine.readings;
 assert.equal(view(new Set(['33','49'])).find(x=>x.pid==='45').state,'unsupported');
 assert.equal(view(new Set(['33','45','49'])).find(x=>x.pid==='49').value,100);
 assert.equal(view(new Set(['33','45','49']),false).find(x=>x.pid==='49').value,null);
});
