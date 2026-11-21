'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const catalog=require('../assets/car-catalog.json');
const {auditCatalog}=require('../scripts/catalog-provenance-audit.cjs');
test('audit all archive brands and models deterministically without granting fitment',()=>{
 const a=auditCatalog(catalog),b=auditCatalog(catalog);
 assert.deepEqual(a,b);assert.equal(a.stats.brands,88);assert.equal(a.stats.models,1713);
 assert.equal(a.reminderFitmentApproved,0);assert.ok(a.stats.missingFitmentEvidence>0);
 assert.ok(a.stats.missingGeneration>0);assert.ok(a.stats.missingEndYear>0);
});
test('missing generation, source and range are never silently approved',()=>{
 const x=auditCatalog([{id:'sample',ar:'تجربة',en:'Example',models:[{n:'Demo',f:2026},{n:'Demo',f:2026},{n:'Old',f:2028,t:2020}]}]);
 assert.equal(x.stats.missingGeneration,3);assert.equal(x.stats.missingEndYear,2);
 assert.equal(x.stats.duplicateKeys,1);assert.equal(x.stats.invalidYearRange,1);
 assert.equal(x.reminderFitmentApproved,0);
});
test('invalid brands and models fail closed',()=>{
 assert.throws(()=>auditCatalog({}),/invalid-catalog/);
 assert.throws(()=>auditCatalog([{id:'x',models:[]},{id:'x',models:[]}]),/invalid-brand-id/);
 assert.throws(()=>auditCatalog([{id:'x',models:[{n:''}]}]),/invalid-model/);
});
