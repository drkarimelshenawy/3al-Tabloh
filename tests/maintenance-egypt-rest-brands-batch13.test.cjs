'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const batch=require('../data/maintenance-research/egypt-rest-brands-batch13.json');
const master=require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
const gates=require('../data/maintenance-research/egypt-eligible-approval-gates-v1.json');
test('batch13 sources and 32 new Egyptian names preserve verified-year eligibility',()=>{
 assert.equal(batch.summary.new_egypt_brands,8);
 assert.equal(batch.summary.new_model_names,32);
 assert.equal(batch.summary.pending_year,29);
 assert.equal(batch.summary.verified_specific_2025_model_trims,2);
 assert.equal(batch.summary.verified_specific_2026_model_trims,1);
 assert.ok(master.records.length>=288);
 assert.ok(new Set(master.records.map(x=>x.make)).size>=53);
 assert.equal(new Set(master.records.map(x=>x.id)).size,master.records.length);
 assert.equal(new Set(master.records.map(x=>x.make+'|'+x.model)).size,master.records.length);
 assert.equal(gates.rows.length,master.records.filter(x=>[2025,2026].includes(x.model_year)).length);
 for(const r of batch.new_rows){
  const v=master.records.find(x=>x.id===r.record_id);
  assert.ok(v,r.record_id);
  assert.equal(v.model_year,r.model_year);
  assert.equal(v.approved_for_reminders,false);
  assert.equal(v.owner_manual_exact_egypt_match,false);
  assert.equal(v.maintenance_exact_egypt_match,false);
  assert.equal(v.owner_manual_url,null);
  assert.equal(v.maintenance_schedule_url,null);
 }
});
test('Porsche MY25 911 proof belongs only to GT3 RS, not entire 911 range',()=>{
 const row=model=>master.records.find(x=>x.make==='Porsche'&&x.model===model);
 assert.equal(row('718').model_year,2025);
 assert.equal(row('911').model_year,2025);
 assert.equal(row('Macan').model_year,2026);
 assert.match(row('911').exact_trim_year_evidence_note,/GT3 RS/);
 assert.match(row('Macan').exact_trim_year_evidence_note,/2027/);
 assert.ok(batch.explicit_exclusions.some(x=>x.model==='Macan Electric'&&x.MY===2027));
 assert.ok(batch.explicit_exclusions.some(x=>x.make==='DFSK'&&x.model==='E5 Plus'&&x.MY===2027));
 assert.ok(!master.records.some(x=>x.make==='DFSK'&&x.model==='E5 Plus'));
 assert.equal(batch.summary.exact_owner_manual_service_schedule_matches,0);
 assert.equal(batch.summary.activated_maintenance_reminders,0);
});
test('research gate never activates reminders from linked manufacturer sales sources',()=>{
 assert.ok(gates.rows.every(x=>x.production_reminder_enabled===false));
 assert.ok(master.records.every(x=>x.approved_for_reminders===false));
 assert.equal(master.summary.official_2025_2026_exact_vehicle_schedules_approved,0);
});
