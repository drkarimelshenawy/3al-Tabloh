'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {savedCaptureSummary,compareSavedCaptures}=require('../cockpit/obd-transports.js');
const start=1780000000000;
const row=(pid,value,unit,offset=0,at=start)=>({pid,value,unit,at:at+offset});
test('archive overview summarizes validated values and never treats zero as missing',()=>{
 const s=savedCaptureSummary({startedAt:start,rows:[row('0D',0,'km/h'),row('0D',60,'km/h',1000),row('2F',50,'%',1000)]});
 assert.deepEqual(s.metrics[0],{pid:'0D',unit:'km/h',count:2,min:0,max:60,mean:30});
 assert.equal(s.fuel,null);assert.deepEqual(s.voltageByRpm,{zero:null,positive:null});
 assert.equal(savedCaptureSummary({startedAt:start,rows:[row('0D',60,'V')]}),null);
 assert.equal(savedCaptureSummary({startedAt:start,rows:[null]}),null);
});
test('voltage context rejects distant and ambiguous RPM readings without diagnosing the battery',()=>{
 const s=savedCaptureSummary({startedAt:start,rows:[
  row('0C',0,'rpm'),row('42',12.1,'V',200),row('42',13,'V',1000),row('0C',1100,'rpm',2000),row('42',13.9,'V',2300),row('42',14.2,'V',4101)
 ]});
 assert.deepEqual(s.voltageByRpm.zero,{count:1,min:12.1,max:12.1,mean:12.1});
 assert.deepEqual(s.voltageByRpm.positive,{count:1,min:13.9,max:13.9,mean:13.9});
 assert.equal(s.metrics.find(r=>r.pid==='42').count,4);
});
test('archived fuel estimate only reports the bounded matched interval',()=>{
 const r=savedCaptureSummary({startedAt:start,rows:[
  row('5E',3.6,'L/h'),row('0D',36,'km/h'),row('5E',3.6,'L/h',1000),row('0D',36,'km/h',1000),row('5E',9,'L/h',8000),row('0D',40,'km/h',8000)
 ]});
 assert.equal(r.fuel.coveredMs,1000);assert.equal(r.fuel.intervals,1);assert.ok(Math.abs(r.fuel.litres-0.001)<1e-9);
});
test('comparison only aligns shared signals and refuses reversed, same, or invalid recordings',()=>{
 const a={startedAt:start,rows:[row('0D',0,'km/h'),row('0D',30,'km/h',1000),row('42',12.3,'V')]};
 const b={startedAt:start+3000,rows:[row('2F',25,'%',0,start+3000),row('0D',40,'km/h',0,start+3000)]};
 const v=compareSavedCaptures(a,b);
 assert.equal(v.rows.length,1);assert.equal(v.rows[0].pid,'0D');assert.equal(v.rows[0].before.mean,15);assert.equal(v.rows[0].after.mean,40);
 assert.equal(compareSavedCaptures(a,a),null);assert.equal(compareSavedCaptures(b,a),null);
 assert.equal(compareSavedCaptures(a,{...b,rows:[]}),null);
});
