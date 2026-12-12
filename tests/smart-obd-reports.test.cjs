'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{compareSavedPair,inspectionCsv}=require('../diagnostics/smart-obd-reports.js');
const report=(id,at,extra={})=>Object.assign({id,at,transport:'wifi'},extra);
const BEFORE=report('insp-0000000001',Date.UTC(2026,4,1,9,0,0),{vehicleId:'car-1',storedDtc:['P0300','P0420'],pendingDtc:[],permanentDtc:[],readiness:{mil:true,dtcCount:2,monitors:[]}});
const AFTER=report('insp-0000000002',Date.UTC(2026,4,2,9,0,0),{vehicleId:'car-1',storedDtc:['P0420','P0171'],pendingDtc:[],permanentDtc:[],readiness:{mil:true,dtcCount:2,monitors:[]}});

test('compare refuses a pair it cannot order or that mixes two vehicles',()=>{
 assert.equal(compareSavedPair(null,'insp-0000000001','insp-0000000002'),null);
 assert.equal(compareSavedPair([BEFORE,AFTER],'insp-0000000001','insp-0000000001'),null,'a report cannot be compared with itself');
 assert.equal(compareSavedPair([BEFORE,AFTER],'','insp-0000000002'),null);
 assert.equal(compareSavedPair([BEFORE,AFTER],'insp-0000000002','insp-0000000001'),null,'the newer report cannot be the before side');
 assert.equal(compareSavedPair([BEFORE,report('insp-0000000002',AFTER.at,{vehicleId:'car-2',storedDtc:[],pendingDtc:[],permanentDtc:[]})],'insp-0000000001','insp-0000000002'),null);
 assert.equal(compareSavedPair([BEFORE,AFTER],'insp-0000000001','insp-0000000009'),null,'a report that is not in the list is not compared');
});

test('compare lists added, missing and repeated codes for each mode',()=>{
 const pair=compareSavedPair([BEFORE,AFTER],'insp-0000000001','insp-0000000002');
 assert.equal(pair.beforeAt,BEFORE.at);
 assert.equal(pair.afterAt,AFTER.at);
 assert.equal(pair.priorMil,'on');
 assert.equal(pair.nextMil,'on');
 const stored=pair.modes.find(mode=>mode.key==='storedDtc');
 assert.equal(stored.priorComplete,true);
 assert.equal(stored.nextComplete,true);
 assert.deepEqual(stored.added,['P0171']);
 assert.deepEqual(stored.notSeen,['P0300']);
 assert.deepEqual(stored.repeated,['P0420']);
 const pending=pair.modes.find(mode=>mode.key==='pendingDtc');
 assert.deepEqual(pending.added,[]);
 assert.deepEqual(pending.notSeen,[]);
});

test('compare refuses to claim a code is gone when the newer scan was partial',()=>{
 const partial=Object.assign({},AFTER,{dtcEvidence:{storedDtc:{partial:true,controllers:[{source:'7E8',codes:['P0171']}]}}});
 const stored=compareSavedPair([BEFORE,partial],'insp-0000000001','insp-0000000002').modes.find(mode=>mode.key==='storedDtc');
 assert.equal(stored.nextComplete,false);
 assert.deepEqual(stored.added,['P0171'],'a code the partial scan actually reported can still be added');
 assert.equal(stored.notSeen,null,'a partial scan cannot prove a code disappeared');
});

test('compare refuses to claim an added code when the older scan was partial',()=>{
 const partialBefore=Object.assign({},BEFORE,{dtcEvidence:{storedDtc:{partial:true,controllers:[{source:'7E8',codes:['P0300']}]}}});
 const stored=compareSavedPair([partialBefore,AFTER],'insp-0000000001','insp-0000000002').modes.find(mode=>mode.key==='storedDtc');
 assert.equal(stored.priorComplete,false);
 assert.equal(stored.added,null,'the previous scan cannot prove a code was absent');
 assert.deepEqual(stored.notSeen,['P0300']);
});

test('compare reports an unverified MIL as unverified rather than off',()=>{
 const partial=Object.assign({},AFTER,{readiness:{mil:false,partial:true,monitors:[]}});
 const pair=compareSavedPair([BEFORE,partial],'insp-0000000001','insp-0000000002');
 assert.equal(pair.nextMil,'unverified');
 assert.equal(pair.priorMil,'on');
});

test('inspection CSV is a shareable table with no vehicle identity in it',()=>{
 const csv=inspectionCsv(Object.assign({},BEFORE,{nickname:'عربية كريم',name:'Toyota Corolla',make:'Toyota',model:'Corolla',year:2015}));
 assert.ok(csv.startsWith('\uFEFFsection,field,status,value,unit\r\n'),'a BOM keeps Arabic headers readable in spreadsheets');
 assert.ok(csv.endsWith('\r\n'));
 assert.ok(csv.includes('"inspection","time_utc","recorded","2026-05-01T09:00:00.000Z",""'));
 assert.ok(csv.includes('"inspection","scope","recorded","standard OBD-II; not a full-vehicle inspection",""'));
 assert.ok(csv.includes('"dtc","storedDtc","codes_reported","",""'));
 assert.ok(csv.includes('"dtc","storedDtc","code","P0300",""'));
 assert.ok(csv.includes('"dtc","pendingDtc","no_codes_reported","",""'));
 assert.ok(csv.includes('"readiness","mil","on","",""'));
 assert.ok(csv.includes('"readiness","coverage","reported","",""'));
 assert.ok(!csv.includes('Corolla'),'the CSV never carries the vehicle label');
 assert.ok(!csv.includes('كريم'));
 assert.ok(!csv.includes('car-1'),'the CSV never carries a vehicle id');
});

test('inspection CSV marks partial evidence and unverified modes instead of a clean bill',()=>{
 const csv=inspectionCsv(Object.assign({},BEFORE,{storedDtc:['P0300'],pendingDtc:null,permanentDtc:null,
  readiness:{mil:false,partial:true,monitors:[{name:'Catalyst',supported:true,complete:false}]},
  dtcEvidence:{storedDtc:{partial:true,controllers:[{source:'7E8',codes:['P0300']}]}}}));
 assert.ok(csv.includes('"dtc","storedDtc","partial","",""'));
 assert.ok(csv.includes('"dtc","pendingDtc","unverified","",""'));
 assert.ok(csv.includes('"dtc","permanentDtc","unverified","",""'));
 assert.ok(csv.includes('"readiness","mil","unverified","",""'),'a partial readiness reply cannot report the MIL as off');
 assert.ok(csv.includes('"readiness","coverage","partial","",""'));
 assert.ok(csv.includes('"readiness","Catalyst","incomplete","",""'));
});

test('inspection CSV records freeze frame values and unreadable replies separately',()=>{
 const csv=inspectionCsv(Object.assign({},BEFORE,{freezeFrame:{'05':{value:83,unit:'°C'},'02':{dtc:['P0300']}},freezeFrameEvidence:{'0C':'partial'}}));
 assert.ok(csv.includes('"freeze_frame","0C","partial","",""'));
 assert.ok(csv.includes('"freeze_frame","05","recorded","83","°C"'));
 assert.ok(csv.includes('"freeze_frame","02","trigger_code","P0300",""'));
});

test('inspection CSV refuses an inspection it cannot validate',()=>{
 assert.throws(()=>inspectionCsv({id:'short',at:1,transport:'wifi'}),/inspection-unavailable/);
 assert.throws(()=>inspectionCsv(null),/inspection-unavailable/);
 assert.throws(()=>inspectionCsv(Object.assign({},BEFORE,{transport:'serial'})),/inspection-unavailable/);
});
