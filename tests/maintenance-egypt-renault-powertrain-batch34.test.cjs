'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const batch=require('../data/maintenance-research/egypt-renault-powertrain-evidence-batch34.json');
const roster=require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
test('five existing MY2026 Renault models match official Egypt technical marketing specs without re-counting',()=>{
 assert.equal(batch.models.length,5);
 assert.equal(batch.summary.official_egypt_powertrain_variant_candidates,6);
 const seen=new Set(),variants=new Set();
 for(const x of batch.models){
  assert.ok(!seen.has(x.id));seen.add(x.id);
  assert.equal(x.MY,2026);
  assert.ok(x.source_url.startsWith('https://'));
  const r=roster.records.find(y=>y.id===x.id);
  assert.ok(r&&r.model_year===2026);
  assert.equal(r.egypt_powertrain_evidence_batch34.source_file,'data/maintenance-research/egypt-renault-powertrain-evidence-batch34.json');
  assert.equal(r.egypt_powertrain_evidence_batch34.approved_for_reminders,false);
  assert.equal(x.exact_egypt_MY2026_engine_code_matched,false);
  assert.equal(x.exact_egypt_MY2026_transmission_code_matched,false);
  assert.equal(x.official_owner_manual_to_Egypt_variant_matched,false);
  assert.equal(x.official_Egypt_periodic_service_schedule_for_variant_matched,false);
  assert.equal(x.approved_for_reminders,false);
  for(const v of x.variants){assert.ok(!variants.has(v.id));variants.add(v.id);assert.equal(v.approved_for_reminders,false);}
 }
 assert.equal(variants.size,6);
 assert.equal(batch.summary.new_model_names,0);
 assert.equal(batch.summary.periodic_service_schedules_approved,0);
});
test('do not conflate Boreal six-speed DCT with Duster seven-speed AT or Kardian CVT',()=>{
 const variant=name=>batch.models.find(x=>x.name===name).variants[0];
 assert.equal(variant('Boreal').transmission_family,'DCT');
 assert.equal(variant('Boreal').transmission,'6-speed automatic dual-clutch');
 assert.equal(variant('Duster').transmission,'7-speed automatic');
 assert.equal(variant('Duster').transmission_family,'automatic_type_unverified_by_HTML');
 assert.equal(variant('Kardian').transmission_family,'CVT');
 assert.equal(variant('Taliant').transmission_family,'CVT');
 const megane=batch.models.find(x=>x.name==='Megane').variants;
 assert.deepEqual(megane.map(v=>v.transmission_family).sort(),['CVT','wet_DCT']);
});
test('Renault Boreal Latam digital guide is not silently adopted as Egypt 2026 owner manual',()=>{
 const g=batch.boreal_owner_guide_review;
 assert.match(g.candidate_label_on_renault_official_site,/Latam/);
 assert.match(g.official_maintenance_interval_instruction,/maintenance document/);
 assert.equal(g.Egyptian_Boreal_same_document_variant_verified,false);
 assert.equal(g.actual_Egypt_MY2026_maintenance_document_found,false);
 assert.equal(g.approved_for_reminders,false);
 const r=roster.records.find(x=>x.id==='eg-2026-renault-boreal');
 assert.equal(r.owner_manual_url,null);
 assert.equal(r.owner_manual_exact_egypt_match,false);
 assert.equal(r.maintenance_schedule_url,null);
});
