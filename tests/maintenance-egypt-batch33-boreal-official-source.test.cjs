'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const d=require('../data/maintenance-research/egypt-renault-boreal-locale-discrepancy-batch33.json');
const r=require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
const g=require('../data/maintenance-research/egypt-eligible-approval-gates-v1.json');
const s=require('../data/maintenance-research/egypt-market-coverage-scorecard-v1.json');
test('Boreal current official Egypt MY2026 added only once without assumed maintenance',()=>{
 const a=r.records.filter(x=>x.make==='Renault'&&x.model==='Boreal');
 assert.equal(a.length,1);assert.equal(a[0].model_year,2026);
 assert.equal(a[0].year_evidence_url,d.records[0].official_year_source);
 assert.equal(a[0].owner_manual_url,null);
 assert.equal(a[0].maintenance_schedule_url,null);
 assert.equal(a[0].approved_for_reminders,false);
 assert.equal(g.rows.filter(x=>x.record_id===a[0].id).length,1);
 assert.equal(s.egypt_official_sources_survey.model_names,r.records.length);
});
test('2023 legacy Arabic pages do not replace independent 2026 manufacturer year proof',()=>{
 for(const x of d.records.filter(x=>x.older_arabic_listing_MY===2023)){
  assert.equal(x.model_year,2026);
  assert.equal(r.records.find(y=>y.id===x.id).model_year,2026);
  assert.equal(x.approved_for_reminders,false);
 }
});
test('BYD F3 ambiguous 80k manual header is not approved replacement rule',()=>{
 const x=d.records.find(x=>x.make==='BYD');
 assert.equal(x.unresolved_source_heading_at_km,80000);
 assert.equal(x.heading_approved_as_replacement,false);
 assert.equal(x.service_schedule_matched,false);
 assert.equal(x.approved_for_reminders,false);
});
test('source review remains fail closed',()=>{
 assert.equal(d.records.length,4);assert.equal(d.summary.new_model_names,1);
 assert.equal(d.summary.new_approved_schedules,0);
 assert.equal(d.summary.reminders_enabled,0);
 assert.ok(d.records.every(x=>!x.approved_for_reminders));
});
