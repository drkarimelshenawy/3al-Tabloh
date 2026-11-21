'use strict';
// Fail-closed, research-only attribution gate; NO network, PDF parsing, mutation,
// user data, customer reminders or production imports.
const data=require('../data/maintenance-research/egypt-hyundai-elantra-owner-manual-cbu-ckd-batch31.json');
const roster=require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
const previous=require('../data/maintenance-research/egypt-hyundai-ad-fl-2025-powertrain-evidence-batch27.json');
const legacy=require('../data/maintenance-research/egypt-hyundai-elantra-ad-fl-2025-evidence.json');

function auditHyundaiManualCandidate(x, cars, earlier, historical){
 const issues=[];
 const check=(v,code)=>{if(!v)issues.push(code)};
 check(x?.schema==='egypt-hyundai-elantra-ad-fl-2025-owner-manual-cbu-ckd-review/1','schema');
 check(x?.research_only===true,'research-channel');
 check(x?.vehicle?.record_id==='eg-my-pending-hyundai-elantra-ad' &&
       x?.vehicle?.verified_model_year===2025 && x?.vehicle?.market==='EG','vehicle-identity');
 const vehicle=cars?.records?.find(v=>v.id===x.vehicle?.record_id);
 check(vehicle?.make==='Hyundai'&&vehicle?.model==='Elantra AD'&&
   vehicle?.model_year===2025&&vehicle?.owner_manual_url===null&&
   vehicle?.owner_manual_exact_egypt_match===false&&
   vehicle?.maintenance_exact_egypt_match===false&&
   vehicle?.approved_for_reminders===false,'roster-exact-fitment-unresolved');
 check(x.vehicle.engine_family_from_egypt_brochure==='1.6 MPI'&&
   x.vehicle.transmission_family_from_egypt_brochure==='6SP-AT'&&
   x.vehicle.exact_engine_code===null&&x.vehicle.exact_transmission_code===null,'unverified-exact-codes');
 check(earlier?.summary?.new_approved_schedule_variants===0&&
   earlier?.summary?.new_owner_manual_exact_matches===0&&
   earlier?.approved_for_reminders===false,'earlier-gate');
 check(historical?.counts?.candidate_rules===9&&historical?.counts?.approved_rules===0&&
   historical?.schedule_rules?.every(r=>r.approved_for_reminders===false),'historical-research-unapproved');

 const sources=x.source_evidence;
 check(Array.isArray(sources)&&sources.length===5,'five-official-sources');
 const expected={
   'eg-b31-official-eg-my2025':'https://hyundai-egypt.net/models/elantra-ad/',
   'eg-b31-official-eg-powertrain':'https://hyundai-egypt.net/wp-content/uploads/2024/08/Elantra-AD-Brochure_updated.pdf',
   'eg-b31-official-eg-owner-candidate':'https://hyundai-egypt.net/wp-content/uploads/2025/05/Hyundai-Elantra-AD-CBU-owners-manual-1.pdf',
   'eg-b31-official-eg-adfl-periodic':'https://hyundai-egypt.net/wp-content/uploads/2021/09/Elantra-AD-FL.pdf',
   'eg-b31-official-eg-ad-warranty':'https://hyundai-egypt.net/wp-content/uploads/2021/09/AD-Warranty-Booklet-2024-FINAL-002.pdf'
 };
 const byId=new Map();
 for(const entry of sources||[]){
   check(entry&&typeof entry.id==='string','source-item-id');
   check(!byId.has(entry.id),'duplicate-source-role:'+entry.id);
   byId.set(entry.id,entry);
   check(entry.url===expected[entry.id],'unexpected-source:'+entry.id);
   let parsed;
   try{parsed=new URL(entry.url);}catch{issues.push('invalid-source-url:'+entry.id);}
   if(parsed)check(parsed.protocol==='https:'&&parsed.hostname==='hyundai-egypt.net'&&
     !parsed.username&&!parsed.password&&!parsed.hash,'unsafe-source:'+entry.id);
 }
 check(byId.size===5&&Object.keys(expected).every(k=>byId.has(k)),'all-source-roles');

 const listing=byId.get('eg-b31-official-eg-my2025')||{};
 const brochure=byId.get('eg-b31-official-eg-powertrain')||{};
 const manual=byId.get('eg-b31-official-eg-owner-candidate')||{};
 const schedule=byId.get('eg-b31-official-eg-adfl-periodic')||{};
 const warranty=byId.get('eg-b31-official-eg-ad-warranty')||{};
 check(listing.model_year_explicit===2025&&listing.assembly_egypt_CKD===true,'verified-eg-2025-market');
 check(brochure.pdf_visual_inspection_completed===true&&brochure.pdf_page_number_1based===4&&
   brochure.engine_family==='1.6 MPI'&&brochure.transmission==='6SP-AT'&&brochure.year_MY2025_explicit===false,
   'brochure-edition-not_MY2025');
 check(manual.manufacturer_pdf_content_inspected===false&&manual.filename_contains_CBU===true&&
   manual.market_listing_claims_locally_assembled===true&&manual.document_identity_CKD_MY2025_1_6MPI_6AT_confirmed===false&&
   manual.owner_manual_candidate===true&&manual.exact_owner_manual_approved===false,'manual-cbu-ckd-unresolved');
 check(manual.discovered_in_source_page==='https://auto-drives.com/hyundai-elantra/','owner-link-discovery-provenance');
 check(schedule.pdf_pages_1based_visually_checked?.join(',')==='1,2'&&schedule.parts_schedule===true&&
   schedule.printed_year_MY2025_explicit===false&&schedule.engine_code_printed===false&&
   schedule.gearbox_code_printed===false,'adfl-maintenance-not-exact_MY');
 check(warranty.kind==='manufacturer_egypt_AD_warranty_booklet_pdf'&&
   warranty.filename_2024_not_MYevidence===true&&warranty.owner_manual===false,'warranty-not-owner-manual');
 const claims=x.observed_schedule_claims_not_approved||[];
 check(claims.length===3,'three-provisional-claims-only');
 const ids=new Set(claims.map(c=>c.id));
 check(ids.size===3,'unique-claim-identities');
 const first=claims.find(c=>c.id==='eg-b31-hyundai-first-oil')||{};
 const regular=claims.find(c=>c.id==='eg-b31-hyundai-dealer-oil-grid')||{};
 const atf=claims.find(c=>c.id==='eg-b31-hyundai-atf')||{};
 check(first.event_at_odometer_km===1000&&first.not_a_recurring_1000km_interval===true&&
  first.source_ids?.includes('eg-b31-official-eg-ad-warranty'),'first-service-not-periodic');
 check(regular.nominal_recurring_km===10000&&regular.nominal_recurring_months===12&&
  regular.normal_severe_condition_reconciled===false,'severe-condition-not-reconciled');
 check(atf.observed_replacement_km===100000&&atf.gearbox_exact_code_confirmed===false&&
  atf.calendar_interval_months===null,'gearbox-fluid-exact-code-missing');
 for(const item of claims){
   check(item.approval_status==='SOURCE_CLAIM_ONLY_NOT_MY2025_VARIANT_APPROVED','premature-claim-approval:'+item.id);
   check(item.source_ids?.length>0&&item.source_ids.every(id=>byId.has(id)),'missing-provenance:'+item.id);
 }
 for(const [k,v] of Object.entries(x.risk_gates||{})){
   check(v===(k==='catalog_label_contains_CBU_but_sales_page_says_egypt_assembly'||
    k==='pdf_owner_manual_candidate_needs_actual_page_inspection'),'risk-gate:'+k);
 }
 check(x.approval?.exact_MY2025_owner_manual_matches===0&&
   x.approval?.exact_MY2025_schedule_matches===0&&
   x.approval?.approved_service_rules===0&&x.approval?.enabled_reminders===0&&
   x.approval?.status==='BLOCKED_UNTIL_CBU_CKD_MANUAL_CONTENT_AND_MY2025_POWERTRAIN_FITMENT_VERIFIED',
   'approval-block');
 check(x.existing_rules?.previously_recorded_candidate_count===9&&
   x.existing_rules?.change_original_rules===false,'preserve-nine-earlier-rules');
 check(x.safety?.no_published_automatic_schedules===true&&
   x.safety?.no_pdf_bytes_or_private_VIN===true&&
   x.safety?.no_road_reports_revival===true,'safety-flags');
 const str=JSON.stringify(x);
 check(!str.includes('roadReportJournal:')&&!str.includes('road-reports/'),'retired-module-in-source');
 return {ok:issues.length===0,issues,manual_candidate_url:manual.url??null,
   record_id:x.vehicle?.record_id??null,
   status:'RESEARCH_MANUAL_PDF_EXISTS_CONTENT_AND_CBU_CKD_MY25_FITMENT_UNINSPECTED',
   approved: false};
}
function auditCurrent(){return auditHyundaiManualCandidate(data,roster,previous,legacy);}
if(require.main===module){const result=auditCurrent();process.stdout.write(JSON.stringify(result,null,2)+'\n');if(!result.ok)process.exitCode=1;}
module.exports={auditHyundaiManualCandidate,auditCurrent};
