'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const gate=require('../data/maintenance-research/egypt-eligible-approval-gates-v1.json');
const queue=require('../data/maintenance-research/egypt-maintenance-work-queue-v1.json');
const EVS=['eg-2026-chevrolet-captiva-ev','eg-2026-chevrolet-spark-euv'];
const forbidden=new RegExp('middleeast/ae/|engine[-_ ]?oil|petrol[-_ ]?captiva','i');
test('Egyptian Chevrolet MY2026 EVs cannot inherit UAE petrol Captiva service schedules',()=>{
 for(const id of EVS){
  const g=gate.rows.find(row=>row.record_id===id);
  const q=queue.rows.find(row=>row.id===id);
  assert.ok(g&&q,'missing market record '+id);
  assert.equal(g.MY,2026);
  assert.equal(g.market,'EG');
  assert.equal(q.model_year,2026);
  assert.equal(q.in_2025_2026_proven_scope,true);
  assert.equal(g.service_schedule_reference_url,null);
  assert.equal(q.schedule_link,null);
  assert.equal(g.schedule_exact_egypt_MY_variant_matched,false);
  assert.equal(q.exact_schedule_variant_match,false);
  assert.equal(g.production_reminder_enabled,false);
  assert.equal(q.current_approved_for_reminders,false);
  assert.doesNotMatch(String(g.service_schedule_reference_url||'')+String(q.schedule_link||''),forbidden);
 }
});
test('petrol Captiva and EV Captiva stay separately identifiable in source research',()=>{
 const petrol=gate.rows.find(x=>x.record_id==='eg-2026-chevrolet-captiva');
 const electric=gate.rows.find(x=>x.record_id==='eg-2026-chevrolet-captiva-ev');
 assert.ok(petrol&&electric);
 assert.notEqual(petrol.record_id,electric.record_id);
 assert.notEqual(petrol.model,electric.model);
 assert.equal(petrol.production_reminder_enabled,false);
 assert.equal(electric.production_reminder_enabled,false);
});
