'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),core=require('../diagnostics/advanced-core.js');
test('DTC distinguishes unsupported, valid empty and actual stored codes',()=>{
 assert.equal(core.dtc('NO DATA'),null);assert.deepEqual(core.dtc('43 00 00'),[]);assert.deepEqual(core.dtc('43 01 33 C1 23'),['P0133','U0123']);
 assert.deepEqual(core.payload('44','44'),[]);assert.equal(core.payload('7F 04 22','44'),null);
});
test('readiness reports MIL and actual monitor support rather than assuming readiness',()=>{
 const r=core.readiness('41 01 82 17 01 01');assert.equal(r.mil,true);assert.equal(r.dtcCount,2);assert.equal(r.monitors[0].supported,true);assert.equal(r.monitors[0].complete,false);assert.equal(r.monitors.find(x=>x.name==='Catalyst').complete,false);
 assert.equal(core.readiness('41 01 00'),null);assert.deepEqual(core.supported('41 00 80 00 00 01'),['01','20']);
});

test('multiple ECU responses cannot conceal an illuminated MIL or an incomplete monitor',()=>{
 const r=core.readiness('41 01 00 07 01 00\r41 01 82 17 01 01');assert.equal(r.mil,true);assert.equal(r.monitors.find(x=>x.name==='Catalyst').complete,false);assert.deepEqual(r.reportedDtcCounts,[0,2]);
 assert.deepEqual(core.dtc('0: 43 01\r1: 33 00 00\r43 C1 23'),['P0133','U0123']);
 assert.equal(core.payload('7F 03 43','43'),null);
 assert.deepEqual(core.freeze('0C','42 0C 00 1F 40'),{value:2000,unit:'rpm'});
});

test('supported PID discovery merges ECU bitmaps and validates block alignment',()=>{assert.deepEqual(core.supported('41 00 80 00 00 00\r41 00 40 00 00 01'),['01','02','20']);assert.equal(core.supported('41 01 FF FF FF FF',1),null)});

test('CAN DTC count is not decoded as a fault and truncation never means clean',()=>{
 assert.deepEqual(core.dtc('43 01 03 00'),['P0300']);
 assert.deepEqual(core.dtc('43 02 03 00 C1 23'),['P0300','U0123']);
 assert.deepEqual(core.dtc('43 00'),[]);
 assert.deepEqual(core.dtc('47 01 04 20','47'),['P0420']);
 assert.deepEqual(core.dtc('7E8 04 4A 01 C1 23 00 00 00','4A'),['U0123']);
 assert.equal(core.dtc('43 01'),null);
 assert.equal(core.dtc('43 00 1A FF'),null);
 assert.equal(core.dtc('43 02 03 00'),null);
 assert.equal(core.dtc('43 00\r43 02 03 00'),null);
 assert.equal(core.dtc('43'),null);
 assert.equal(core.dtc('0: 43 01\r2: 03 00'),null);
 assert.deepEqual(core.dtc('008\r0: 43 03 01 33 03 00\r1: C1 23'),['P0133','P0300','U0123']);
 assert.equal(core.dtc('008\r0: 43 03 01 33 03 00'),null);
});

test('explicit CAN framing enforces DTC count instead of inventing a legacy code from a truncated reply',()=>{
 assert.equal(core.dtc('7E8 03 43 01 03'),null);
 assert.equal(core.dtc('7E8 04 43 01 03'),null);
 assert.equal(core.dtc('7E8 02 43 00\r7E9 04 43 01 03'),null);
 assert.deepEqual(core.dtc('7E8 05 43 01 03 00 00'),['P0300']);
 assert.deepEqual(core.dtc('43 01 03'),['P0103'],'headerless legacy pair remains supported');
});

test('reports the same DTC against both explicit ECU addresses without guessing anonymous identities',()=>{
 const actual=core.dtcEvidence('7E8 04 43 01 03 00\r18DAF110 04 43 01 03 00\r43 01 33\r7E9 04 43 01 04');
 assert.deepEqual(actual,{codes:['P0300','P0133'],controllers:[
  {source:'7E8',codes:['P0300']},{source:'18DAF110',codes:['P0300']},{source:null,codes:['P0133']}
 ],partial:true});
 assert.deepEqual(core.dtcEvidence('7E8 02 43 00'),{codes:[],controllers:[{source:'7E8',codes:[]}],partial:false});
});

test('incomplete numbered DTC responses cannot be hidden by another ECU response',()=>{
 assert.deepEqual(core.dtcEvidence('43 00\r008\r0: 43 03 01 33 03 00'),{codes:null,controllers:[],partial:true});
 assert.deepEqual(core.dtcEvidence('43 00\r0: 43 01\r2: 03 00'),{codes:null,controllers:[],partial:true});
 assert.deepEqual(core.dtcEvidence('43 01 03 00\r008\r0: 43 03 01 33 03 00'),{codes:['P0300'],controllers:[{source:null,codes:['P0300']}],partial:true});
 assert.deepEqual(core.dtc('008\r0: 43 03 01 33 03 00\r1: C1 23'),['P0133','P0300','U0123']);
});

test('partial PID bitmap discovery retains verified support without claiming complete coverage',()=>{
 assert.deepEqual(core.supportedEvidence('41 00 80 00 00 01'),{pids:['01','20'],partial:false});
 assert.deepEqual(core.supportedEvidence('41 00 80 00 00 01\r41 00 40 00'),{pids:['01','20'],partial:true});
 assert.deepEqual(core.supportedEvidence('7E8 06 41 00 80 00 00 01\r7E9 06 41 00 40 00'),{pids:['01','20'],partial:true});
 assert.equal(core.supportedEvidence('41 00 80 00'),null);
 assert.deepEqual(core.supported('41 00 80 00 00 00\r41 00 40 00 00 01'),['01','02','20']);
});

test('odd-nibble ECU replies retain partial evidence rather than silently disappearing',()=>{
 assert.equal(core.readiness('41 01 00 07 01 00\r7E9 06 41 01 8').partial,true);
 assert.equal(core.freeze('05','42 05 00 7B\r42 05 00 8'),null);
 assert.deepEqual(core.dtcEvidence('43 00\r43 01 0'),{codes:null,controllers:[],partial:true});
 assert.deepEqual(core.supportedEvidence('41 00 80 00 00 00\r41 00 4'),{pids:['01'],partial:true});
});
test('extended mode IDs retain partial evidence from recognized incomplete replies',()=>{
 assert.deepEqual(core.modeSupport('46 00 80 00 00 01\r46 00 40 00 0','mode06'),{ids:['01'],hasNextPage:true,partial:true});
 assert.deepEqual(core.modeSupport('49 00 40 00 00 00\r49 00 80','mode09'),{ids:['02'],hasNextPage:false,partial:true});
 assert.equal(core.modeSupport('46 00 80 00 0','mode06'),null);
});
