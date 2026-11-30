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
