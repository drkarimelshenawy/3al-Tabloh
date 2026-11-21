'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const extra=require('../data/maintenance-research/egypt-mercedes-additional-MY2026-stock.json');
const trims=require('../data/maintenance-research/egypt-egyptian-variant-evidence-batch09.json');
const market=require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
const score=require('../data/maintenance-research/egypt-market-coverage-scorecard-v1.json');
test('additional Mercedes MY26 records: 3 new model names and 6 distinct variants',()=>{
 assert.equal(extra.summary.verified_Mercedes_Egypt_model_names,3);
 assert.equal(extra.variants.length,6);
 assert.equal(market.summary.market_names_recorded,market.records.length);
 assert.equal(market.summary.year_verified_2026,market.records.filter(x=>x.model_year===2026).length);
 assert.equal(market.summary.year_still_pending,market.records.filter(x=>x.model_year===null).length);
 const merNames=[...new Set(extra.variants.map(v=>v.model))].sort();
 assert.deepEqual(merNames,['GLC','GLE','S-Class']);
 for(const row of extra.variants){
  assert.equal(row.model_year,2026);
  assert.equal(row.exact_Egypt_service_plan_verified,false);
  assert.equal(row.exact_owner_manual_verified,false);
  assert.equal(row.approved_for_reminders,false);
  assert.match(row.url,/^https:\/\/www\.mercedes-benz\.com\.eg\/en\/passengercars\/buy\/new-car\/product\.html/);
 }
 assert.deepEqual([...new Set(extra.variants.filter(v=>v.model==='GLC').map(v=>v.class_code))].sort(),['C254','X254']);
 assert.equal(extra.power_conflict.status,'manufacturer_site_conflict_not_resolved');
});
test('Egypt showroom trims represent different engines and transmission types without MY approval',()=>{
 assert.equal(trims.trim_variants.length,10);
 assert.equal(new Set(trims.trim_variants.map(v=>v.make+'|'+v.model)).size,8);
 for(const r of trims.trim_variants){
   assert.equal(r.model_year,null);
   assert.equal(r.approved_for_reminders,false);
   assert.equal(r.manufacturer_owner_manual_exact_MY_trim_matched,false);
   assert.equal(r.official_Egypt_periodic_schedule_exact_MY_trim_matched,false);
   assert.ok(market.records.some(v=>v.make===r.make&&v.model===r.model));
 }
 const k=trims.trim_variants.filter(r=>r.make==='Kia'&&r.model==='K4');
 assert.deepEqual(k.map(r=>r.transmission).sort(),['6AT','8AT']);
 const s=trims.trim_variants.filter(r=>r.make==='Kia'&&r.model==='Seltos');
 assert.deepEqual(s.map(r=>r.transmission).sort(),['7DCT','IVT']);
 assert.ok(trims.trim_variants.find(r=>r.model==='Cityray').warning.includes('conflict'));
 assert.equal(score.egypt_official_sources_survey.production_ready_schedule_model_variants,0);
});
