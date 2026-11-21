'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const data=require('../data/maintenance-research/egypt-hyundai-elantra-ad-actual-owner-manual-batch32.json');
const roster=require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
const previous=require('../data/maintenance-research/egypt-hyundai-elantra-owner-manual-cbu-ckd-batch31.json');
const {auditRegionalOwnerManual,auditCurrent}=require('../scripts/maintenance-hyundai-ad-owner-regional-evidence-gate.cjs');
const byId=id=>data.source_level_observations.find(r=>r.id===id);
const mutate=cb=>{const a=[structuredClone(data),structuredClone(roster),structuredClone(previous)];cb(...a);return auditRegionalOwnerManual(...a)};
function fails(cb,prefix){const r=mutate(cb);assert.equal(r.ok,false,JSON.stringify(r));assert.ok(r.errors.some(x=>x.startsWith(prefix)),JSON.stringify(r.errors));}
test('real official 555-page owner manual PDF is inspected, but original 2019 content is not exact MY2025 CKD proof',()=>{
 const result=auditCurrent();
 assert.equal(result.ok,true,JSON.stringify(result.errors));
 assert.equal(result.verified_source_claims,9);
 assert.equal(result.approval,'SOURCE_VALIDATED_ONLY__MY2025_CKD_UNAPPROVED');
 assert.equal(data.source_pdf.bytes,13800889);
 assert.equal(data.source_pdf.pdf_pages,555);
 assert.equal(data.source_pdf.pdf_creation_utc,'2019-09-09');
 assert.equal(data.source_pdf.pdf_last_modified_utc,'2025-04-28');
 assert.equal(data.source_pdf.contains_model_year_2025_explicit,false);
 assert.equal(data.regional_market_proof.middle_east_footnote_includes.includes('Egypt'),true);
 assert.equal(data.regional_market_proof.page_number_1based,465);
 assert.equal(data.regional_market_proof.model_year_exact_applicability_verified,false);
});
test('verified Egypt-region normal vs severe 1.6 MPI oil interval and driving-use classification stay separate',()=>{
 const n=byId('eg-ad-b32-oil-normal'),s=byId('eg-ad-b32-oil-severe');
 assert.equal(n.distance_km,10000);assert.equal(n.months,12);
 assert.equal(s.distance_km,5000);assert.equal(s.months,6);
 assert.equal(n.source_pdf_page_1based,465);
 assert.equal(s.source_pdf_page_1based,469);
 assert.equal(data.severe_use_conditions_source.pdf_page_1based,459);
 assert.equal(data.severe_use_conditions_source.driver_conditions_must_be_evaluated,true);
 assert.equal(n.approved_for_reminders,false);assert.equal(s.approved_for_reminders,false);
 fails(x=>{x.source_level_observations.find(r=>r.id===s.id).distance_km=10000;},'interval_changed:'+s.id);
 fails(x=>{x.severe_use_conditions_source.driver_conditions_must_be_evaluated=false;},'severe_conditions');
});
test('normal ATF inspection is not severe ATF replacement and has no automatic notification',()=>{
 const i=byId('eg-ad-b32-atf-normal-inspection'),r=byId('eg-ad-b32-atf-severe-replacement');
 assert.equal(i.operation,'inspect');assert.equal(i.distance_km,30000);assert.equal(i.months,24);
 assert.equal(r.operation,'replace');assert.equal(r.distance_km,100000);assert.equal(r.months,null);
 assert.equal(data.cross_document_review.ATF_inspection_is_not_replacement,true);
 fails(x=>{x.source_level_observations.find(r=>r.id===i.id).operation='replace';},'interval_changed:'+i.id);
 fails(x=>{x.cross_document_review.ATF_inspection_is_not_replacement=false;},'ATF_inspection_replacement_not_interchangeable');
});
test('coolant source and dealer document interpretation must be reconciled rather than silently approving change',()=>{
 assert.equal(byId('eg-ad-b32-coolant-first').distance_km,200000);
 assert.equal(byId('eg-ad-b32-coolant-first').months,120);
 assert.equal(byId('eg-ad-b32-coolant-subsequent').distance_km,40000);
 assert.equal(byId('eg-ad-b32-coolant-subsequent').months,24);
 assert.equal(data.cross_document_review.dealer_coolant_heading_says_change_but_text_says_inspect_every_40000km_24months,true);
 assert.equal(data.blocking_gates.coolant_ambiguous_document_instructions_resolved,false);
 fails(x=>{x.cross_document_review.exact_CKD_variant_owner_manual_approval=true;},'coolant_conflict_not_resolved');
});
test('manufacturer source oil and ATF specs are research facts, not guaranteed MY2025 vehicle fill instructions',()=>{
 const oil=byId('eg-ad-b32-engine-oil-spec'),atf=byId('eg-ad-b32-atf-spec');
 assert.equal(oil.oil_grade,'SAE 5W-30');
 assert.equal(oil.oil_classification,'ACEA A5/B5');
 assert.equal(oil.nominal_drain_refill_liters,3.6);
 assert.equal(atf.fluid_specification,'HYUNDAI genuine ATF SP-IV');
 assert.equal(atf.nominal_capacity_liters,6.7);
 assert.equal(oil.vehicle_specific_quantity_unapproved,true);
 assert.equal(atf.vehicle_specific_quantity_unapproved,true);
 assert.equal(data.independent_egypt_context.exact_engine_code,null);
 assert.equal(data.independent_egypt_context.exact_transmission_code,null);
 fails(x=>{x.source_level_observations.find(r=>r.id===oil.id).vehicle_specific_quantity_unapproved=false;},'oil_spec_generic_not_CKD_MY2025');
 fails(x=>{x.source_level_observations.find(r=>r.id===atf.id).fluid_specification='ATF III';},'ATF_spec_generic_not_CKD_MY2025');
});
test('dataset cannot be published or auto-imported into live customer maintenance',()=>{
 assert.equal(data.outcome.approved_MY2025_CKD_vehicle_schedule_variants,0);
 assert.equal(data.outcome.approved_customer_reminder_rules,0);
 assert.equal(data.outcome.customer_reminders_enabled,0);
 assert.equal(data.safety.no_pdf_bytes_or_full_text_copied,true);
 assert.equal(data.safety.no_revival_of_road_reports,true);
 assert.equal(data.safety.no_main_or_production_IndexedDB_edit,true);
 assert.equal(JSON.stringify(data).includes('road-reports/'),false);
 assert.equal(JSON.stringify(data).includes('roadReportJournal:'),false);
 fails(x=>{x.outcome.approved_customer_reminder_rules=1;},'final_approval_state');
 fails(x=>{x.blocking_gates.engine_code_Egypt_2025_proven=true;},'blocking_gates');
 fails((x,c)=>{c.records.find(r=>r.id==='eg-my-pending-hyundai-elantra-ad').approved_for_reminders=true;},'Egypt_MY2025_variant_not_approved');
});
test('source identity, output totals and page provenance cannot be silently forged',()=>{
 fails(x=>{x.source_pdf.pdf_pages=450;},'pdf_identity');
 fails(x=>{x.source_pdf.pdf_creation_utc='2025-05-01';},'2019_manual_2025_MY_not_proven');
 fails(x=>{x.regional_market_proof.middle_east_footnote_includes=[];},'Egypt_region_does_not_prove_CKD_trim');
 fails(x=>{x.source_level_observations[0].source_pdf_page_1based=0;},'source_page:');
 fails(x=>{x.source_level_observations.push(structuredClone(x.source_level_observations[0]));},'row_count');
});
