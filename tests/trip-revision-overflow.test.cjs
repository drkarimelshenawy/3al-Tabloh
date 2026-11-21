'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const trips=require('../trips/trip-core.js');
const vehicleId='test-car';
const row={id:'trip-one',vehicleId,date:'2026-11-21',from:'A',to:'B',purpose:'work',startOdo:10,endOdo:11,parkingCost:0,tollCost:0};
test('maximum safe revision is readable but never incremented or written',()=>{
 const old={version:1,revision:Number.MAX_SAFE_INTEGER,entries:[row]};
 const before=JSON.stringify(old);
 const parsed=trips.validateJournal(old,vehicleId);
 assert.equal(parsed.invalidCount,0);
 assert.equal(parsed.revision,Number.MAX_SAFE_INTEGER);
 assert.throws(()=>trips.nextJournal(old,{type:'delete',id:'trip-one'},vehicleId),/journal-revision-exhausted/);
 assert.throws(()=>trips.nextJournal(old,{type:'upsert',row},vehicleId),/journal-revision-exhausted/);
 assert.equal(JSON.stringify(old),before,'source remains intact');
});
test('last representable increment remains valid and overflow is blocked on following edit',()=>{
 const old={version:1,revision:Number.MAX_SAFE_INTEGER-1,entries:[]};
 const next=trips.nextJournal(old,{type:'upsert',row},vehicleId);
 assert.equal(next.revision,Number.MAX_SAFE_INTEGER);
 assert.equal(next.entries.length,1);
 assert.throws(()=>trips.nextJournal(next,{type:'delete',id:'trip-one'},vehicleId),/journal-revision-exhausted/);
});
test('corrupt unsafe revision stays quarantined',()=>{
 const unsafe={version:1,revision:Number.MAX_SAFE_INTEGER+1,entries:[row]};
 assert.equal(trips.validateJournal(unsafe,vehicleId).invalidCount,1);
 assert.throws(()=>trips.nextJournal(unsafe,{type:'delete',id:'trip-one'},vehicleId),/journal-corrupt/);
});
