'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readCurrent,produceReviewCatalog,attachHyundaiManualCandidateWarning} =
 require('../scripts/maintenance-research-review-export.cjs');
const source=require('../data/maintenance-research/egypt-hyundai-elantra-owner-manual-cbu-ckd-batch31.json');
const roster=require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
const score=require('../data/maintenance-research/egypt-market-coverage-scorecard-v1.json');
const index=require('../data/maintenance-research/egypt-maintenance-rule-index-v1.json');
const prior=require('../data/maintenance-research/egypt-hyundai-ad-fl-2025-powertrain-evidence-batch27.json');
const historical=require('../data/maintenance-research/egypt-hyundai-elantra-ad-fl-2025-evidence.json');

test('CI review artifact records newly discovered Hyundai Egypt manual candidate with explicit CBU/CKD warning',()=>{
 const pack=readCurrent();
 const x=pack.owner_manual_candidate_qualification_review;
 assert.equal(pack.release_status,'RESEARCH_ONLY_NOT_FOR_CONSUMER_APP');
 assert.equal(x.record_id,'eg-my-pending-hyundai-elantra-ad');
 assert.equal(x.make,'Hyundai');
 assert.equal(x.model_year,2025);
 assert.ok(x.discovered_manufacturer_hosted_owner_manual_url.endsWith('Hyundai-Elantra-AD-CBU-owners-manual-1.pdf'));
 assert.equal(x.manufacturer_pdf_content_inspected,true);
 assert.equal(x.historical_batch31_pdf_was_not_yet_inspected,true);
 assert.equal(x.source_page_count_verified,555);
 assert.equal(x.manufacturer_pdf_candidate_filename_contains_CBU,true);
 assert.equal(x.egypt_product_page_local_assembly_claim,true);
 assert.equal(x.exact_egypt_CKD_MY2025_engine_transmission_match_proven,false);
 assert.equal(x.owner_manual_content_matches_specific_variant,false);
 assert.equal(x.schedule_document_revision_MY2025_fitment_proven,false);
 assert.equal(x.usage_normal_severe_intervals_reconciled,false);
 assert.equal(x.approved_for_reminders,false);
 assert.equal(x.safe_research_only,true);
 assert.equal(pack.summary.automatic_reminders_enabled,0);
 assert.equal(pack.policy.import_into_live_app_allowed,false);
 assert.equal(pack.policy.has_manufacturer_replacement_intervals,false);
 assert.equal(JSON.stringify(pack).includes('road-reports/'),false);
 assert.equal(JSON.stringify(pack).includes('roadReportJournal:'),false);
});

test('new manual candidate never silently overwrites historical unverified owner manual slot',()=>{
 const pack=readCurrent();
 const model=pack.models.find(x=>x.id==='eg-my-pending-hyundai-elantra-ad');
 assert.equal(model.observed_model_year,2025);
 assert.equal(model.candidate_links.owner_manual_or_selector,null);
 assert.equal(model.candidate_links.maintenance_schedule,roster.records.find(x=>x.id===model.id).maintenance_schedule_url);
 assert.equal(model.exact_owner_manual_egypt_model_year_powertrain_matched,false);
 assert.equal(model.exact_maintenance_schedule_egypt_model_year_powertrain_matched,false);
 assert.equal(model.approved_for_reminders,false);
});

test('tampering owner source, claiming successful PDF inspection, or asserting fitment blocks review export',()=>{
 const base=()=>produceReviewCatalog(roster,score,index);
 const run=mutation=>{
  const d=structuredClone(source),r=structuredClone(roster),p=structuredClone(prior),h=structuredClone(historical);
  mutation(d,r,p,h);
  return ()=>attachHyundaiManualCandidateWarning(base(),d,r,p,h);
 };
 assert.throws(run(d=>{d.source_evidence[2].manufacturer_pdf_content_inspected=true;}),/hyundai-manual-candidate-rejected/);
 assert.throws(run(d=>{d.source_evidence[2].exact_owner_manual_approved=true;}),/hyundai-manual-candidate-rejected/);
 assert.throws(run((d,r)=>{r.records.find(x=>x.id===d.vehicle.record_id).owner_manual_url='https://hyundai-egypt.net/fake-owner.pdf';}),/hyundai-manual-candidate-rejected/);
 assert.throws(run(d=>{d.risk_gates.owner_manual_normal_and_severe_intervals_verified=true;}),/hyundai-manual-candidate-rejected/);
 assert.throws(run(d=>{d.source_evidence[2].url='https://evil.example.net/fake.pdf';}),/hyundai-manual-candidate-rejected/);
 assert.throws(run((d,r,p,h)=>{h.schedule_rules[0].approved_for_reminders=true;}),/hyundai-manual-candidate-rejected/);
});
