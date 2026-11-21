'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const roster=require('../data/maintenance-research/egypt-market-maintenance-coverage-v1.json');
const doc=require('../data/maintenance-research/egypt-hyundai-elantra-ad-fl-2025-evidence.json');
test('Egypt dealer 2025 claim promotes existing Elantra AD without a duplicate name',()=>{
 assert.equal(roster.records.length,68);
 assert.equal(roster.summary.official_Egypt_MY2026_names,10);
 assert.equal(roster.summary.official_Egypt_MY2025_names,1);
 assert.equal(roster.summary.year_not_confirmed_names,57);
 const row=roster.records.find(x=>x.id==='eg-my-pending-hyundai-elantra-ad');
 assert.ok(row);assert.equal(row.model_year,2025);
 assert.equal(row.model_year_status,'official_Egypt_MY2025_explicit_on_active_model_page');
 assert.equal(row.year_evidence_url,'https://hyundai-egypt.net/models/elantra-ad/');
 assert.equal(row.owner_manual_exact_egypt_match,false);
 assert.equal(row.maintenance_exact_egypt_match,false);
 assert.equal(row.approved_for_reminders,false);
 assert.equal(row.maintenance_schedule_url,doc.official_egypt_schedule.url);
 assert.equal(doc.official_egypt_schedule.generation_name_match,true);
 assert.equal(doc.official_egypt_schedule.model_year_2025_revision_proven,false);
 assert.equal(doc.owner_manual.url,null);
 assert.equal(roster.records.filter(x=>x.make==='Hyundai'&&x.model==='Elantra AD').length,1);
 assert.equal(roster.summary.approved_for_reminders,0);
});
test('All visually extracted AD FL rules source page and no invented severe schedule',()=>{
 const rows=doc.schedule_rules;
 assert.equal(rows.length,9);assert.equal(doc.counts.candidate_rules,9);
 const ids=new Set();
 for(const r of rows){
  assert.ok(!ids.has(r.id),'duplicate rule '+r.id);ids.add(r.id);
  assert.equal(r.vehicle_record_id,doc.vehicle.record_id);
  assert.ok([1,2].includes(r.source.visual_page));
  assert.equal(r.usage_conditions,'not_specified_in_dealer_pdf');
  assert.equal(r.approved_for_reminders,false);
  assert.equal(r.applicability_status,'generation_matched_but_MY2025_engine_and_document_revision_pending');
  assert.equal(r.source.url,doc.official_egypt_schedule.url);
  for(const k of ['km','months']) assert.ok(r.schedule[k]===null || (Number.isSafeInteger(r.schedule[k]) && r.schedule[k]>0));
 }
 assert.equal(rows.filter(x=>x.operation==='replace').length,8);
 assert.equal(rows.filter(x=>x.operation==='inspect').length,1);
});
test('first oil event, gear oil no fabricated month, coolant conflict fail closed',()=>{
 const get=(suffix)=>doc.schedule_rules.find(x=>x.id.endsWith(suffix));
 assert.equal(get('oil-first').schedule.mode,'first_service');
 assert.equal(get('oil-first').schedule.km,1000);
 assert.equal(get('oil-recurring').schedule.km,10000);
 assert.equal(get('oil-recurring').schedule.months,12);
 assert.equal(get('automatic-transmission-fluid').schedule.km,100000);
 assert.equal(get('automatic-transmission-fluid').schedule.months,null);
 const cool=get('coolant-inspection');
 assert.equal(cool.operation,'inspect');
 assert.equal(cool.requires_human_source_clarification,true);
 assert.match(cool.conflict,/heading_says_change/);
 assert.equal(doc.official_egypt_schedule.engine_and_transmission_fitment_proven,false);
});
test('coverage CSV and rules CSV match JSON rows',()=>{
 const a=fs.readFileSync(require('node:path').join(__dirname,'../data/maintenance-research/egypt-market-maintenance-coverage-v1.csv'),'utf8');
 const b=fs.readFileSync(require('node:path').join(__dirname,'../data/maintenance-research/egypt-hyundai-elantra-ad-fl-2025-rules.csv'),'utf8');
 assert.equal(a.trim().split(/\r?\n/).length,69);
 assert.equal(b.trim().split(/\r?\n/).length,10);
});
