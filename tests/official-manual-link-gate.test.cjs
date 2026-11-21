'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {inspect,audit}=require('../scripts/official-manual-link-gate.cjs');
const index=require('../data/official-manual-candidates.json');
test('U06 imports only official candidate links without approving fitment or rights',()=>{
 const r=audit(index.entries);assert.equal(index.entries.length,5);assert.equal(r.total,5);assert.equal(r.safeCandidateLinks,5);assert.equal(r.approved,0);assert.equal(r.blocked,5);
 assert.equal(index.rights.includes('no PDF copied'),true);
});
test('rejects unsafe links and incomplete evidence without networking',()=>{
 const good={make:'Chery',model:'Test',market:'EG',url:'https://www.chery-eg.com/media/manuals/sample.pdf',modelYearProven:true,exactFitmentProven:true,rightsVerified:true,reviewedOn:'2026-11-21'};
 assert.equal(inspect(good).approved,true);
 for(const url of ['http://www.chery-eg.com/manual.pdf','https://evil.example/manual.pdf','javascript:alert(1)','https://user:pass@www.chery-eg.com/manual.pdf'])assert.equal(inspect({...good,url}).approved,false);
 for(const field of ['modelYearProven','exactFitmentProven','rightsVerified'])assert.equal(inspect({...good,[field]:false}).approved,false);
 assert.equal(inspect({...good,market:'US'}).approved,false);
 assert.equal(inspect(null).approved,false);
 assert.throws(()=>audit({}),TypeError);
});
