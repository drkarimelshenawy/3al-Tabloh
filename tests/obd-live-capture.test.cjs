'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createLiveCapture}=require('../cockpit/obd-transports.js');
const decoder=require('../diagnostics/obd-pid-core.js');
const sample=(pid,raw,timestamp)=>({pid,timestamp,reading:decoder.decode(pid,raw)});
test('capture is opt-in, retains measured zero and deduplicates repeated render batches',()=>{
 const c=createLiveCapture(),r=sample('0D','410D00',100);
 c.add([r],100);assert.equal(c.status().count,0);
 c.start(100);c.add([r,r],100);c.add([r,sample('0C','410C1F40',101)],101);
 assert.equal(c.status().count,2);assert.throws(()=>c.csv(),/capture-unavailable/);
 c.stop();const csv=c.csv();
 assert.ok(csv.startsWith('\uFEFFtime_utc,pid,value,unit\r\n'));
 assert.match(csv,/,0D,0,km\/h/);assert.match(csv,/,0C,2000,rpm/);
});
test('capture omits stale, future, pre-start, invalid and synthetic data',()=>{
 const c=createLiveCapture();c.start(100);
 const good=sample('05','41057B',6100);
 c.add([sample('05','41057B',99),sample('05','41057B',100),sample('05','41057B',6101),sample('0D','NO DATA',6100),
 {...good,reading:{...good.reading,source:'simulation'}}, {...good,reading:{...good.reading,unit:'=1+1'}},good],6100);
 assert.equal(c.status().count,1);c.stop();assert.match(c.csv(),/,05,83,°C/);
});
test('capture stops at bounded size, cannot mix sessions after clear',()=>{
 const c=createLiveCapture(2);c.start(100);
 c.add([sample('0D','410D00',100),sample('0D','410D01',101),sample('0D','410D02',102)],102);
 assert.deepEqual(c.status(),{active:false,count:2,startedAt:100,reason:'limit',limit:2});
 c.add([sample('0D','410D03',103)],103);assert.equal(c.status().count,2);
 c.clear();assert.equal(c.status().count,0);assert.throws(()=>c.csv());
});
test('stopping capture prevents additional writes',()=>{
 const c=createLiveCapture();c.start(100);c.add([sample('0D','410D00',100)],100);c.stop('hidden');
 c.add([sample('0D','410D01',101)],101);assert.equal(c.status().count,1);assert.equal(c.status().reason,'hidden');
});
