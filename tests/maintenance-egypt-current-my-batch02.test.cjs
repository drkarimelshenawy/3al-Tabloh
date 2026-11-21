'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const data=require('../data/maintenance-research/egypt-official-current-my-batch02.json');
const roster=require('../data/maintenance-research/egypt-market-model-roster-2025-2026-batch01.json');
const old=require('../data/maintenance-research/source-index-v1.json');
test('batch02 remains research-only without inferred years or rules',()=>{
 assert.equal(data.vehicles.length,5);
 assert.deepEqual(data.scope_years,[2025,2026]);
 assert.equal(data.summary.model_year_2025_or_2026_proven,0);
 assert.equal(data.summary.new_approved_rules,0);
 for(const v of data.vehicles){
  assert.equal(v.model_year,null);
  assert.equal(v.approved_for_reminders,false);
  assert.equal(v.exact_variant_matched,false);
  assert.equal(v.official_maintenance_schedule.url,null);
  for(const k of ['inspection_rules','replacement_rules','cleaning_rules'])assert.deepEqual(v.official_maintenance_schedule[k],[]);
  assert.ok(v.official_egypt_listing.startsWith('https://'));
 }
});
test('new Egypt-market profiles are not duplicates of prior Egypt roster',()=>{
 const prior=new Set([...roster.confirmed_model_year_records,...roster.market_listed_year_pending].map(v=>v.make.toLowerCase()+'|'+v.model.toLowerCase()));
 const ids=new Set();
 for(const v of data.vehicles){
  assert.ok(!prior.has(v.make.toLowerCase()+'|'+v.model.toLowerCase()));
  assert.ok(!ids.has(v.id));ids.add(v.id);
 }
});
test('MG existing regional manual URLs are reused without claiming Egypt fitment',()=>{
 const oldUrls=new Set(old.sources.map(x=>x.url));
 for(const v of data.vehicles.filter(x=>x.make==='MG')){
  assert.ok(oldUrls.has(v.official_owner_manual.url));
  assert.equal(v.official_owner_manual.pages_checked,0);
  assert.equal(v.official_owner_manual.status,'official_regional_link_uninspected_fitment_pending');
 }
});
