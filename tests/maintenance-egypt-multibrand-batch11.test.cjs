'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const batch=require('../data/maintenance-research/egypt-multibrand-models-MY2025-2026-batch11.json');
const market=require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
const gates=require('../data/maintenance-research/egypt-eligible-approval-gates-v1.json');
test('33 additional nonduplicate Egyptian names and safe year partition',()=>{
 assert.equal(batch.confirmed_models.length,8);assert.equal(batch.pending_models.length,25);
 assert.deepEqual(batch.duplicated_existing_models,['suzuki|swift']);
 assert.equal(market.records.length,market.summary.market_names_recorded);
 assert.equal(market.summary.year_verified_2025,market.records.filter(x=>x.model_year===2025).length);assert.equal(market.summary.year_verified_2026,market.records.filter(x=>x.model_year===2026).length);
 assert.equal(market.summary.year_still_pending,market.records.filter(x=>x.model_year===null).length);assert.equal(gates.rows.length,market.records.filter(x=>[2025,2026].includes(x.model_year)).length);
 const names=new Set(market.records.map(r=>r.make+'|'+r.model));assert.equal(names.size,market.records.length);
 for(const r of [...batch.confirmed_models,...batch.pending_models]){
 const now=market.records.find(x=>x.id===r.id);
 assert.ok(now);assert.equal(now.model_year,r.model_year);
 assert.equal(now.approved_for_reminders,false);
 assert.equal(now.owner_manual_url,null);assert.equal(now.maintenance_schedule_url,null);
 }
});
test('Mitsubishi and CUPRA model years are evidenced, not auto-scheduled',()=>{
 const m=market.records.filter(r=>r.make==='Mitsubishi'),c=market.records.filter(r=>r.make==='CUPRA');
 assert.equal(m.length,6);assert.equal(c.length,3);
 assert.equal(m.filter(x=>x.model_year===2026).length,3);assert.equal(m.filter(x=>x.model_year===2025).length,2);
 assert.ok(c.every(x=>x.model_year===2026&&x.approved_for_reminders===false));
 assert.equal(m.find(x=>x.model==='Xpander').conflicting_current_selling_year.model_year,2027);
 assert.deepEqual(m.find(x=>x.model==='Eclipse Cross').confirmed_model_years,[2026,2025]);
 assert.equal(c.find(x=>x.model==='Leon').powertrain_egypt_engine_research.transmission,'8-speed automatic');
 assert.equal(c.find(x=>x.model==='Terramar').powertrain_egypt_engine_research.transmission,'7-speed DSG WET');
});
test('Duster MY26 1.3 turbo must never use old 1.6 source',()=>{
 const d=market.records.find(x=>x.id==='eg-2026-renault-duster');
 assert.equal(d.egypt_2026_generation_guard.new_2026_engine,'1.3L turbo 150hp 250Nm');
 assert.equal(d.egypt_2026_generation_guard.older_engine,'1.6L 4x2');
 assert.equal(d.egypt_2026_generation_guard.same_exact_Egypt_powertrain_manual_fitment_verified,false);
 assert.equal(d.approved_for_reminders,false);
});
