'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const core=require('../trips/trip-core.js');
const vehicle='test-car';
const valid={version:1,revision:0,entries:[]};
test('empty uninitialized journal is allowed',()=>{
 assert.deepEqual(core.validateJournal(null,vehicle),{revision:0,entries:[],invalidCount:0});
});
test('valid v1 journal remains writable',()=>{
 const journal=core.validateJournal(valid,vehicle);
 assert.equal(journal.invalidCount,0);
 assert.equal(journal.revision,0);
});
test('corrupt journal metadata is quarantined and never overwritten',()=>{
 for(const value of [
 {version:1,revision:-1,entries:[]},
 {version:1,revision:1.5,entries:[]},
 {version:1,revision:'0',entries:[]},
 {version:1,entries:[]},
 {version:2,revision:0,entries:[]},
 {revision:0,entries:[]},
 {version:1,revision:0,entries:'not-array'},
 ]) {
  const checked=core.validateJournal(value,vehicle);
  assert.ok(checked.invalidCount>0,JSON.stringify(value));
  assert.throws(()=>core.nextJournal(value,{type:'delete',id:'missing'},vehicle),/journal-corrupt/);
 }
});
