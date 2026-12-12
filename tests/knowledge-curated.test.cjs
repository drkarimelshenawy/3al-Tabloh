'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const core=require('../diagnostics/catalog-core.js');
const data=JSON.parse(fs.readFileSync('diagnostics/knowledge-curated.json','utf8'));
test('every curated record names its area in both languages',()=>{
 assert.equal(data.records.length,29);
 for(const row of data.records){
  assert.ok(row.area&&row.area.ar&&row.area.en,row.code+' needs an area');
  assert.ok(row.area.ar.length<=80&&row.area.en.length<=80);
 }
});
test('Arabic causes are translations of the same record and keep the English beside them',()=>{
 const withArabic=data.records.filter(row=>row.causesAr);
 assert.equal(withArabic.length,data.coverage.withArabicCauses);
 assert.ok(withArabic.length>=10,'the batch must stay a real batch');
 for(const row of withArabic){
  assert.equal(row.causesAr.length,row.causesEn.length,row.code+' causes must line up one to one');
  assert.ok(row.causesAr.every(text=>typeof text==='string'&&text.trim().length>10),row.code);
  assert.ok(row.causesEn.every(text=>typeof text==='string'&&text.trim().length>10),row.code);
 }
});
test('suggested checks are labelled as derived and never replace the source text',()=>{
 const withChecks=data.records.filter(row=>row.checksAr);
 assert.equal(withChecks.length,data.coverage.withChecks);
 for(const row of withChecks){
  assert.equal(row.checksBasis,'derived-from-causes',row.code);
  assert.ok(row.checksAr.length>=3&&row.checksAr.length<=8,row.code);
  assert.ok(row.checksAr.every(text=>typeof text==='string'&&text.trim().length>15),row.code);
  assert.ok(row.causesEn.length>0,row.code+' cannot have checks without the source causes');
 }
});
test('no record carries Arabic content without its English original',()=>{
 for(const row of data.records){
  if(row.causesAr)assert.ok(Array.isArray(row.causesEn)&&row.causesEn.length,row.code);
  if(row.checksAr)assert.ok(Array.isArray(row.causesEn)&&row.causesEn.length,row.code);
  if(row.explanationAr)assert.ok(typeof row.explanationEn==='string'&&row.explanationEn.trim(),row.code);
 }
});
test('the batch records where every new record came from and under which licence',()=>{
 assert.ok(Array.isArray(data.batches)&&data.batches.length>=1);
 assert.equal(data.source,'https://github.com/foerbsnavi/obdex/tree/9ba1ffa095f3140d9e21b985b322ddea3134bb60');
 assert.equal(data.license,'CC0-1.0');
 const codes=new Set(data.records.map(row=>row.code));
 for(const batch of data.batches){
  assert.ok(batch.id&&batch.source&&batch.license,batch.id);
  assert.equal(batch.source,data.source);
  assert.equal(batch.license,data.license);
  assert.ok(batch.codes.length>0);
  for(const code of batch.codes)assert.ok(codes.has(code),code+' in batch but not in records');
 }
 assert.deepEqual([...data.batches[0].codes].sort(),data.records.filter(row=>row.checksAr).map(row=>row.code).sort());
});
test('the catalog validator accepts the extended file and carries the new fields',()=>{
 const rows=core.validateDetails(data);
 assert.equal(rows.size,data.records.length);
 const p0016=rows.get('P0016');
 assert.equal(p0016.causesAr.length,p0016.causesEn.length);
 assert.equal(p0016.checksAr.length,3);
 assert.equal(p0016.area.en,'Timing');
 assert.equal(p0016.checksBasis,'derived-from-causes');
 const bare=rows.get('P0106');
 assert.equal(bare.causesAr,null);
 assert.equal(bare.checksAr,null);
 assert.equal(bare.area.en,'Air intake');
});
test('the validator refuses a record whose Arabic causes do not line up with the English',()=>{
 const broken=JSON.parse(JSON.stringify(data));
 broken.records.find(row=>row.code==='P0016').causesAr.pop();
 assert.throws(()=>core.validateDetails(broken),/invalid-detail-row/);
 const noArea=JSON.parse(JSON.stringify(data));
 delete noArea.records.find(row=>row.code==='P0016').area.ar;
 assert.throws(()=>core.validateDetails(noArea),/invalid-detail-row/);
});
