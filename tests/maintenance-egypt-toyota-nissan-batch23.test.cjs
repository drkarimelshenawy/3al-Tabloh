'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=require('../data/maintenance-research/egypt-toyota-nissan-variants-batch23.json');
const roster=require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
const score=require('../data/maintenance-research/egypt-market-coverage-scorecard-v1.json');
test('three Toyota Egypt new-car catalog models added without model-year guessing',()=>{
 assert.ok(roster.records.length>=299); // Batch23 snapshot; later official models may expand it
 assert.equal(roster.summary.year_verified_2025,9);
 assert.ok(roster.summary.year_verified_2026>=32);
 assert.equal(roster.summary.year_still_pending,258);
 const ids=new Set();
 for(const name of ['ACE','Hiace','Coaster']){
  const r=roster.records.find(x=>x.make==='Toyota'&&x.model===name);
  assert.ok(r);assert.ok(!ids.has(r.id));ids.add(r.id);
  assert.equal(r.model_year,null);
  assert.equal(r.owner_manual_exact_egypt_match,false);
  assert.equal(r.maintenance_exact_egypt_match,false);
  assert.equal(r.approved_for_reminders,false);
  assert.match(r.official_market_listing_url,/^https:\/\/toyota\.com\.eg\//);
 }
 assert.equal(score.egypt_official_sources_survey.distinct_brand_names,55);
 assert.equal(score.egypt_official_sources_survey.model_names,roster.records.length);
 assert.equal(score.egypt_official_sources_survey.reminders_enabled,0);
});
test('nine real Egyptian grade records carry no auto-fitment or invented maintenance interval',()=>{
 assert.equal(src.engine_gearbox_grade_evidence.length,9);
 assert.equal(src.summary.conflicting_manufacturer_page_claims_recorded,4);
 const ids=new Set();
 for(const v of src.engine_gearbox_grade_evidence){
  assert.ok(!ids.has(v.id));ids.add(v.id);
  assert.ok(roster.records.some(r=>r.make===v.make&&r.model===v.model));
  assert.equal(v.model_year,null);
  assert.equal(v.approved_for_reminders,false);
  assert.equal(v.official_Egypt_periodic_maintenance_exact_match,false);
  assert.ok(/^https:\/\//.test(v.official_source_url));
 }
 const t=src.engine_gearbox_grade_evidence.filter(x=>x.make==='Toyota'&&x.model==='ACE');
 assert.equal(t.length,3);
 assert.deepEqual([...new Set(t.map(x=>x.transmission))].sort(),['automatic','manual']);
 const sunny=src.engine_gearbox_grade_evidence.filter(x=>x.model==='Sunny');
 assert.deepEqual(sunny.map(x=>x.transmission).sort(),['4-speed automatic','manual']);
 const magnite=src.engine_gearbox_grade_evidence.filter(x=>x.model==='Magnite');
 assert.equal(magnite.length,2);assert.ok(magnite.every(x=>x.transmission==='CVT'));
});
test('manufacturer contradictory specs are preserved as unresolved gates',()=>{
 for(const r of src.official_page_ambiguities){
  assert.equal(r.status,'unresolved_official_webpage_inconsistency');
  assert.equal(r.affects_MY2025_2026_maintenance_approval,true);
  assert.equal(r.approved_for_reminders,false);
 }
 assert.ok(src.official_page_ambiguities.some(x=>x.id==='kia-seltos-turbo-engine-badge-2026'));
 assert.ok(src.official_page_ambiguities.some(x=>x.id==='toyota-hiace-ace-vip-grade-label'));
});
test('CSV exports have exactly one line per indexed model and grade',()=>{
 const dir=path.join(__dirname,'../data/maintenance-research');
 const count=f=>fs.readFileSync(path.join(dir,f),'utf8').trim().split(/\r?\n/).length;
 assert.equal(count('egypt-official-showroom-master-v2.csv'),roster.records.length+1);
 assert.equal(count('egypt-market-coverage-scorecard-v1.csv'),56);
 assert.equal(count('egypt-toyota-nissan-variants-batch23.csv'),10);
});
