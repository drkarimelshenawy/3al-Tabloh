'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const evidence=require('../data/maintenance-research/egypt-mercedes-official-MY2026-stock.json');
const survey=require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
test('Five MY2026 confirmed stock model names without six variants double-counted',()=>{
 assert.equal(evidence.trim_variants.length,6);
 assert.equal(evidence.summary.new_unique_make_model_names,5);
 assert.equal(survey.summary.market_names_recorded,survey.records.length);
 assert.equal(survey.summary.year_verified_2025,survey.records.filter(x=>x.model_year===2025).length);
 assert.equal(survey.summary.year_verified_2026,survey.records.filter(x=>x.model_year===2026).length);
 assert.equal(survey.summary.year_still_pending,survey.records.filter(x=>x.model_year===null).length);
 const names=new Set(evidence.trim_variants.map(x=>x.model));
 assert.equal(names.size,5);
 const refs=new Set();
 for(const v of evidence.trim_variants){
  assert.ok(!refs.has(v.url));refs.add(v.url);
  assert.equal(v.country,'EG');assert.equal(v.model_year,2026);
  assert.match(v.url,/^https:\/\/www\.mercedes-benz\.com\.eg\/en\/passengercars\/buy\/new-car\/product\.html\//);
  assert.equal(v.owner_manual_2026_local_verified,false);
  assert.equal(v.official_local_schedule_matched,false);
  assert.equal(v.approved_for_reminders,false);
 }
});
test('CLA engine and generation mismatch blocks common scheduling',()=>{
 const c=evidence.trim_variants.filter(v=>v.model==='CLA');
 assert.equal(c.length,2);
 assert.deepEqual(new Set(c.map(x=>x.class_code)),new Set(['C118','C178']));
 assert.deepEqual(new Set(c.map(x=>x.cc)),new Set([1332,1499]));
 const eqa=evidence.trim_variants.find(x=>x.model==='EQA');
 assert.equal(eqa.engine,'electric');assert.equal(eqa.cc,null);
});
test('no imported owner manual or approved schedule just because a car is in stock',()=>{
 for(const id of evidence.model_records_added){
  const r=survey.records.find(x=>x.id===id);assert.ok(r);
  assert.equal(r.model_year,2026);
  assert.equal(r.owner_manual_url,null);
  assert.equal(r.maintenance_schedule_url,null);
  assert.equal(r.approved_for_reminders,false);
  assert.equal(r.owner_manual_exact_egypt_match,false);
  assert.equal(r.maintenance_exact_egypt_match,false);
 }
});
