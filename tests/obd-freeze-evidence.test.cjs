'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {freeze,freezeEvidence}=require('../diagnostics/advanced-core.js');
const decoder=require('../diagnostics/advanced-core.js'),store=require('../assets/obd-profile-store.js');
const {scanDiagnostics}=require('../cockpit/obd-transports.js');
const {inspectionCsv,reportSections}=require('../diagnostics/smart-obd-reports.js');

test('Freeze Frame preserves actual zero, decoded codes and existing scalar units',()=>{
 const values=[
  ['0D','42 0D 00 00',{value:0,unit:'km/h'}],['05','42 05 00 00',{value:-40,unit:'°C'}],
  ['0C','42 0C 00 1F 40',{value:2000,unit:'rpm'}],['02','42 02 00 01 33',{dtc:['P0133']}],['02','42 02 00 00 00',{dtc:[]}]
 ];
 for(const [pid,raw,reading] of values){
  assert.deepEqual(freezeEvidence(pid,raw),{state:'verified',reading});assert.deepEqual(freeze(pid,raw),reading);
 }
});
test('no verified response is distinct from a truncated or mismatched payload',()=>{
 for(const [pid,raw] of [['05','NO DATA'],['05','42 05 01 7B'],['05',null],['42','42 42 00 00'],['__proto__','42050000']]){
  assert.deepEqual(freezeEvidence(pid,raw),{state:'unavailable',reading:null});assert.equal(freeze(pid,raw),null);
 }
 for(const fragment of ['7E8 04 42 05 00','42 05 00','4205007','42 05 00 7B AA']){
  assert.deepEqual(freezeEvidence('05',fragment+'\r42 05 00 7B'),{state:'partial',reading:null});
  assert.equal(freeze('05',fragment+'\r42 05 00 7B'),null);
 }
});
test('complete matching ECU replies can agree; disagreement never exposes a candidate',()=>{
 const good='7E8 04 42 05 00 7B\r7E9 04 42 05 00 7B';
 assert.deepEqual(freezeEvidence('05',good),{state:'verified',reading:{value:83,unit:'°C'}});
 assert.deepEqual(freezeEvidence('05',good+'\r7EA 04 42 05 00 7C'),{state:'conflicting',reading:null});
});
test('existing diagnostic requests, saved history, backup, CSV and PDF retain reasons without raw traffic',async()=>{
 const calls=[];
 const input={'020200':'NO DATA','020500':'42 05 00 7B\r42 05 00 7C','020C00':'420C001F','020D00':'42 0D 00 00'};
 const report=await scanDiagnostics(async cmd=>{calls.push(cmd);return input[cmd]||'NO DATA'},decoder,[]);
 assert.deepEqual(calls,['0101','03','07','0A','020200','020500','020C00','020D00']);
 assert.deepEqual(report.freezeFrameEvidence,{'02':'unavailable','05':'conflicting','0C':'partial'});
 const record=store.normalizeInspection({...report,id:'obd-fixture-2026',at:Date.UTC(2026,11,12),transport:'wifi',
  freezeFrame:{...report.freezeFrame,'05':{value:83,unit:'°C'}},freezeFrameEvidence:{...report.freezeFrameEvidence,'42':'partial','FE':'private raw bytes'}});
 assert.deepEqual(record.freezeFrame,{'0D':{value:0,unit:'km/h'}});
 assert.deepEqual(record.freezeFrameEvidence,report.freezeFrameEvidence);
 assert.deepEqual(store.verifyInspectionBackup(store.inspectionsBackup('car-fixture',[record]),'car-fixture')[0],record);
 assert.match(inspectionCsv(record),/"05","conflicting"/);
 assert.match(inspectionCsv(record),/"0C","partial"/);
 assert.doesNotMatch(inspectionCsv(record),/"83"|private raw bytes/);
 assert.match(reportSections(record,'Demo',false).map(x=>x.text).join(' '),/05 · Conflicting replies/);
 assert.match(reportSections(record,'Demo',true).map(x=>x.text).join(' '),/0C · رد ناقص/);
 const legacy=store.normalizeInspection({...record,freezeFrameEvidence:undefined});
 assert.ok(!Object.hasOwn(legacy,'freezeFrameEvidence'));assert.deepEqual(legacy.freezeFrame,record.freezeFrame);
});
