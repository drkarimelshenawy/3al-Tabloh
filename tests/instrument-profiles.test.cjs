'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {GAUGES,TTL_MS,gaugeSample}=require('../cockpit/instrument-profiles.js');
const [rpm,coolant,fuel]=GAUGES,now=10000;
const row=(spec,value,timestamp=now)=>({pid:spec.pid,timestamp,reading:{value,unit:spec.unit}});
test('independent genuine OBD signals retain raw units and distinguish true zero',()=>{
 assert.deepEqual(GAUGES.map(x=>[x.pid,x.unit]),[['0C','rpm'],['05','°C'],['2F','%'],['42','V'],['04','%'],['0B','kPa'],['efficiency','L/100km'],['tyre','kPa']]);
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

test('Pro faces preserve true values and do not invent vehicle-specific limits',()=>{const {presentation}=require('../cockpit/instrument-profiles.js'),profile={theme:'motorsport',rpmFace:'theme',technicalFace:'segment'};const r=gaugeSample(rpm,row(rpm,2350),true,now);assert.deepEqual(presentation(rpm,r,profile),{face:'segment',fraction:null});assert.deepEqual(presentation(coolant,gaugeSample(coolant,row(coolant,91),true,now),profile),{face:'segment',fraction:null});assert.deepEqual(presentation(fuel,gaugeSample(fuel,row(fuel,0),true,now),profile),{face:'segment',fraction:0});assert.deepEqual(presentation(fuel,null,profile),{face:'segment',fraction:null});assert.deepEqual(presentation(fuel,gaugeSample(fuel,row(fuel,52),true,now),{...profile,technicalFace:'bar'}),{face:'bar',fraction:.52});assert.equal(presentation(rpm,r,{...profile,rpmFace:'digital'}).face,'numeric');assert.equal(presentation(rpm,r,null).fraction,r.fill)});
