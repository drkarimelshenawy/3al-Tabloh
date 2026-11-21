'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const doc=require('../data/maintenance-link-candidates.json');
const {auditCandidates}=require('../scripts/maintenance-candidate-coverage.cjs');
test('nine Chery research links remain blocked without vehicle and schedule evidence',()=>{
 const result=auditCandidates(doc);
 assert.equal(result.total,9);assert.equal(result.approved,0);assert.equal(result.blocked,9);
 assert.equal(result.reasons['exact-fitment-unproven'],9);
 assert.equal(result.reasons['model-year-unproven'],9);
 assert.equal(result.reasons['source-pages-and-intervals-not-reviewed'],9);
 assert.equal(result.reasons['duplicate-vehicle-candidate']||0,0);
 assert.equal(result.reasons['duplicate-source-url']||0,0);
});
test('fails closed for forged approvals and invalid URLs',()=>{
 assert.throws(()=>auditCandidates({...doc,records:[{...doc.records[0],approvedForReminders:true}]}),/claims approval/);
 for(const url of ['http://example.com','https://www.chery-eg.com.evil.test/media/maintenance_schedules/a.pdf','https://www.chery-eg.com/media/maintenance_schedules/a.pdf?redirect=1','https://www.chery-eg.com/other/a.pdf']){
  const result=auditCandidates({...doc,records:[{...doc.records[0],sourceUrl:url}]});
  assert.equal(result.approved,0);
  assert.ok(result.records[0].reasons.includes('unverified-source-domain'));
 }
});
test('duplicate model and duplicate URL are independently reported',()=>{
 const result=auditCandidates({...doc,records:[doc.records[0],{...doc.records[0]}]});
 assert.equal(result.reasons['duplicate-vehicle-candidate'],1);
 assert.equal(result.reasons['duplicate-source-url'],1);
 assert.equal(result.approved,0);
});
test('rejects malformed catalogs and preserves original data',()=>{
 assert.throws(()=>auditCandidates({records:[]}),/Invalid candidate catalog/);
 const before=JSON.stringify(doc);auditCandidates(doc);assert.equal(JSON.stringify(doc),before);
});
