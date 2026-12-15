'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const cards=require('../assets/autohome-obd-cards.js');
const diag=require('../diagnostics/connection-diagnostics.js');
const data=require('../diagnostics/obd-data-controls.js');
const at=Date.UTC(2026,11,10,9);
test('the AutoHome cards say what is missing instead of showing a zero',()=>{
 const empty=cards.cardData({lang:'en'});
 assert.equal(empty.health.state,'empty');
 assert.equal(empty.obd.state,'empty');
 assert.equal(empty.battery.state,'empty');
 assert.match(empty.battery.text,/Not measured/);
 assert.deepEqual(empty.obd.codes,[]);
});
test('the AutoHome cards follow the stored inspection and the live voltage',()=>{
 const report={at,storedDtc:['P0300'],pendingDtc:[],permanentDtc:[],readiness:{monitors:[{complete:true},{complete:false}]}};
 const view=cards.cardData({report,alerts:[{id:'a'},{id:'b'}],voltage:11.1,lang:'ar'});
 assert.equal(view.health.state,'attention');
 assert.equal(view.obd.state,'attention');
 assert.deepEqual(view.obd.codes,['P0300']);
 assert.equal(view.battery.state,'attention');
 assert.equal(view.alerts,2);
 const ok=cards.cardData({report:{at,storedDtc:[],pendingDtc:[],permanentDtc:[],readiness:{mil:false,monitors:[{complete:true}]}},voltage:12.6,lang:'en'});
 assert.equal(ok.health.state,'ok');
 assert.equal(ok.battery.state,'ok');
 assert.match(ok.battery.text,/12.6 V/);
});
test('connection diagnostics counts only recorded events',()=>{
 const view=diag.summarize({transport:'wifi',permission:'granted',events:[
  {kind:'ok',at:at},{kind:'ok',at:at+1},{kind:'error',at:at+2,code:'timeout'},
  {kind:'stopped',at:at+3,reason:'adapter-dropped'},{kind:'bogus',at:at+4},{kind:'ok',at:0}]});
 assert.equal(view.ok,2);
 assert.equal(view.error,1);
 assert.equal(view.lastError.code,'timeout');
 assert.equal(view.lastStop.reason,'adapter-dropped');
 assert.equal(diag.summarize({}).permission,'unknown');
 assert.equal(diag.summarize({transport:'ftp'}).transport,null);
});
test('the technical summary carries counters and no secrets',()=>{
 const view=diag.summarize({transport:'wifi',permission:'granted',events:[{kind:'error',at:at,code:'timeout'}]});
 const text=diag.technicalSummary(view,'en');
 assert.match(text,/Successful requests: 0/);
 assert.match(text,/Failed requests: 1/);
 assert.match(text,/No host, token or reading is included/);
 assert.doesNotMatch(text,/192\.168|token=|password/i);
 assert.equal(diag.technicalSummary(null,'ar'),'');
});
test('the data inventory counts what is stored and nothing else',()=>{
 const view=data.inventory({inspections:[{id:'a',at}],alerts:[{id:'b'},{id:'c'}],liveCaptures:[]});
 assert.equal(view.inspections,1);
 assert.equal(view.alerts,2);
 assert.equal(view.total,3);
 assert.ok(view.bytes>0);
 assert.equal(data.inventory({}).total,0);
 assert.match(data.summaryLine(view,'en'),/1 inspections, 2 alerts/);
});
test('the privacy statements say VIN is not stored and nothing leaves the device',()=>{
 const ar=data.statements('ar'),en=data.statements('en');
 assert.ok(ar.some(line=>/VIN/.test(line)&&/غير مخزّن/.test(line)));
 assert.ok(en.some(line=>/Nothing leaves the device/.test(line)));
 assert.equal(ar.length,5);
});
test('the export payload is versioned and carries only the stored rows',()=>{
 const payload=data.exportPayload({vehicleId:'v1',inspections:[{id:'a'}],alerts:[],now:at});
 assert.equal(payload.format,'3al-tabloh-obd-export');
 assert.equal(payload.version,data.VERSION);
 assert.equal(payload.vehicleId,'v1');
 assert.deepEqual(payload.inspections,[{id:'a'}]);
 assert.equal(payload.exportedAt,at);
 assert.deepEqual(data.exportPayload({}).inspections,[]);
});
