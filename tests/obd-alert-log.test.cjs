'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),log=require('../diagnostics/obd-alert-log.js'),alerts=require('../cockpit/smart-obd-alerts.js');

test('a notice becomes a log record with a severity and a source',()=>{
 assert.deepEqual(alerts.alertRecord('mil','car-1',1700000000000),{id:'mil:1700000000000',at:1700000000000,type:'mil',severity:'warning',source:'vehicle',codes:[]});
 assert.deepEqual(alerts.alertRecord('new-codes','car-1',1700000000000,['P0300','P0300','bad','U0123']),
  {id:'new-codes:1700000000000',at:1700000000000,type:'new-codes',severity:'notice',source:'scan',codes:['P0300','U0123']});
 assert.deepEqual(alerts.alertRecord('disconnect','car-1',1700000000000).severity,'info');
});

test('a record is refused when it names no vehicle, no time or an unknown notice',()=>{
 assert.equal(alerts.alertRecord('mil','',1700000000000),null);
 assert.equal(alerts.alertRecord('mil','car-1',0),null);
 assert.equal(alerts.alertRecord('mil','car-1',1.5),null);
 assert.equal(alerts.alertRecord('engine-exploded','car-1',1700000000000),null,'an unknown notice never reaches the log');
});

test('the log describes each record without inventing a cause',()=>{
 const record=alerts.alertRecord('new-codes','car-1',1700000000000,['P0300']);
 const view=log.describeAlert(record,'ar');
 assert.equal(view.title,'كود عطل جديد');
 assert.equal(view.severityLabel,'تنبيه');
 assert.equal(view.source,'فحص الأكواد');
 assert.deepEqual(view.codes,['P0300']);
 const english=log.describeAlert(record,'en');
 assert.equal(english.title,'New fault code');
 assert.equal(english.source,'Code scan');
 assert.equal(log.describeAlert({at:1700000000000,type:'mil'},'ar').severity,'info','an unknown severity is reported as information, not as a warning');
 assert.equal(log.describeAlert({at:1700000000000,type:'mil',severity:'warning',source:'gps'},'ar').source,'غير محدد');
 assert.equal(log.describeAlert({at:0,type:'mil'}),null);
 assert.equal(log.describeAlert(null),null);
});

test('the log counts what it holds by severity',()=>{
 assert.deepEqual(log.summarize([{severity:'warning'},{severity:'notice'},{severity:'info'},{severity:'warning'}]),{total:4,warning:2,notice:1,info:1});
 assert.deepEqual(log.summarize([]),{total:0,warning:0,notice:0,info:0});
 assert.deepEqual(log.summarize(null),{total:0,warning:0,notice:0,info:0});
});

test('the log shows newest first and drops records it cannot date',()=>{
 const rows=log.sortNewest([{at:1000},{at:3000},{at:0},{},{at:2000}]);
 assert.deepEqual(rows.map(row=>row.at),[3000,2000,1000]);
 assert.deepEqual(log.sortNewest(null),[]);
});

test('a record time is shown only when it is a real time',()=>{
 assert.equal(log.formatTime(0),'');
 assert.equal(log.formatTime(NaN),'');
 assert.equal(log.formatTime('1700000000000'),'');
 assert.match(log.formatTime(1700000000000,'en'),/2023/);
 assert.match(log.formatTime(1700000000000,'ar'),/2023|٢٠٢٣/,'the Arabic locale may print Arabic-Indic digits');
});
