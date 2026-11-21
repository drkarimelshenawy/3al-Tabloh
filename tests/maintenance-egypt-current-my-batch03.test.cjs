'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const batch=require('../data/maintenance-research/egypt-official-current-my-batch03.json');
const previous=require('../data/maintenance-research/egypt-official-current-my-batch02.json');
const first=require('../data/maintenance-research/egypt-market-model-roster-2025-2026-batch01.json');

test('batch03 counts and no duplicate vehicles across all current-year market batches',()=>{
 const ids=new Set([...first.confirmed_model_year_records,...first.market_listed_year_pending,...previous.vehicles].map(x=>x.id));
 const previousPairs=new Set([...first.confirmed_model_year_records,...first.market_listed_year_pending,...previous.vehicles].map(x=>(x.make+'|'+x.model).toLowerCase()));
 assert.equal(batch.vehicles.length,8);
 assert.equal(batch.candidate_maintenance_rules.length,6);
 assert.equal(batch.counts.new_egypt_showroom_model_names,8);
 assert.equal(batch.counts.new_research_only_candidate_rules,6);
 assert.equal(batch.counts.new_approved_rules,0);
 for(const v of batch.vehicles){
   assert.ok(!ids.has(v.id),'duplicate ID '+v.id);
   assert.ok(!previousPairs.has((v.make+'|'+v.model).toLowerCase()),'duplicate make/model '+v.model);
   ids.add(v.id);
   previousPairs.add((v.make+'|'+v.model).toLowerCase());
 }
});
test('Egypt market/year and fitment gates fail closed',()=>{
 assert.deepEqual(batch.vehicles.map(v=>v.model_year),Array(8).fill(null));
 assert.equal(batch.counts.new_explicit_2025_2026_egypt_model_years,0);
 assert.equal(batch.policy.research_only,true);
 for(const v of batch.vehicles){
   assert.equal(v.market,'EG');
   assert.deepEqual(v.scope_years,[2025,2026]);
   assert.equal(v.year_proof.model_year,null);
   assert.equal(v.year_proof.status,'pending_official_MY2025_MY2026_confirmation');
   assert.equal(v.market_listing.status,'official_egypt_current_showroom');
   assert.equal(v.approved_for_reminders,false);
   assert.equal(v.official_owner_manual.exact_egypt_MY_fitment_confirmed,false);
   assert.equal(v.official_owner_manual.pdf_redistributed,false);
   assert.equal(v.official_maintenance_schedule.exact_variant_matched,false);
   assert.equal(v.official_maintenance_schedule.normal_use_approved,false);
   assert.equal(v.official_maintenance_schedule.severe_use_approved,false);
 }
});
test('owner manuals and commercial brochures are not considered Egypt-approved guides',()=>{
 assert.equal(batch.vehicles.filter(x=>x.official_owner_manual.url).length,7);
 const k4=batch.vehicles.find(v=>v.make==='Kia'&&v.model==='K4');
 const sportage=batch.vehicles.find(v=>v.make==='Kia'&&v.model==='Sportage');
 assert.match(k4.official_owner_manual.url,/CL4\/2026\/en_US/);
 assert.match(k4.official_maintenance_schedule.status,/US_schedule_not_applicable_to_Egypt/);
 assert.match(sportage.official_owner_manual.url,/NQ5\/2026\/en_GB/);
 assert.ok(batch.vehicles.filter(v=>v.make==='Peugeot').every(v=>v.official_owner_manual.status.includes('selector')));
});
test('regional Kia research intervals are explicit, correctly typed and disabled',()=>{
 const ids=new Set();
 const sportage=batch.vehicles.find(v=>v.make==='Kia'&&v.model==='Sportage');
 const ops=new Set();
 for(const r of batch.candidate_maintenance_rules){
  assert.ok(!ids.has(r.id));ids.add(r.id);
  assert.equal(r.vehicle_record_id,sportage.id);
  assert.ok(r.source_url.includes('ownersmanual.kia.com/full_webhelp/NQ5/2026/en_GB/'));
  assert.equal(r.manufacturer_manual_model_code,'NQ5');
  assert.equal(r.exact_egypt_variant_matched,false);
  assert.equal(r.approved_for_reminders,false);
  assert.ok(['normal','severe'].includes(r.usage));
  assert.ok(['inspect','replace','clean'].includes(r.operation));
  ops.add(r.operation);
  for(const [key,val] of Object.entries(r.interval)){
    if(key==='whichever_first'){assert.equal(typeof val,'boolean');continue;}
    assert.ok(val===null||(Number.isSafeInteger(val)&&val>0),key+' '+val);
  }
 }
 assert.ok(ops.has('inspect'));assert.ok(ops.has('replace'));assert.ok(!ops.has('clean'));
 const oils=batch.candidate_maintenance_rules.filter(x=>x.item==='engine_oil_and_filter');
 assert.equal(oils.length,2);
 assert.deepEqual(oils.map(x=>x.usage).sort(),['normal','severe']);
 assert.equal(oils.find(x=>x.usage==='normal').interval.km,10000);
 assert.equal(oils.find(x=>x.usage==='severe').interval.km,5000);
 const coolant=batch.candidate_maintenance_rules.find(x=>x.item==='engine_coolant');
 assert.equal(coolant.interval.first_km,180000);
 assert.equal(coolant.interval.then_every_km,30000);
});
