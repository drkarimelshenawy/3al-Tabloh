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
 assert.equal(inspect(good).approved,false);
 const complete={...good,modelYear:2024,generation:'G1',engine:'1.5L',transmission:'CVT',evidenceUrl:'https://www.chery-eg.com/media/fitment/sample.html',rightsEvidenceUrl:'https://www.chery-eg.com/legal/manual-rights.html',evidenceCheckedOn:'2026-11-21',rightsCheckedOn:'2026-11-21'};
 assert.equal(inspect(complete).approved,true);
 for(const url of ['http://www.chery-eg.com/manual.pdf','https://evil.example/manual.pdf','javascript:alert(1)','https://user:pass@www.chery-eg.com/manual.pdf'])assert.equal(inspect({...good,url}).approved,false);
 for(const field of ['modelYearProven','exactFitmentProven','rightsVerified'])assert.equal(inspect({...good,[field]:false}).approved,false);
 assert.equal(inspect({...good,market:'US'}).approved,false);
 assert.equal(inspect(null).approved,false);
 assert.throws(()=>audit({}),TypeError);
});

test('rejects invalid review dates and evidence-free approvals',()=>{const {validDate}=require('../scripts/official-manual-link-gate.cjs');for(const d of ['2026-02-30','2099-01-01','2026-13-01'])assert.equal(validDate(d),false);const x={make:'Chery',model:'Mock',market:'EG',url:'https://www.chery-eg.com/media/manuals/a.pdf',modelYearProven:true,exactFitmentProven:true,rightsVerified:true,reviewedOn:'2026-11-21'};assert.equal(inspect(x).approved,false);assert.ok(inspect(x).reasons.includes('missing-rightsEvidenceUrl'));});

test('manual itself cannot self-certify exact fitment or redistribution rights',()=>{
 const good={make:'Chery',model:'Synthetic',market:'EG',url:'https://www.chery-eg.com/media/manuals/sample.pdf',modelYearProven:true,exactFitmentProven:true,rightsVerified:true,reviewedOn:'2026-11-21',modelYear:2024,generation:'G1',engine:'1.5L',transmission:'CVT',evidenceUrl:'https://www.chery-eg.com/media/fitment/sample.html',rightsEvidenceUrl:'https://www.chery-eg.com/legal/manual-rights.html',evidenceCheckedOn:'2026-11-21',rightsCheckedOn:'2026-11-21'};
 assert.equal(inspect(good).approved,true);
 const selfFitment=inspect({...good,evidenceUrl:good.url});assert.equal(selfFitment.approved,false);assert.ok(selfFitment.reasons.includes('fitment-evidence-not-independent'));
 const selfRights=inspect({...good,rightsEvidenceUrl:good.url});assert.equal(selfRights.approved,false);assert.ok(selfRights.reasons.includes('rights-evidence-not-independent'));
 for(const reviewedOn of ['2026-02-30','2099-01-01','2026-13-01'])assert.equal(inspect({...good,reviewedOn}).approved,false);
});
