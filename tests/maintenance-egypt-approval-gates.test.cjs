'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
const gate=require('../data/maintenance-research/egypt-eligible-approval-gates-v1.json');
test('every manufacturer-year verified car has one fail-closed eligibility row',()=>{
 const eligible=source.records.filter(x=>[2025,2026].includes(x.model_year));
 assert.equal(eligible.length,gate.rows.length);
 assert.equal(gate.rows.length,eligible.length);
 assert.equal(gate.summary.confirmed_MY_names,gate.rows.length);
 assert.equal(gate.summary.verified_MY2025,source.records.filter(x=>x.model_year===2025).length);
 assert.equal(gate.summary.verified_MY2026,source.records.filter(x=>x.model_year===2026).length);
 const seen=new Set();
 for(const x of gate.rows){
  assert.equal(seen.has(x.record_id),false);seen.add(x.record_id);
  const r=eligible.find(y=>y.id===x.record_id);
  assert.ok(r);
  assert.equal(r.model_year,x.MY);
  assert.equal(x.manual_exact_egypt_MY_variant_matched,false);
  assert.equal(x.schedule_exact_egypt_MY_variant_matched,false);
  assert.equal(x.production_reminder_enabled,false);
  assert.ok(x.blockers.length>=2);
 }
 assert.equal(gate.summary.exact_approved_service_schedules,0);
 assert.equal(gate.summary.reminders_enabled,0);
});
test('manufacturer guide and selector and schedule are classified separately',()=>{
 const g=gate.rows;
 assert.equal(gate.summary.with_manufacturer_digital_owner_guide_unmatched,5);
 assert.equal(gate.summary.with_only_owner_manual_selector,gate.rows.filter(x=>x.owner_manual_reference_status==='manufacturer_selection_portal_only').length);
 assert.equal(gate.summary.with_Egypt_generation_schedule_link_unapproved,1);
 assert.equal(gate.summary.with_Egypt_shared_model_schedule_link_unapproved,gate.rows.filter(r=>r.service_schedule_reference_status==='official_Egypt_F3_L3_shared_HTML_schedule_transmission_MY2025_fitment_unverified').length);
 assert.equal(gate.summary.without_any_owner_manual_reference,gate.rows.filter(x=>x.owner_manual_reference_status==='missing').length);
 assert.ok(g.find(x=>x.model==='Elantra AD').service_schedule_reference_url.includes('Elantra-AD-FL'));
 const existingRenault=['Austral','Duster','Kardian','Megane','Taliant'];
 assert.ok(g.filter(x=>x.make==='Renault'&&existingRenault.includes(x.model)).every(x=>x.owner_manual_reference_status==='manufacturer_digital_guide_Egypt_variant_unmatched'));
 const boreal=g.find(x=>x.make==='Renault'&&x.model==='Boreal');
 assert.ok(boreal&&boreal.owner_manual_reference_status==='missing'&&boreal.owner_manual_reference_url===null);
 assert.equal(g.filter(x=>x.make==='Renault').length,existingRenault.length+1);
 assert.ok(g.filter(x=>x.make==='Mercedes-Benz').every(x=>x.owner_manual_reference_status==='missing'));
});
test('CSV covers each MY-eligible model once',()=>{
 const p=path.join(__dirname,'../data/maintenance-research/egypt-eligible-approval-gates-v1.csv');
 assert.equal(fs.readFileSync(p,'utf8').trim().split(/\r?\n/).length,gate.rows.length+1);
});
