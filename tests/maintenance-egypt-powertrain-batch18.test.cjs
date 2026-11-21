'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const b=require('../data/maintenance-research/egypt-powertrain-differences-batch18.json');
const roster=require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
test('13 official Egypt drivetrain variants reference exactly existing year-unverified models',()=>{
 assert.equal(b.variants.length,13);
 assert.equal(b.summary.source_based_variants,13);
 assert.equal(b.summary.different_model_names,11);
 assert.equal(b.summary.MY2025_2026_newly_verified,0);
 assert.ok(roster.records.length>=296,'later batches may append models, not delete the original survey');
 assert.equal(roster.summary.year_verified_2025,roster.records.filter(x=>x.model_year===2025).length);
 assert.equal(roster.summary.year_verified_2026,roster.records.filter(x=>x.model_year===2026).length);
 assert.equal(roster.summary.year_still_pending,roster.records.filter(x=>x.model_year===null).length);
 const seen=new Set();
 for(const v of b.variants){
  assert.ok(!seen.has(v.id));seen.add(v.id);
  assert.equal(v.model_year,null);
  assert.equal(v.exact_Egypt_My_2025_2026_documented,false);
  assert.equal(v.owner_manual_Egypt_MY_trim_matched,false);
  assert.equal(v.periodic_service_schedule_matched,false);
  assert.equal(v.approved_for_reminders,false);
  assert.match(v.official_Egypt_product_url,/^https:\/\//);
  const r=roster.records.find(x=>x.make===v.make&&x.model===v.model);
  assert.ok(r);
  assert.equal(r.model_year,null);
  assert.equal(r.maintenance_exact_egypt_match,false);
  assert.ok(r.powertrain_variant_research.some(x=>x.evidence_id===v.id&&x.exact_schedule_fitment_verified===false));
 }
});
test('e-POWER petrol generator, BEV and PHEV distinguished by safety gate',()=>{
 const n=b.variants.filter(v=>v.make==='Nissan'&&v.fuel_and_propulsion==='series_hybrid_e-POWER');
 assert.equal(n.length,3);
 assert.ok(n.every(x=>x.motor_or_combustion_drive==='electric_motors_driving_wheels_with_gasoline_generator'));
 const x=b.variants.filter(v=>v.model==='X-Trail e-POWER');
 assert.deepEqual(x.map(v=>v.drive_configuration).sort(),['AWD','FWD']);
 assert.deepEqual(x.map(v=>v.marketing_power_hp_or_PS).sort((a,b)=>a-b),[204,213]);
 const rx=b.variants.find(v=>v.make==='MG'&&v.model==='MG RX9');
 assert.equal(rx.fuel_and_propulsion,'plug_in_hybrid_PHEV');
 assert.equal(rx.transmission_verified_description,'DHT');
 const ev=b.variants.find(v=>v.make==='MG'&&v.model==='Cyberster');
 assert.equal(ev.motor_or_combustion_drive,'battery_only');
 assert.equal(ev.marketing_power_hp_or_PS,340);
 assert.equal(b.summary.approved_service_schedules,0);
 assert.equal(b.summary.enabled_reminders,0);
});
test('manufacturer trim distinction and CSV count valid',()=>{
 const c=b.variants.find(v=>v.make==='Citroen'&&v.model==='C4');
 assert.equal(c.transmission_verified_description,'8-speed automatic');
 assert.equal(c.marketing_power_hp_or_PS,130);
 const p=path.join(__dirname,'../data/maintenance-research/egypt-powertrain-differences-batch18.csv');
 assert.equal(fs.readFileSync(p,'utf8').trim().split(/\r?\n/).length,14);
});
