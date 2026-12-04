'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const catalog=require('../diagnostics/catalog-core.js'),snapshot=require('../diagnostics/knowledge-curated.json'),baseline=require('../diagnostics/codes.json'),{PIN,normalize,compare}=require('../scripts/import-obdex-reference.cjs');

test('bundled English definitions are unique and Arabic coverage is measured, not assumed',()=>{
 const entries=catalog.prepare(catalog.validate(baseline));
 assert.equal(entries.length,9533);
 assert.equal(new Set(entries.map(x=>x.code)).size,9533);
 assert.equal(entries.filter(x=>x.descriptionAr).length,95);
 assert.equal(entries.find(x=>x.code==='B0001').descriptionAr,null);
 assert.match(entries.find(x=>x.code==='B0001').description,/Deployment Control/);
 assert.equal(catalog.search(entries,'P٠٣٠٠','P').items[0].code,'P0300');
 assert.equal(catalog.search(entries,'تقطّع احتراق','P').items.length,7);
 assert.equal(catalog.search(entries,'حرارة سائل تبريد','P').items[0].system,'P');
});

test('generated bilingual explanations are pinned, validated and omit repair prices and command features',()=>{
 const body=fs.readFileSync(path.join(__dirname,'../diagnostics/knowledge-curated.json'));
 assert.equal(crypto.createHash('sha256').update(body).digest('hex'),'2581c5627f10d83630608c42ab32e196a73c097dcaa95bbece1b69f23c00dfda');
 const records=catalog.validateDetails(snapshot);
 assert.equal(records.size,29);
 for(const [code,row] of records){
  assert.match(code,/^P0/);
  assert.ok(row.explanationAr&&row.explanationEn);
  assert.equal(row.source,PIN.source);
  assert.ok(catalog.hasDetail(code));
  assert.equal(Object.hasOwn(row,'repair'),false);
  assert.equal(Object.hasOwn(row,'estimated_cost_eur'),false);
  assert.equal(Object.hasOwn(row,'confidence'),false);
 }
 assert.equal(catalog.hasDetail('P1300'),false);
 assert.equal(catalog.hasDetail('B0001'),false);
 assert.throws(()=>catalog.validateDetails({...snapshot,license:'MIT'}),/invalid/);
 assert.throws(()=>catalog.validateDetails({...snapshot,sourceSha256:'unverified'}),/invalid/);
 assert.throws(()=>catalog.validateDetails({...snapshot,records:[snapshot.records[0],...snapshot.records.slice(0,-1)]}),/invalid/);
});

test('detail lookups are lazy, local-only, cache successful parses, and allow recovery',async()=>{
 let requests=0;
 const local=async(url,options)=>{
  requests++;
  assert.equal(url,'./knowledge-curated.json');
  assert.equal(options.credentials,'same-origin');
  if(requests===1)return {ok:false};
  return {ok:true,json:async()=>snapshot};
 };
 assert.equal(await catalog.detail('B0001',local),null);
 assert.equal(requests,0);
 await assert.rejects(catalog.detail('P0300',local),/unavailable/);
 const [misfire,cat]=await Promise.all([catalog.detail('P0300',local),catalog.detail('p0420',local)]);
 assert.equal(requests,2);
 assert.match(misfire.explanationAr,/احتراق/);
 assert.match(cat.explanationEn,/threshold/);
 assert.ok(misfire.causesEn.length&&misfire.symptomsEn.length);
});

test('import blocks malformed or duplicate rows and reports conflicting titles without merging',()=>{
 assert.throws(()=>normalize([]),/row count/);
 const use=baseline.codes.map(([code,title])=>({code,title:{en:title}}));
 const rows=normalize(use);
 assert.equal(compare(rows,baseline).matching,9533);
 const oldTitle=use[0].title.en;
 use[0].title.en='Different upstream wording';
 const result=compare(normalize(use),baseline);
 assert.deepEqual(result.conflicts,[use[0].code]);
 assert.equal(result.matching,9532);
 assert.equal(baseline.codes[0][1],oldTitle);
 use[1].code=use[0].code;
 assert.throws(()=>normalize(use),/duplicate/);
});
