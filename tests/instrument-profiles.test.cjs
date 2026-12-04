'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {GAUGES,TTL_MS,gaugeSample}=require('../cockpit/instrument-profiles.js');
const [rpm,coolant,fuel]=GAUGES,now=10000;
const row=(spec,value,timestamp=now)=>({pid:spec.pid,timestamp,reading:{value,unit:spec.unit}});
test('independent genuine OBD signals retain raw units and distinguish true zero',()=>{
 assert.deepEqual(GAUGES.map(x=>[x.pid,x.unit]),[['0C','rpm'],['05','°C'],['2F','%']]);
 assert.deepEqual(gaugeSample(fuel,row(fuel,0),true,now),{value:0,fill:0,expires:now+TTL_MS+1});
 assert.equal(gaugeSample(rpm,row(rpm,2000),true,now).value,2000);
 assert.equal(gaugeSample(coolant,row(coolant,-15),true,now).value,-15);
});
test('invalid, future, disconnected or expired samples are not rendered as data',()=>{
 assert.ok(gaugeSample(fuel,row(fuel,48,now-TTL_MS),true,now));
 for(const sample of [row(fuel,48,now-TTL_MS-1),row(fuel,48,now+1),row(fuel,101),row(fuel,NaN),
  row(rpm,48),{...row(fuel,48),reading:{value:48,unit:'liters'}},{...row(fuel,48),reading:null}])
  assert.equal(gaugeSample(fuel,sample,true,now),null);
 assert.equal(gaugeSample(fuel,row(fuel,48),false,now),null);
});
