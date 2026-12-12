'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const clear=require('../diagnostics/obd-clear-dtc.js');
const at=Date.UTC(2026,11,10,9);
const inspection={id:'insp-000001',at,transport:'wifi',storedDtc:['P0300'],pendingDtc:['P0133'],permanentDtc:['P0420'],
 readiness:{mil:true,monitors:[{name:'Catalyst',supported:true,complete:false}]},freezeFrame:{'0C':{value:1800,unit:'rpm'}}};
const transport=()=>Promise.resolve();
test('the flag is off by default and nothing is allowed without it',()=>{
 assert.equal(clear.flagEnabled(undefined),false);
 assert.equal(clear.flagEnabled({}),false);
 assert.equal(clear.flagEnabled({clearDtc:'yes'}),false);
 assert.equal(clear.flagEnabled({clearDtc:true}),true);
 assert.deepEqual(clear.evaluate({flags:{},parked:true,inspection,transport}),{allowed:false,reason:'flag-off'});
});
test('even with the flag on, every safety condition must hold',()=>{
 const on={clearDtc:true};
 assert.equal(clear.evaluate({flags:on,parked:true,transport}).reason,'no-scan');
 assert.equal(clear.evaluate({flags:on,parked:null,inspection,transport}).reason,'parked-unknown');
 assert.equal(clear.evaluate({flags:on,parked:false,inspection,transport}).reason,'not-parked');
 assert.equal(clear.evaluate({flags:on,parked:true,speed:12,inspection,transport}).reason,'moving');
 assert.equal(clear.evaluate({flags:on,parked:true,speed:0,inspection}).reason,'transport-unavailable');
 assert.deepEqual(clear.evaluate({flags:on,parked:true,speed:0,inspection,transport}),{allowed:true,reason:'ready'});
});
test('the reasons read in both languages',()=>{
 assert.match(clear.reasonText('flag-off','en'),/off in this build/);
 assert.match(clear.reasonText('flag-off','ar'),/مقفولة/);
 assert.match(clear.reasonText('transport-unavailable','ar'),/لا يدعم/);
 assert.match(clear.reasonText('nonsense','en'),/off in this build/);
});
test('the before report keeps the codes, the indicator and the freeze frame',()=>{
 const before=clear.beforeReport(inspection);
 assert.deepEqual(before.codes,{storedDtc:['P0300'],pendingDtc:['P0133'],permanentDtc:['P0420']});
 assert.equal(before.mil,'on');
 assert.deepEqual(before.freezeFrame,{'0C':{value:1800,unit:'rpm'}});
 assert.equal(clear.beforeReport(null),null);
 assert.equal(clear.beforeReport({id:'x'}),null);
});
test('comparing before and after says what cleared, what stayed and what is new',()=>{
 const before=clear.beforeReport(inspection);
 const after={storedDtc:['P0420'],pendingDtc:[],permanentDtc:['P0420'],readiness:{mil:false}};
 const result=clear.compare(before,after);
 assert.deepEqual(result.cleared,['P0133','P0300']);
 assert.deepEqual(result.remaining,['P0420']);
 assert.deepEqual(result.added,['P0420'],'a code that moved into the stored mode is new for that mode');
 assert.equal(result.rescan,true);
 const grown=clear.compare(before,{storedDtc:['P0300','P0171'],pendingDtc:[],permanentDtc:[]});
 assert.deepEqual(grown.added,['P0171']);
 assert.deepEqual(grown.cleared,['P0133','P0420']);
 assert.equal(clear.compare(before,null),null);
});
test('the effects list says plainly what clearing does and does not do',()=>{
 const ar=clear.effects('ar'),en=clear.effects('en');
 assert.equal(ar.length,5);
 assert.equal(en.length,5);
 assert.ok(ar.some(line=>/لا يعني إصلاح العطل/.test(line)));
 assert.ok(en.some(line=>/does not repair/.test(line)));
 assert.ok(en.some(line=>/permanent codes/.test(line)));
 assert.ok(ar.every(line=>line.length>10));
});
test('the summary shows each mode and whether a freeze frame exists',()=>{
 const view=clear.summary(clear.beforeReport(inspection),'en');
 assert.deepEqual(view.lines.map(line=>line.label),['Stored DTCs','Pending DTCs','Permanent DTCs']);
 assert.equal(view.lines[0].value,'P0300');
 assert.match(view.freeze,/Freeze frame stored/);
 const empty=clear.summary(clear.beforeReport({...inspection,freezeFrame:{},storedDtc:[]}),'ar');
 assert.equal(empty.lines[0].value,'لا شيء');
 assert.match(empty.freeze,/لا توجد/);
});
