'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const audit=require('../data/maintenance-research/egypt-chery-official-document-linkage-v1.json');
const coverage=require('../data/maintenance-research/egypt-market-maintenance-coverage-v1.json');
test('Chery official document linkage remains source-grounded and unapproved',()=>{
 assert.equal(audit.models.length,9);
 assert.equal(audit.summary.official_egypt_schedule_pdf_links,9);
 assert.equal(audit.summary.official_egypt_owner_manual_pdf_links,5);
 assert.equal(audit.summary.both_links,5);
 assert.equal(audit.summary.approved_schedules,0);
 for(const doc of audit.models){
  const r=coverage.records.find(x=>x.id===doc.vehicle_record_id);
  assert.ok(r);
  assert.equal(r.make,'Chery');
  assert.equal(r.model_year,null);
  assert.equal(r.maintenance_schedule_url,doc.official_Egypt_schedule_pdf);
  assert.match(r.maintenance_schedule_url,/^https:\/\/www\.chery-eg\.com\/media\/maintenance_schedules\/.+\.pdf$/);
  assert.equal(r.owner_manual_url,doc.official_Egypt_owner_manual_pdf);
  if(r.owner_manual_url)assert.match(r.owner_manual_url,/^https:\/\/www\.chery-eg\.com\/media\/manuals\/.+\.pdf$/);
  assert.equal(r.owner_manual_exact_egypt_match,false);
  assert.equal(r.maintenance_exact_egypt_match,false);
  assert.equal(r.approved_for_reminders,false);
 }
});
test('Consolidated coverage did not inflate marketed years',()=>{
 assert.equal(coverage.records.length,68);
 assert.equal(coverage.summary.official_Egypt_MY2026_names,10);
 assert.equal(coverage.summary.year_not_confirmed_names,57);
 assert.equal(coverage.summary.exact_vehicle_manual_and_Egypt_schedule_matched,0);
 assert.equal(coverage.summary.approved_for_reminders,0);
 assert.equal(coverage.summary.official_Egypt_schedule_model_name_links_only,10);
 assert.equal(coverage.summary.official_Egypt_owner_manual_model_name_links_only,5);
 assert.equal(coverage.summary.owner_manual_links_count,25);
});
