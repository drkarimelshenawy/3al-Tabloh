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

test('recording filter selects only the requested PID and exposes sample statistics',()=>{
 const c=createLiveCapture();c.start(100,'0D');
 c.add([sample('0D','410D00',100),sample('05','41057B',100),sample('0D','410D64',101)],101);
 assert.deepEqual(c.stats('0D'),{count:2,min:0,max:100,mean:50});assert.equal(c.stats('05'),null);
 c.stop();assert.doesNotMatch(c.csv(),/,05,/);
 assert.throws(()=>c.start(100,'XX'),/invalid-pid/);
});
test('fuel estimate covers only aligned bounded sample intervals and retains genuine zero',()=>{
 const {recordedFuelEstimate}=require('../cockpit/obd-transports.js');
 const rows=[0,4000,20000].flatMap(at=>[{pid:'5E',value:6,unit:'L/h',at},{pid:'0D',value:60,unit:'km/h',at}]);
 const r=recordedFuelEstimate(rows);
 assert.equal(r.coveredMs,4000);assert.equal(r.intervals,1);assert.equal(r.litresPer100Km,10);
 assert.equal(recordedFuelEstimate(rows.filter(x=>x.pid==='5E')),null);
 const stationary=recordedFuelEstimate(rows.map(x=>x.pid==='0D'?{...x,value:0}:x));
 assert.equal(stationary.litresPer100Km,null);assert.ok(stationary.litres>0);
 assert.equal(recordedFuelEstimate(rows.map(x=>x.pid==='5E'?{...x,value:0}:x)).litresPer100Km,0);
});
test('Android live CSV bridge keeps private cache, validates format, and cleans owned file',async()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const writes=[],shares=[],deletes=[],timers=[];
 const filesystem={readdir:async()=>({files:[]}),writeFile:async x=>{writes.push(x);return {uri:'file:///private/cache/'+x.path}},stat:async()=>({size:42}),deleteFile:async x=>deletes.push(x)};
 const share={canShare:async()=>({value:true}),share:async x=>shares.push(x)};
 const window={location:{hash:'#/home'},Capacitor:{Plugins:{Filesystem:filesystem,Share:share,App:{addListener:()=>Promise.resolve()}}}};
 const document={querySelector:()=>null,documentElement:{lang:'en'}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/native/native-platform.js'),'utf8'),{window,document,console,setTimeout:(fn,ms)=>{timers.push({fn,ms});return 1}});
 const c=createLiveCapture();c.start(100);c.add([sample('0D','410D00',100)],100);c.stop();
 const csv=c.csv(),name='3al-tabloh-obd-live-1970-01-01.csv',platform=window.TablohPlatform;
 assert.equal((await platform.shareObdFile(csv,name)).chooserShown,true);
 assert.equal(writes[0].directory,'CACHE');assert.equal(writes[0].encoding,'utf8');assert.equal(shares.length,1);
 await assert.rejects(()=>platform.shareObdFile(csv,'../'+name));
 await assert.rejects(()=>platform.shareObdFile('bad',name));
 await assert.rejects(()=>platform.shareObdFile(csv,'3al-tabloh-obd-report-1970-01-01.csv'));
 await assert.rejects(()=>platform.shareObdFile(csv+'x'.repeat(128*1024),name));
 assert.equal(writes.length,1);
 timers.find(x=>x.ms===900000).fn();await Promise.resolve();await Promise.resolve();
 assert.equal(deletes[0].path,writes[0].path);
});
