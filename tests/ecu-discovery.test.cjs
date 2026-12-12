'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const ecu=require('../diagnostics/ecu-discovery.js');
const at=Date.UTC(2026,11,10,9);
const report={id:'insp-000001',at,transport:'wifi',storedDtc:['P0300','P0420'],pendingDtc:['P0133'],permanentDtc:[],
 dtcEvidence:{storedDtc:{partial:false,controllers:[{source:'7E8',codes:['P0300','P0420']},{source:'18DAF110',codes:['P0300']}]},
  pendingDtc:{partial:true,controllers:[{source:'7E8',codes:['P0133']}]}},
 coverage:{transport:'wifi',protocol:'ISO 15765-4 CAN',states:{mode01:'supported'},supportedPids:['0C'],pidDiscoveryComplete:true}};
test('only addresses that answered are listed, each with the modes it answered',()=>{
 const result=ecu.discover(report);
 assert.deepEqual(result.modules.map(module=>module.address),['18DAF110','7E8']);
 const engine=result.modules.find(module=>module.address==='7E8');
 assert.deepEqual(engine.modes.map(entry=>entry.mode),['storedDtc','pendingDtc']);
 assert.deepEqual(engine.codes,['P0133','P0300','P0420']);
 const second=result.modules.find(module=>module.address==='18DAF110');
 assert.deepEqual(second.codes,['P0300']);
 assert.deepEqual(result.partial,['pendingDtc']);
 assert.equal(result.protocol,'ISO 15765-4 CAN');
});
test('a code reported by two modules keeps both sources instead of being mixed',()=>{
 const result=ecu.discover(report);
 assert.deepEqual(ecu.codeSources(result,'P0300'),['18DAF110','7E8']);
 assert.deepEqual(ecu.codeSources(result,'P0133'),['7E8']);
 assert.deepEqual(ecu.codeSources(result,'nope'),[]);
 const summary=ecu.summarize(result);
 assert.equal(summary.modules,2);
 assert.deepEqual(summary.codes,['P0133','P0300','P0420']);
 assert.equal(summary.multiple,true);
});
test('codes with no identified address are listed apart and never attributed',()=>{
 const bare={...report,storedDtc:['P0300'],pendingDtc:[],dtcEvidence:{storedDtc:{partial:false,controllers:[{source:null,codes:['P0300']}]}}};
 const result=ecu.discover(bare);
 assert.deepEqual(result.modules.map(module=>module.address),['unattributed']);
 assert.deepEqual(result.modules[0].codes,['P0300']);
 assert.deepEqual(ecu.codeSources(result,'P0300'),['unattributed']);
 assert.deepEqual(ecu.summarize(result),{modules:0,codes:[],unattributed:0,partial:0,multiple:false});
});
test('a code present in the report but missing from the controller list stays unattributed',()=>{
 const partialReport={...report,storedDtc:['P0300','U0100'],dtcEvidence:{storedDtc:{partial:true,controllers:[{source:'7E8',codes:['P0300']}]}}};
 const result=ecu.discover(partialReport);
 assert.deepEqual(result.unattributed,['U0100']);
 assert.deepEqual(ecu.codeSources(result,'U0100'),[]);
});
test('an empty or malformed inspection yields no modules instead of invented ones',()=>{
 assert.deepEqual(ecu.discover(null).modules,[]);
 assert.deepEqual(ecu.discover({}).modules,[]);
 assert.deepEqual(ecu.discover({storedDtc:['P0300'],dtcEvidence:{storedDtc:{controllers:[{source:'ZZZ',codes:['P0300']}]}}}).modules,[]);
 const empty=ecu.describe(ecu.discover(null),'en');
 assert.equal(empty.headline,'No ECU response could be verified');
 assert.deepEqual(empty.lines,[]);
});
test('the systems the adapter has not proved are always named as not established',()=>{
 const systems=ecu.unavailableSystems('en');
 assert.deepEqual(systems.map(entry=>entry.name),['ABS','Airbags','Body control module','TPMS']);
 assert.ok(systems.every(entry=>entry.status==='not established'));
 assert.equal(ecu.unavailableSystems('ar').length,4);
});
test('describe names each module with its address and its codes',()=>{
 const view=ecu.describe(ecu.discover(report),'en');
 assert.equal(view.headline,'2 modules answered');
 assert.deepEqual(view.lines.map(line=>line.address),['18DAF110','7E8']);
 assert.match(view.lines[1].detail,/Stored DTCs: P0300 P0420/);
 assert.equal(ecu.standardName('7E8','en'),'Engine response to the standard 7E0 request');
 assert.equal(ecu.standardName('18DAF110','en'),'');
});
test('a verified zero-code ECU survives decoding, inspection storage and rendering',async()=>{
 const core=require('../diagnostics/advanced-core.js');
 const obd=require('../cockpit/obd-transports.js');
 const store=require('../assets/obd-profile-store.js');
 const responses={'03':'7E8 02 43 00','07':'7E9 04 47 01 03 00'};
 const scan=await obd.scanDiagnostics(async command=>responses[command]??'NO DATA',core,[]);
 const stored=store.normalizeInspection({...scan,id:'insp-000002',at,transport:'wifi'});
 assert.deepEqual(stored.dtcEvidence.storedDtc.controllers,[{source:'7E8',codes:[]}]);
 assert.deepEqual(store.normalizeInspection(stored),stored,'the evidence survives a saved inspection round trip');
 const result=ecu.discover(stored);
 assert.deepEqual(result.modules.map(m=>[m.address,m.codes]),[['7E8',[]],['7E9',['P0300']]]);
 const view=ecu.describe(result,'en');
 assert.equal(view.headline,'2 modules answered');
 assert.match(view.lines[0].detail,/Stored DTCs: Replied, no codes/);
});
test('partial, headerless or unverified evidence cannot invent a clean response',()=>{
 const store=require('../assets/obd-profile-store.js');
 for(const evidence of [
  {partial:true,controllers:[{source:'7E8',codes:[]}]},
  {partial:false,controllers:[{source:null,codes:[]}]},
  {partial:false,controllers:[{source:'unknown',codes:[]}]},
  {partial:false,controllers:[{source:'7E8',codes:['not a code']}]},
  {partial:false,controllers:[{source:'7E8'}]}
 ]){
  const snapshot={storedDtc:[],dtcEvidence:{storedDtc:evidence}};
  assert.equal(store.normalizeDtcEvidence(evidence,[])?.controllers.length??0,0);
  assert.deepEqual(ecu.discover(snapshot).modules,[]);
 }
 const notRead={storedDtc:null,dtcEvidence:{storedDtc:{partial:false,controllers:[{source:'7E8',codes:[]}]}}};
 assert.equal(store.normalizeDtcEvidence(notRead.dtcEvidence.storedDtc,null),null);
 assert.deepEqual(ecu.discover(notRead).modules,[]);
});
