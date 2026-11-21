'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readCurrent,attachVerifiedRegionalHyundaiManualResearch}=
 require('../scripts/maintenance-research-review-export.cjs');
const source=require('../data/maintenance-research/egypt-hyundai-elantra-ad-actual-owner-manual-batch32.json');
const roster=require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
const previous=require('../data/maintenance-research/egypt-hyundai-elantra-owner-manual-cbu-ckd-batch31.json');

test('published CI research ZIP now says full Hyundai manual reviewed but exact CKD MY2025 still unapproved',()=>{
 const pack=readCurrent(),x=pack.owner_manual_candidate_qualification_review,v=pack.verified_owner_manual_source_level_research;
 assert.equal(x.manufacturer_pdf_content_inspected,true);
 assert.equal(x.historical_batch31_pdf_was_not_yet_inspected,true);
 assert.equal(x.source_page_count_verified,555);
 assert.equal(x.owner_manual_content_matches_specific_variant,false);
 assert.equal(x.exact_egypt_CKD_MY2025_engine_transmission_match_proven,false);
 assert.equal(v.source_text_pages_inspected,555);
 assert.equal(v.source_manual_includes_Egypt_in_Middle_East,true);
 assert.equal(v.owner_manual_1_6_MPI_normal_and_severe_service_sections_verified,true);
 assert.equal(v.normal_and_severe_require_separate_driver_classification,true);
 assert.equal(v.automatic_transmission_inspection_not_the_same_as_replacement,true);
 assert.equal(v.coolant_document_discrepancy_still_unresolved,true);
 assert.equal(v.exact_2025_Egypt_CKD_engine_gearbox_owner_manual_fitment,false);
 assert.equal(v.approved_service_schedule,false);
 assert.equal(v.customer_reminders_enabled,false);
 assert.equal(pack.summary.automatic_reminders_enabled,0);
 assert.equal(pack.policy.has_manufacturer_replacement_intervals,false);
 assert.equal(pack.policy.import_into_live_app_allowed,false);
});
test('whitelist avoids leaking complete owner manual or raw interval rows to consumer research ZIP',()=>{
 const pack=readCurrent(),c=JSON.stringify(pack);
 assert.equal(pack.verified_owner_manual_source_level_research.original_PDF_or_service_interval_table_embedded_in_preview,false);
 assert.equal(c.includes('"source_level_observations"'),false);
 assert.equal(c.includes('"interval":'),false);
 assert.equal(c.includes('road-reports/'),false);
 assert.equal(c.includes('roadReportJournal:'),false);
 assert.equal(c.includes('"vehicleId":'),false);
 assert.equal(pack.models.find(r=>r.id==='eg-my-pending-hyundai-elantra-ad').candidate_links.owner_manual_or_selector,null);
});
test('forged source facts, changed page count or MY2025 approvals block research preview export',()=>{
 const baseline=readCurrent();
 const rerun=mutate=>{
  const p=structuredClone(baseline),e=structuredClone(source),r=structuredClone(roster),prior=structuredClone(previous);
  p.owner_manual_candidate_qualification_review.manufacturer_pdf_content_inspected=false;
  mutate(e,p,r,prior);
  return ()=>attachVerifiedRegionalHyundaiManualResearch(p,e,r,prior);
 };
 assert.throws(rerun(e=>{e.source_pdf.pdf_pages=440;}),/Hyundai regional manual audit invalid/);
 assert.throws(rerun(e=>{e.outcome.approved_customer_reminder_rules=1;}),/Hyundai regional manual audit invalid/);
 assert.throws(rerun((e,p)=>{p.owner_manual_candidate_qualification_review.manufacturer_pdf_content_inspected=true;}),/Legacy manual candidate mismatch/);
 assert.throws(rerun(e=>{e.source_level_observations.find(r=>r.id==='eg-ad-b32-oil-severe').distance_km=10000;}),/Hyundai regional manual audit invalid/);
 assert.throws(rerun((e,p,r)=>{r.records.find(x=>x.id==='eg-my-pending-hyundai-elantra-ad').owner_manual_exact_egypt_match=true;}),/Hyundai regional manual audit invalid/);
});
