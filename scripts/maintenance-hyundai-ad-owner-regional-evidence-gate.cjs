'use strict';
// Source-level evidence audit, deliberately never converts owner-manual text into
// MY2025 Egyptian CKD customer maintenance. No network/user data/file writes.
const evidence=require('../data/maintenance-research/egypt-hyundai-elantra-ad-actual-owner-manual-batch32.json');
const roster=require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
const previous=require('../data/maintenance-research/egypt-hyundai-elantra-owner-manual-cbu-ckd-batch31.json');
function auditRegionalOwnerManual(x,cars,prior){
 const errors=[];
 const demand=(v,k)=>{if(!v) errors.push(k)};
 demand(x?.schema==='egypt-hyundai-ad-owner-manual-actual-pdf-audit-batch32/1','schema');
 demand(x?.checked_on==='2026-11-22','research_date');
 const doc=x.source_pdf||{};
 demand(doc.official_url==='https://hyundai-egypt.net/wp-content/uploads/2025/05/Hyundai-Elantra-AD-CBU-owners-manual-1.pdf','official_url');
 demand(doc.bytes===13800889 && doc.pdf_pages===555 && doc.pdf_version==='1.6','pdf_identity');
 demand(doc.pdf_creation_utc==='2019-09-09' && doc.pdf_last_modified_utc==='2025-04-28' &&
    doc.contains_model_year_2025_explicit===false &&
    doc.contains_CBU_or_CKD_identification_in_extracted_text===false &&
    doc.copyrighted_pdf_republished===false,'2019_manual_2025_MY_not_proven');
 demand(doc.status==='FULL_TEXT_EXTRACTED_AND_TARGET_PAGES_REVIEWED','inspection_provenance');
 const c=x.independent_egypt_context||{};
 const model=cars.records.find(r=>r.id==='eg-my-pending-hyundai-elantra-ad');
 demand(model?.make==='Hyundai' && model?.model==='Elantra AD' && model?.model_year===2025 &&
    model?.market==='EG' && model?.owner_manual_url===null &&
    model?.owner_manual_exact_egypt_match===false && model?.maintenance_exact_egypt_match===false &&
    model?.approved_for_reminders===false,'Egypt_MY2025_variant_not_approved');
 demand(c.advertises_Elantra_AD_FL_MY2025===true && c.advertises_locally_assembled===true &&
    c.engine_family==='1.6 MPI' && c.transmission_family==='6SP-AT' &&
    c.exact_engine_code===null && c.exact_transmission_code===null,'Egypt_sales_evidence_not_exact_engine');
 demand(prior?.approval?.approved_service_rules===0 && prior?.approval?.enabled_reminders===0 &&
    prior?.approval?.exact_MY2025_owner_manual_matches===0,'existing_b31_not_approved');
 const region=x.regional_market_proof||{};
 demand(region.page_number_1based===465 && region.middle_east_footnote_includes?.includes('Egypt') &&
    region.model_year_exact_applicability_verified===false &&
    region.owner_manual_not_explicitly_2025_CKD===true,'Egypt_region_does_not_prove_CKD_trim');
 const severe=x.severe_use_conditions_source||{};
 demand(severe.pdf_page_1based===459 && severe.driver_conditions_must_be_evaluated===true &&
    severe.conditions?.includes('heavy_traffic') && severe.conditions?.includes('repeated_short_trips_under_8km') &&
    severe.conditions?.includes('repeated_stop_go'),'severe_conditions');
 const rows=x.source_level_observations||[];
 demand(Array.isArray(rows) && rows.length===9,'row_count');
 const mapped=new Map();
 for (const row of rows){
   demand(!mapped.has(row.id),'duplicate:'+row.id);
   mapped.set(row.id,row);
   demand(Number.isInteger(row.source_pdf_page_1based) &&
      row.source_pdf_page_1based>0 && row.source_pdf_page_1based<=555,'source_page:'+row.id);
   demand(row.manual_region_Egypt_included===true && row.exact_MYEgyptCKD_engine_gearbox_fitment===false &&
      row.approved_for_reminders===false,'premature_approval:'+row.id);
 }
 const rule=(id,item,op,usage,km,months,p)=>{
   const r=mapped.get(id);
   demand(!!r && r.item===item && r.operation===op && r.usage===usage &&
     r.distance_km===km && r.months===months && r.source_pdf_page_1based===p,
      'interval_changed:'+id);
 };
 rule('eg-ad-b32-oil-normal','engine_oil_and_filter','replace','normal',10000,12,465);
 rule('eg-ad-b32-oil-severe','engine_oil_and_filter','replace','severe',5000,6,469);
 rule('eg-ad-b32-atf-normal-inspection','automatic_transmission_fluid','inspect','normal',30000,24,468);
 rule('eg-ad-b32-atf-severe-replacement','automatic_transmission_fluid','replace','severe',100000,null,470);
 rule('eg-ad-b32-coolant-first','engine_coolant','replace','normal',200000,120,467);
 rule('eg-ad-b32-coolant-subsequent','engine_coolant','replace','normal',40000,24,467);
 rule('eg-ad-b32-1.6-mpi-spark-unleaded','spark_plugs','replace','normal',60000,null,466);
 const oil=mapped.get('eg-ad-b32-engine-oil-spec')||{};
 demand(oil.operation==='specification' && oil.usage==='not_an_interval' &&
    oil.source_pdf_page_1based===550 && oil.oil_grade==='SAE 5W-30' &&
    oil.oil_classification==='ACEA A5/B5' && oil.nominal_drain_refill_liters===3.6 &&
    oil.vehicle_specific_quantity_unapproved===true,'oil_spec_generic_not_CKD_MY2025');
 const atf=mapped.get('eg-ad-b32-atf-spec')||{};
 demand(atf.operation==='specification' && atf.source_pdf_page_1based===551 &&
    atf.fluid_specification==='HYUNDAI genuine ATF SP-IV' &&
    atf.nominal_capacity_liters===6.7 && atf.vehicle_specific_quantity_unapproved===true,
    'ATF_spec_generic_not_CKD_MY2025');
 const diff=x.cross_document_review||{};
 demand(diff.dealer_first_oil_visit_km===1000 &&
   diff.dealer_first_visit_is_not_manual_normal_10000km_interval===true &&
   diff.dealer_engine_oil_after_first_km===10000 && diff.dealer_engine_oil_after_first_months===12,
   'dealer_first_service_separate');
 demand(diff.owner_guide_normal_ATF_inspect_km===30000 &&
   diff.owner_guide_normal_ATF_inspect_months===24 &&
   diff.owner_guide_severe_ATF_replace_km===100000 &&
   diff.ATF_inspection_is_not_replacement===true,'ATF_inspection_replacement_not_interchangeable');
 demand(diff.dealer_coolant_heading_says_change_but_text_says_inspect_every_40000km_24months===true &&
   diff.owner_manual_first_coolant_replacement_km===200000 &&
   diff.owner_manual_first_coolant_replacement_months===120 &&
   diff.different_document_editions_require_manufacturer_fitment_confirmation===true &&
   diff.exact_CKD_variant_owner_manual_approval===false,'coolant_conflict_not_resolved');
 const gates=x.blocking_gates||{};
 demand(gates.owner_manual_created_in_2019_despite_upload_and_modification_2025===true &&
   gates.regional_Egypt_coverage_established===true &&
   gates.manual_MYEgypt_2025_CKD_trim_declared===false &&
   gates.engine_code_Egypt_2025_proven===false && gates.gearbox_code_Egypt_2025_proven===false &&
   gates.dealer_schedule_edition_correct_for_MY2025_proven===false &&
   gates.normal_or_severe_usage_for_specific_user_vehicle_assessed===false &&
   gates.coolant_ambiguous_document_instructions_resolved===false &&
   gates.rights_to_redistribute_complete_pdf_established===false,'blocking_gates');
 const outcome=x.outcome||{};
 demand(outcome.regionally_supported_1_6MPI_source_observations===9 &&
   outcome.approved_MY2025_CKD_vehicle_schedule_variants===0 &&
   outcome.approved_customer_reminder_rules===0 &&
   outcome.customer_reminders_enabled===0 &&
   outcome.status==='REGIONAL_OWNER_MANUAL_RULES_VERIFIED__MY2025_CKD_VARIANT_UNAPPROVED',
   'final_approval_state');
 const safety=x.safety||{};
 demand(safety.research_only===true &&
   safety.do_not_use_as_live_app_schedule===true &&
   safety.no_pdf_bytes_or_full_text_copied===true &&
   safety.no_revival_of_road_reports===true &&
   safety.no_main_or_production_IndexedDB_edit===true,'source_safety');
 const all=JSON.stringify(x);
 demand(!all.includes('road-reports/')&&!all.includes('roadReportJournal:'),'retired_road_module');
 return {ok:errors.length===0,errors,verified_source_claims:rows.length,
   approval:'SOURCE_VALIDATED_ONLY__MY2025_CKD_UNAPPROVED'};
}
function auditCurrent(){return auditRegionalOwnerManual(evidence,roster,previous)}
if(require.main===module){let r=auditCurrent();process.stdout.write(JSON.stringify(r,null,2)+'\n');if(!r.ok)process.exitCode=1}
module.exports={auditRegionalOwnerManual,auditCurrent};
