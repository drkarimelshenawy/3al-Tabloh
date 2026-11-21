'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {inspectSchedule,auditSchedules}=require('../scripts/maintenance-evidence-gate.cjs');
const sample={make:'Chery',model:'Synthetic',generation:'G1',engine:'1.5',transmission:'CVT',market:'EG',modelYear:2025,sourceUrl:'https://www.chery-eg.com/example.pdf',sourceDocumentVersion:'2025',sourcePage:'12',operation:'inspect',serviceItem:'synthetic-filter',intervalKind:'recurring',intervalKm:10000,sourceCheckedOn:'2026-11-21',fitmentReviewed:true,scheduleReviewed:true,rightsReviewed:true,reviewRecordId:'synthetic-review'};
test('research records are blocked without explicit evidence review',()=>{
 const v=inspectSchedule({...sample,fitmentReviewed:false});assert.equal(v.approved,false);assert.ok(v.reasons.includes('fitment-not-reviewed'));
 for(const k of ['scheduleReviewed','rightsReviewed'])assert.equal(inspectSchedule({...sample,[k]:false}).approved,false);
});
test('rejects incomplete fitment, ambiguous service, invalid dates and unsafe source',()=>{
 for(const x of [{engine:''},{modelYear:null},{operation:'maybe'},{intervalKm:0},{sourceCheckedOn:'2026-02-30'},{sourceUrl:'http://example.com/a.pdf'},{reviewRecordId:''}])
  assert.equal(inspectSchedule({...sample,...x}).approved,false);
 assert.equal(inspectSchedule(null).approved,false);
});
test('pure gate supports explicit synthetic record without enabling reminders',()=>{
 assert.equal(inspectSchedule(sample).approved,true);
 assert.deepEqual(auditSchedules([sample,{...sample,rightsReviewed:false}]).total,2);
 assert.equal(auditSchedules([sample,{...sample,rightsReviewed:false}]).blocked,1);
 assert.throws(()=>auditSchedules({}),TypeError);
});
