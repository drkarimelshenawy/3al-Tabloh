'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const doc=require('../data/maintenance-link-candidates.json');
const {auditCandidates}=require('../scripts/maintenance-candidate-coverage.cjs');
test('nine Chery research links remain blocked without vehicle and schedule evidence',()=>{
 const result=auditCandidates(doc);
 assert.equal(result.total,9);
 assert.equal(result.approved,0);
 assert.equal(result.blocked,9);
 assert.equal(result.reasons['exact-fitment-unproven'],9);
 assert.equal(result.reasons['model-year-unproven'],9);
 assert.equal(result.reasons['source-pages-and-intervals-not-reviewed'],9);
});
test('fails closed for forged approvals and invalid URLs',()=>{
 assert.throws(()=>auditCandidates({...doc,records:[{...doc.records[0],approvedForReminders:true}]}),/claims approval/);
 const result=auditCandidates({...doc,records:[{...doc.records[0],sourceUrl:'http://example.com'}]});
 assert.equal(result.approved,0);
 assert.ok(result.records[0].reasons.includes('unverified-source-domain'));
});
test('rejects malformed catalogs and preserves original data',()=>{
 assert.throws(()=>auditCandidates({records:[]}),/Invalid candidate catalog/);
 const before=JSON.stringify(doc);
 auditCandidates(doc);
 assert.equal(JSON.stringify(doc),before);
});
