'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readCurrent,produceReviewCatalog,attachCheryDocumentConflictWarnings} =
 require('../scripts/maintenance-research-review-export.cjs');
const evidence=require('../data/maintenance-research/egypt-chery-arrizo6gt-document-conflict-batch30.json');
const roster=require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
const scorecard=require('../data/maintenance-research/egypt-market-coverage-scorecard-v1.json');
const index=require('../data/maintenance-research/egypt-maintenance-rule-index-v1.json');

const baseline=()=>produceReviewCatalog(roster,scorecard,index);
test('research-only GitHub archive visibly flags both official Chery Arrizo month grids',()=>{
 const pack=readCurrent(),v=pack.manufacturer_timetable_conflict_review;
 assert.equal(pack.release_status,'RESEARCH_ONLY_NOT_FOR_CONSUMER_APP');
 assert.equal(v.model_record_id,'eg-my-pending-chery-arrizo-6-gt');
 assert.equal(v.review_only,true);
 assert.equal(v.shared_odometer_visit_mismatches,9);
 assert.equal(v.first_mismatch_at_km,20000);
 assert.equal(v.first_mismatch_booklet_month,18);
 assert.equal(v.first_mismatch_standalone_month,24);
 assert.equal(v.mismatched_visit_months.length,9);
 assert.equal(v.official_source_document_urls.length,2);
 assert.equal(v.actual_egypt_MY2025_or_MY2026_confirmed,false);
 assert.equal(v.exact_owner_handbook_fitment_verified,false);
 assert.equal(v.exact_manufacturer_engine_gearbox_code_fitment_verified,false);
 assert.equal(v.authoritative_schedule_edition_verified,false);
 assert.equal(v.approved_for_reminders,false);
 assert.equal(v.review_status,'BLOCKED_UNTIL_MANUFACTURER_MY_POWERTRAIN_AND_DOCUMENT_PRIORITY_EVIDENCE');
 assert.equal(pack.summary.automatic_reminders_enabled,0);
 assert.equal(pack.policy.import_into_live_app_allowed,false);
 assert.equal(JSON.stringify(pack).includes('roadReportJournal:'),false);
 assert.equal(JSON.stringify(pack).includes('road-reports/'),false);
});
test('review pack preserves year-null and unapproved maintenance candidate in original model entry',()=>{
 const pack=readCurrent();
 const item=pack.models.find(x=>x.id==='eg-my-pending-chery-arrizo-6-gt');
 assert.ok(item);
 assert.equal(item.observed_model_year,null);
 assert.equal(item.exact_maintenance_schedule_egypt_model_year_powertrain_matched,false);
 assert.equal(item.approved_for_reminders,false);
 assert.equal(item.candidate_links.maintenance_schedule,
   'https://www.chery-eg.com/media/maintenance_schedules/PM_Table_Arrizo_GT-2_SB51ijf.pdf');
});
test('modified evidence, source priority or forged approval cannot silently enter archive',()=>{
 const make=fn=>{
   const e=structuredClone(evidence),r=structuredClone(roster),i=structuredClone(index);
   fn(e,r,i);
   return ()=>attachCheryDocumentConflictWarnings(baseline(),e,r,i);
 };
 assert.throws(make(e=>{e.approval.approved_schedule_variants=1;}),/blocked-manufacturer-document-evidence/);
 assert.throws(make(e=>{e.official_documents[1].month_visit_grid[2]=18;}),/blocked-manufacturer-document-evidence/);
 assert.throws(make((e,r)=>{r.records.find(x=>x.id===e.vehicle_record_id).model_year=2026;}),/blocked-manufacturer-document-evidence/);
 assert.throws(make((e,r,i)=>{i.rules.find(x=>x.id==='research-batch01-009').approved_for_reminders=true;}),/blocked-manufacturer-document-evidence/);
 assert.throws(make(e=>{e.official_documents[0].url='http://invalid.example.org/evil';}),/blocked-manufacturer-document-evidence/);
});
