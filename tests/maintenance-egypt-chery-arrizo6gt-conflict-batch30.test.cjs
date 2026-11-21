'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {auditOfficialDocumentRevisions,auditCurrent}=require('../scripts/maintenance-chery-arrizo6gt-revision-gate.cjs');
const data=require('../data/maintenance-research/egypt-chery-arrizo6gt-document-conflict-batch30.json');
const roster=require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
const index=require('../data/maintenance-research/egypt-maintenance-rule-index-v1.json');

function changed(transform){
  const copies=[structuredClone(data),structuredClone(roster),structuredClone(index)];
  transform(...copies);
  return auditOfficialDocumentRevisions(...copies);
}
function mustFail(transform,error){
  const outcome=changed(transform);
  assert.equal(outcome.ok,false,JSON.stringify(outcome));
  assert.ok(outcome.problems.some(x=>x.startsWith(error)),outcome.problems.join(','));
}
test('real Egyptian Arrizo 6 GT document dates disagree at nine common odometer visit milestones',()=>{
  const outcome=auditCurrent();
  assert.equal(outcome.ok,true,JSON.stringify(outcome.problems));
  assert.equal(outcome.differences.length,9);
  assert.deepEqual(outcome.differences[0],{km:20000,booklet_month:18,standalone_month:24});
  assert.deepEqual(outcome.differences.at(-1),{km:100000,booklet_month:66,standalone_month:120});
  assert.equal(outcome.examined_existing_rules,5);
  assert.equal(outcome.conclusion,'BLOCKED_UNTIL_MANUFACTURER_MY_POWERTRAIN_AND_DOCUMENT_PRIORITY_EVIDENCE');
});
test('launch year cannot be turned into MY2026 or a routine maintenance approval',()=>{
  assert.equal(data.manufacturer_launch_date,'2026-02-05');
  assert.equal(data.manufacturer_launch_year_not_vehicle_MY,true);
  assert.equal(roster.records.find(x=>x.id===data.vehicle_record_id).model_year,null);
  mustFail(d=>{d.manufacturer_launch_year_not_vehicle_MY=false;},'launch-not-model-year');
  mustFail(d=>{d.year_and_manual_gates.exact_model_year=2026;},'unsupported-model-year');
  mustFail((d,c)=>{c.records.find(x=>x.id===d.vehicle_record_id).model_year=2026;},'roster-my-unapproved');
  mustFail(d=>{d.year_and_manual_gates.engine_code_fitment_proven=true;},'missing-manufacturer-block');
  mustFail(d=>{d.year_and_manual_gates.document_revision_authoritative_priority_verified=true;},'missing-manufacturer-block');
});
test('booklet with schedule is not an owner handbook and independent M1DFL3 schedule is separate',()=>{
  const [w,s]=data.official_documents;
  assert.equal(w.kind,'manufacturer_egypt_warranty_booklet_with_maintenance_grid');
  assert.equal(w.includes_owner_warranty,true);
  assert.equal(s.kind,'manufacturer_egypt_independent_periodic_maintenance_pdf');
  assert.equal(s.includes_owner_warranty,false);
  assert.notEqual(w.url,s.url);
  assert.equal(w.owner_handbook_not_same_as_warranty_booklet,true);
  assert.equal(s.owner_handbook_not_same_as_warranty_booklet,true);
  assert.deepEqual(w.visually_checked_pdf_pages_zero_based,[7,8]);
  assert.deepEqual(s.visually_checked_pdf_pages_zero_based,[0]);
  assert.equal(data.year_and_manual_gates.manufacturer_owner_manual_exact_found,false);
  mustFail(d=>{d.official_documents[0].includes_owner_warranty=false;},'warranty-misclassified');
  mustFail(d=>{d.official_documents[1].url=d.official_documents[0].url;},'unexpected-manufacturer-url');
});
test('disappearing a discrepancy or distorting document months fails closed',()=>{
  mustFail(d=>{d.official_documents[1].month_visit_grid[2]=18;},'unexpected-month-grid-variance');
  mustFail(d=>{d.document_grid_comparison.first_mismatch_standalone_month=18;},'conflict-report-out-of-sync');
  mustFail(d=>{d.official_documents[0].month_visit_grid[3]=12;},'non-increasing-milestone');
  mustFail(d=>{d.official_documents[1].km_visit_grid[2]=19000;},'different-odometer-grids');
  mustFail(d=>{d.official_documents[0].url='https://user:pass@www.chery-eg.com/file.pdf';},'unexpected-manufacturer-url');
});
test('existing original Arrizo GT research rules cannot be promoted from candidate to customer reminders',()=>{
  const associated=index.rules.filter(x=>data.existing_research_schedule_rules.includes(x.id));
  assert.equal(associated.length,5);
  assert.ok(associated.every(x=>x.approved_for_reminders===false));
  mustFail((d,c,i)=>{i.rules.find(x=>x.id==='research-batch01-009').approved_for_reminders=true;},'auto-approved-dated-rule');
  mustFail((d,c,i)=>{i.summary.approved_for_reminders=1;},'existing-rule-index-not-research-only');
  mustFail((d,c,i)=>{i.rules.find(x=>x.id==='research-batch01-009').model_year_Egypt_fitment='APPROVED';},'auto-approved-dated-rule');
  mustFail(d=>{d.approval.approved_replacement_rules=1;},'approval-not-blocked');
  mustFail(d=>{d.approval.reminders_enabled=1;},'approval-not-blocked');
});
test('non-production and deleted road-journal safeguards remain in scope',()=>{
  assert.equal(data.safety_policy.research_only,true);
  assert.equal(data.safety_policy.no_pdf_bytes,true);
  assert.equal(data.safety_policy.no_road_reports_revival,true);
  assert.equal(data.safety_policy.no_main_or_IndexedDB_or_PWA_deployment,true);
  assert.ok(!JSON.stringify(data).includes('roadReportJournal:'));
  assert.ok(!JSON.stringify(data).includes('road-reports/'));
  mustFail(d=>{d.year_and_manual_gates.manual=(true); d.notes='road-reports/index.html';},'retired-road-feature-reintroduced');
});
