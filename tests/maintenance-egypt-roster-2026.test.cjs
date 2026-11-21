'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=require('../data/maintenance-research/egypt-market-model-roster-2025-2026-batch01.json');
const previous=require('../data/maintenance-research/egypt-official-batch03.json');
const confirmed=src.confirmed_model_year_records, waiting=src.market_listed_year_pending;
test('Scope and counts are internally consistent',()=>{
 assert.deepEqual(src.model_year_scope,[2025,2026]);
 assert.equal(confirmed.length,8); assert.equal(waiting.length,39);
 assert.equal(src.counts.confirmed_2026_models,confirmed.length);
 assert.equal(src.counts.confirmed_2025_models,0);
 assert.equal(src.counts.year_pending_market_models,waiting.length);
 assert.equal(src.counts.official_generic_manufacturer_manual_found,confirmed.filter(x=>x.manual.url).length);
 assert.equal(src.counts.fully_matched_owner_manual_and_egypt_schedule,0);
 assert.equal(src.counts.approved_for_reminders,0);
});
test('no duplicates or speculative MY on pending listings',()=>{
 const seen=new Set();
 for(const r of [...confirmed,...waiting]){
  assert.ok(!seen.has(r.id),'duplicate '+r.id);seen.add(r.id);
  assert.equal(r.market||'EG','EG');
  assert.equal(r.model_year === null ? r.fitment_approved : r.approved_for_reminders,false);
  assert.ok(r.make&&r.model);
 }
 for(const r of confirmed){
  assert.equal(r.model_year,2026);
  assert.match(r.market_year_evidence,/^https:\/\//);
  assert.equal(r.schedule.periodic_rules_approved,0);
  assert.equal(r.exact_variant_matched,false);
 }
 for(const r of waiting){
  assert.equal(r.model_year,null);
  assert.match(r.year_scope_status,/pending|conflicting/);
  assert.equal(r.fitment_approved,false);
 }
});
test('manual is not confused with commercial brochure or warranty book',()=>{
 for(const x of confirmed){
   assert.ok(x.brochure.role.includes('not_owner_manual'));
   if(x.manual.url)assert.ok(x.manual.url.startsWith('https://www.user-manual.renault.com/'));
   assert.equal(x.schedule.status,'no_egypt_model_year_variant_schedule_verified');
 }
 assert.ok(waiting.filter(x=>x.make==='Nissan').every(x=>x.owner_manual_status==='official_brochures_exist_not_owner_manual'));
 assert.ok(waiting.filter(x=>x.make==='Hyundai').every(x=>x.maintenance_schedule_status.includes('no_my_match')));
});
test('existing Corolla research is referenced rather than duplicated as a new periodic rule',()=>{
 const c=confirmed.find(x=>x.make==='Toyota'&&x.model==='Corolla');
 assert.equal(c.prior_research_id,'eg-toyota-corolla-2026-cvt');
 assert.ok(previous.vehicles.some(x=>x.id===c.prior_research_id));
 assert.ok(confirmed.every(x=>x.schedule.periodic_rules_approved===0));
});
test('CSV exports one header and a row per record',()=>{
 const p=path.join(__dirname,'../data/maintenance-research/egypt-market-model-roster-2025-2026-batch01.csv');
 const lines=fs.readFileSync(p,'utf8').trim().split(/\r?\n/);
 assert.equal(lines.length,1+confirmed.length+waiting.length);
 assert.match(lines[0],/owner_manual_status.*maintenance_schedule_status/);
});
