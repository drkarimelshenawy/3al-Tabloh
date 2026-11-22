'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const {assessCatalogEvidence}=require('../scripts/catalog-source-trust.cjs');
test('empty and malformed records fail closed',()=>{for(const x of [null,[],{},'x'])assert.equal(assessCatalogEvidence(x).status,'BLOCKED_BY_EVIDENCE');});
test('a source URL cannot substitute independent rights or fitment evidence',()=>{const x=assessCatalogEvidence({sourceUrl:'https://example.org/a.pdf',fitmentEvidenceUrl:'https://example.org/a.pdf',rightsEvidenceUrl:'https://example.org/a.pdf'});assert.ok(x.reasons.includes('missing-independent-fitment-evidence'));assert.ok(x.reasons.includes('missing-independent-rights-evidence'));});
test('unsafe URLs are rejected',()=>{for(const u of ['http://example.org/a','https://u:p@example.org/a','https://example.org/a#frag','not-a-url'])assert.ok(assessCatalogEvidence({sourceUrl:u}).reasons.includes('unsafe-source-url'));});
test('even complete-looking metadata never automatically approves fitment',()=>{const x=assessCatalogEvidence({make:'A',model:'B',generation:'C',engine:'D',transmission:'E',market:'EG',modelYear:2026,sourceTitle:'S',sourceVersion:'v1',sourcePage:'2',reviewer:'R',licenseEvidence:'L',sourceUrl:'https://example.org/a.pdf',fitmentEvidenceUrl:'https://example.org/fit',rightsEvidenceUrl:'https://example.org/rights',manuallyReviewed:true});assert.deepEqual(x.reasons,[]);assert.equal(x.reminderFitmentApproved,false);assert.equal(x.status,'BLOCKED_BY_EVIDENCE');});

test('independent evidence must use safe HTTPS URLs without credentials, query or fragments',()=>{
 const base={sourceUrl:'https://example.org/a.pdf',fitmentEvidenceUrl:'https://example.org/fit',rightsEvidenceUrl:'https://example.org/rights'};
 for(const value of ['http://example.org/fit','https://user:pass@example.org/fit','https://example.org/fit?token=secret','https://example.org/fit#part','javascript:alert(1)','not-a-url']){
  const x=assessCatalogEvidence({...base,fitmentEvidenceUrl:value});
  assert.ok(x.reasons.includes('missing-independent-fitment-evidence'),value);
 }
 for(const value of ['http://example.org/rights','https://example.org/rights#x','https://user@example.org/rights']){
  const x=assessCatalogEvidence({...base,rightsEvidenceUrl:value});
  assert.ok(x.reasons.includes('missing-independent-rights-evidence'),value);
 }
});
test('equivalent normalized URL cannot masquerade as independent evidence',()=>{
 const base={sourceUrl:'https://example.org/a.pdf',fitmentEvidenceUrl:'https://EXAMPLE.ORG/a.pdf',rightsEvidenceUrl:'https://example.org/rights'};
 assert.ok(assessCatalogEvidence(base).reasons.includes('missing-independent-fitment-evidence'));
 assert.ok(assessCatalogEvidence({...base,fitmentEvidenceUrl:'https://example.org/fit',rightsEvidenceUrl:'https://EXAMPLE.ORG/fit'}).reasons.includes('missing-independent-rights-evidence'));
});

test('reserved and numeric hosts cannot be used as catalog evidence',()=>{
 const hosts=['127.0.0.1','192.168.1.2','10.0.0.1','docs.local','files.internal','manual.test','manual.invalid','manual.example','localhost'];
 for(const host of hosts){
  const url='https://'+host+'/evidence.pdf';
  assert.ok(assessCatalogEvidence({sourceUrl:url}).reasons.includes('unsafe-source-url'),url);
  assert.ok(assessCatalogEvidence({sourceUrl:'https://example.org/manual.pdf',fitmentEvidenceUrl:url}).reasons.includes('missing-independent-fitment-evidence'),url);
  assert.ok(assessCatalogEvidence({sourceUrl:'https://example.org/manual.pdf',fitmentEvidenceUrl:'https://example.org/fit',rightsEvidenceUrl:url}).reasons.includes('missing-independent-rights-evidence'),url);
 }
});

test('URL parser normalization must not hide whitespace or control characters',()=>{
 const base={sourceUrl:'https://example.org/manual.pdf',fitmentEvidenceUrl:'https://example.org/fit',rightsEvidenceUrl:'https://example.org/rights'};
 for(const value of ['https://example.org/ma nual.pdf','https://example.org/\tmanual.pdf','https://example.org/manual.pdf\n',' https://example.org/manual.pdf','https://example.org/manual.pdf\r']){
  assert.ok(assessCatalogEvidence({...base,sourceUrl:value}).reasons.includes('unsafe-source-url'),JSON.stringify(value));
  assert.ok(assessCatalogEvidence({...base,fitmentEvidenceUrl:value}).reasons.includes('missing-independent-fitment-evidence'),JSON.stringify(value));
  assert.ok(assessCatalogEvidence({...base,rightsEvidenceUrl:value}).reasons.includes('missing-independent-rights-evidence'),JSON.stringify(value));
 }
});

test('catalog evidence rejects bidi controls, URL backslashes and alternate ports',()=>{
 const base={sourceUrl:'https://example.org/manual.pdf',fitmentEvidenceUrl:'https://example.org/fit',rightsEvidenceUrl:'https://example.org/rights'};
 const unsafe=['https://example.org:8443/manual.pdf','https://example.org\\\\manual.pdf','https://example.org/\u202efoo.pdf','https://example.org/\u2066foo.pdf'];
 for(const url of unsafe){
  assert.ok(assessCatalogEvidence({...base,sourceUrl:url}).reasons.includes('unsafe-source-url'),JSON.stringify(url));
  assert.ok(assessCatalogEvidence({...base,fitmentEvidenceUrl:url}).reasons.includes('missing-independent-fitment-evidence'),JSON.stringify(url));
  assert.ok(assessCatalogEvidence({...base,rightsEvidenceUrl:url}).reasons.includes('missing-independent-rights-evidence'),JSON.stringify(url));
 }
});


test('invisible Unicode spacing cannot pass as a catalog evidence URL',()=>{
 const base={sourceUrl:'https://example.org/manual.pdf',fitmentEvidenceUrl:'https://example.org/fit',rightsEvidenceUrl:'https://example.org/rights'};
 for(const char of ['\u00a0','\u200b','\u200e','\u202f','\ufeff']){
  const url='https://example.org/'+char+'manual.pdf';
  assert.ok(assessCatalogEvidence({...base,sourceUrl:url}).reasons.includes('unsafe-source-url'),JSON.stringify(url));
  assert.ok(assessCatalogEvidence({...base,fitmentEvidenceUrl:url}).reasons.includes('missing-independent-fitment-evidence'),JSON.stringify(url));
  assert.ok(assessCatalogEvidence({...base,rightsEvidenceUrl:url}).reasons.includes('missing-independent-rights-evidence'),JSON.stringify(url));
 }
});
