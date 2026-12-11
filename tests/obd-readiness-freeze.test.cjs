'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const core=require('../diagnostics/advanced-core.js');
const profiles=require('../assets/obd-profile-store.js');
const reports=require('../diagnostics/smart-obd-reports.js');
const {vehicleHealthSnapshot,capabilitySnapshot}=require('../cockpit/obd-transports.js');
test('partial readiness cannot hide incomplete ECU evidence or imply MIL off',()=>{
 const r=core.readiness('41 01 00 07 01 00\r41 01 82 17');
 assert.equal(r.partial,true);assert.equal(r.mil,false);
 const report={readiness:r,storedDtc:[],pendingDtc:[],permanentDtc:[]};
 assert.equal(vehicleHealthSnapshot({connected:true,report}).status,'incomplete');
 assert.equal(vehicleHealthSnapshot({connected:true,report}).mil,null);
 assert.equal(capabilitySnapshot({vehicleId:'car',transport:'wifi',connected:true,report}).mil,null);
 assert.equal(reports.assess(report).phase,'insufficient');
});
test('a verified illuminated MIL remains visible even with partial readiness',()=>{
 const r=core.readiness('41 01 82 17 01 01\r41 01 00');
 assert.equal(r.partial,true);assert.equal(r.mil,true);
 assert.equal(vehicleHealthSnapshot({connected:true,report:{readiness:r}}).status,'review');
});
test('freeze frame requires exact data and rejects conflicting or truncated replies',()=>{
 assert.deepEqual(core.freeze('05','42 05 00 7B\r42 05 00 7B'),{value:83,unit:'°C'});
 assert.equal(core.freeze('05','42 05 00 7B\r42 05 00 80'),null);
 assert.equal(core.freeze('05','42 05 00 7B\r42 05 00'),null);
 assert.equal(core.freeze('0C','42 0C 00 1F'),null);
 assert.equal(core.freeze('0D','42 0D 01 32'),null);
 assert.equal(core.freeze('02','42 02 00 03 00\r42 02 00 04 20'),null);
 assert.deepEqual(core.freeze('02','42 02 00 03 00'),{dtc:['P0300']});
});
test('partial readiness survives report backup and bilingual export text',()=>{
 const sample={id:'qa-partial-001',at:123,transport:'wifi',storedDtc:[],pendingDtc:[],permanentDtc:[],readiness:core.readiness('41 01 00 07 01 00\r41 01 00')};
 const saved=profiles.normalizeInspection(sample);
 assert.equal(saved.readiness.partial,true);
 const restored=profiles.verifyInspectionBackup(profiles.inspectionsBackup('car',[saved]),'car')[0];
 assert.equal(restored.readiness.partial,true);
 const en=reports.reportSections(restored,'Test',false).map(x=>x.text).join(' ');
 const ar=reports.reportSections(restored,'Test',true).map(x=>x.text).join(' ');
 assert.match(en,/Malfunction indicator: Unverified/);
 assert.match(en,/Partial readiness responses/);assert.match(ar,/ردود الجاهزية جزئية/);
});
