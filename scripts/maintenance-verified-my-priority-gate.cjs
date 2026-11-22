'use strict';
/**
 * STRICTLY RESEARCH-ONLY selection of Egypt MY2025/26 vehicles.
 * A marketing model-year claim and an official document link NEVER approve
 * engine/gearbox/variant fitment, schedule intervals, or user reminders.
 * This script never touches IndexedDB, an application build, or personal data.
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname,'..','data','maintenance-research');
function httpsEvidence(url, id, type) {
 if (url == null || url === '') return null;
 if(typeof url !== 'string') throw Error('bad-evidence-url-type:'+id+':'+type);
 let x;
 try { x=new URL(url); } catch {throw Error('bad-evidence-url:'+id+':'+type);}
 if(x.protocol!=='https:' || !x.hostname || x.username || x.password || x.hash)
  throw Error('unsafe-evidence-url:'+id+':'+type);
 return url;
}

function buildTriage(roster, eligibility, queue, hyundai, byd, aliases) {
 if(!Array.isArray(roster?.records)||!Array.isArray(eligibility?.rows)||
    !Array.isArray(queue?.rows)||!Array.isArray(byd?.trim_candidates)||
    !Array.isArray(hyundai?.source_level_observations)||
    aliases?.schema!=='egypt-hyundai-adfl-official-pdf-alias-identity/1')
  throw Error('invalid-input-dataset');
 const seen=new Set(), gated=new Map(), queued=new Map();
 for(const g of eligibility.rows){
  if(!g?.record_id || gated.has(g.record_id)) throw Error('duplicate-eligibility');
  gated.set(g.record_id,g);
 }
 for(const q of queue.rows) {
  if(!q?.id || queued.has(q.id)) throw Error('duplicate-workqueue');
  queued.set(q.id,q);
 }
 const verified=[];
 for(const r of roster.records) {
  if(!r?.id || seen.has(r.id)) throw Error('duplicate-roster');
  seen.add(r.id);
  if(r.approved_for_reminders!==false) throw Error('unexpected-vehicle-approval:'+r.id);
  if(![null,2025,2026].includes(r.model_year)) throw Error('out-of-range-year:'+r.id);
  const q=queued.get(r.id);
  if(!q || q.model_year!==r.model_year || q.current_approved_for_reminders!==false)
   throw Error('queue-roster-mismatch:'+r.id);
  if(r.model_year===null) {
   if(gated.has(r.id))throw Error('unverified-year-erroneously-gated:'+r.id);
   continue;
  }
  const g=gated.get(r.id);
  if(!g || g.MY!==r.model_year || g.market!=='EG' || g.production_reminder_enabled!==false ||
     g.engine_gearbox_year_fitment_verified!==false ||
     g.manual_exact_egypt_MY_variant_matched!==false ||
     g.schedule_exact_egypt_MY_variant_matched!==false)
   throw Error('unsafe-eligibility:'+r.id);
  if(r.owner_manual_exact_egypt_match!==false ||
     r.maintenance_exact_egypt_match!==false ||
     q.exact_manual_variant_match!==false || q.exact_schedule_variant_match!==false)
   throw Error('unsupported-fitment-approval:'+r.id);
  const manual=httpsEvidence(r.owner_manual_url,r.id,'manual');
  const schedule=httpsEvidence(r.maintenance_schedule_url,r.id,'schedule');
  const modelUrl=httpsEvidence(r.year_evidence_url || r.official_market_listing_url,r.id,'market-year');
  if(!modelUrl || !r.make || !r.model)throw Error('no-official-year-source:'+r.id);
  let rank=schedule?2:manual?3:4;
  let reviewClass=schedule?'OFFICIAL_SCHEDULE_REFERENCE_NEEDS_EXACT_VARIANT':
   manual?'OWNER_GUIDE_OR_SELECTOR_WITHOUT_EGYPT_SCHEDULE':'NEED_ACTUAL_OWNER_GUIDE_AND_EGYPT_SCHEDULE';
  let special=null;
  if(r.id==='eg-my-pending-hyundai-elantra-ad'){
   if(r.model_year!==2025 || r.make!=='Hyundai' || r.model!=='Elantra AD' ||
      !schedule || manual || hyundai?.source_pdf?.pdf_pages!==555 ||
      hyundai?.source_pdf?.status!=='FULL_TEXT_EXTRACTED_AND_TARGET_PAGES_REVIEWED' ||
      hyundai?.outcome?.approved_MY2025_CKD_vehicle_schedule_variants!==0 ||
      hyundai?.outcome?.approved_customer_reminder_rules!==0 ||
      !hyundai?.regional_market_proof?.middle_east_footnote_includes?.includes('Egypt') ||
      hyundai?.blocking_gates?.manual_MYEgypt_2025_CKD_trim_declared!==false)
    throw Error('Hyundai-MY2025-revision-gate-not-satisfied');
   if(aliases.file_identity?.raw_PDF_bytes_identical!==true ||
      aliases.file_identity?.normalized_text_identical!==true ||
      aliases.file_identity?.sha256_pdf_bytes_both!=='70679791c0a053171a857f739af05dba8f7dbadebbdfcb03657ef09789500d2c' ||
      aliases.file_identity?.pdf_pages_each!==3 ||
      aliases.interpretation?.official_Egypt_MY2025_CKD_vehicle_schedule_edition_fitment_verified!==false ||
      aliases.interpretation?.customer_reminders_permitted!==false ||
      !aliases.official_source_aliases?.includes(schedule) ||
      aliases.official_source_aliases.length!==2)throw Error('Hyundai-official-PDF-alias-proof-invalid');
   rank=1;
   reviewClass='INSPECTED_REGIONAL_OWNER_GUIDE_PLUS_EGYPT_SCHEDULE__OEM_EDITION_DECISION_REQUIRED';
   special={
    source_file:'egypt-hyundai-elantra-ad-actual-owner-manual-batch32.json',
    inspected_manual_candidate: httpsEvidence(hyundai.source_pdf.official_url,r.id,'inspected-manual'),
    document_pages_inspected:555,
    local_MY2025_assembly_and_manual_CBU_CKD_proof_pending:true,
    owner_manual_edition_created_in_2019:true,
    official_schedule_two_URL_aliases_same_pdf_verified:true,
    official_schedule_MY2025_CKD_applicability_pending:true,
    coolant_check_vs_replacement_conflict_pending:true,
    normal_vs_severe_vehicle_use_pending:true,
    no_automatic_customer_intervals:true,
    next_manufacturer_decision:'The two official dealer schedule URLs are byte-identical; confirm this 2024-created schedule is valid for Egypt AD FL CKD MY2025 1.6 MPI/6AT engine/transmission codes, then reconcile it with the 2019-origin owner guide and clarify coolant and ATF operations.'
   };
  } else if(r.id==='eg-new-survey-byd-f3'){
   if(r.model_year!==2025 || r.make!=='BYD' || r.model!=='F3' ||
     !schedule || manual || byd?.model_year_as_stated_on_egypt_product_page!==2025 ||
     byd?.trim_candidates?.length!==2 ||
     !byd.trim_candidates.some(t=>t.official_grade_list_transmission==='CVT') ||
     !byd.trim_candidates.some(t=>t.official_grade_list_transmission==='manual') ||
     byd?.summary?.approved_schedules!==0 || byd?.summary?.reminders_enabled!==0)
    throw Error('BYD-MY2025-gearbox-revision-gate-not-satisfied');
   rank=2;
   reviewClass='OFFICIAL_EGYPT_F3_L3_SCHEDULE__MANUAL_VS_CVT_EDITION_FITMENT_PENDING';
   special={
    source_file:'egypt-byd-f3-transmission-fitment-batch28.json',
    separate_gearbox_candidate_sections:['F3-L3 manual','F3-L3 automatic'],
    MY2025_exact_engine_code_missing:true,
    MY2025_CVT_gearbox_code_missing:true,
    owner_manual_for_exact_2025_trim_missing:true,
    shared_F3_L3_table_edition_pending:true,
    no_cross_transmission_service_transfer:true,
    next_manufacturer_decision:'Provide the actual MY2025 F3 GL-i manual or GLX-i CVT owner guide, powertrain codes and a dealer confirmation that the matching F3-L3 section is authoritative for each VIN.'
   };
  }
  verified.push({
   id:r.id,make:r.make,model:r.model,MY:r.model_year,market:'EG',
   official_model_year_evidence_url:modelUrl,
   owner_manual_or_portal_link:manual,
   official_egypt_service_schedule_candidate:schedule,
   original_roster_owner_status:r.owner_manual_status||null,
   original_roster_schedule_status:r.maintenance_schedule_status||null,
   priority:rank,review_class:reviewClass,
   evidence_exception:special,
   required_gates:{
    exact_egypt_MY_trim:true,
    exact_engine_code:true,
    exact_gearbox_code:true,
    correct_owner_manual_edition:true,
    authoritative_egypt_service_schedule_revision:true,
    normal_vs_severe_and_I_R_C_reconciliation:true
   },
   confirmed_all_required_gates:false,
   exact_owner_manual_fitment_verified:false,
   exact_service_schedule_fitment_verified:false,
   approved_for_reminders:false,
   production_import_allowed:false
  });
 }
 for(const g of eligibility.rows)if(!seen.has(g.record_id))throw Error('orphan-gate:'+g.record_id);
 if(queued.size!==roster.records.length)throw Error('queue-total-mismatch');
 verified.sort((a,b)=> a.priority-b.priority||
   a.make.localeCompare(b.make,'en') || a.model.localeCompare(b.model,'en')||
   a.id.localeCompare(b.id,'en'));
 const counts={};
 for(const row of verified)counts[row.review_class]=(counts[row.review_class]||0)+1;
 const total2025=verified.filter(v=>v.MY===2025).length;
 const total2026=verified.filter(v=>v.MY===2026).length;
 if(eligibility.summary?.confirmed_MY_names!==verified.length ||
    eligibility.summary?.verified_MY2025!==total2025 ||
    eligibility.summary?.verified_MY2026!==total2026 ||
    eligibility.summary?.exact_approved_service_schedules!==0 ||
    eligibility.summary?.reminders_enabled!==0 ||
    roster.summary?.market_names_recorded!==roster.records.length ||
    queue.summary?.total_models!==roster.records.length)
   throw Error('eligibility-counts-or-approval-drift');
 return {
  schema:'egypt-verified-my-maintenance-review-priority/1',
  project:'3al-Tabloh Web/PWA',scope_market:'EG',scope_model_years:[2025,2026],
  release_status:'RESEARCH_ONLY__ALL_REMINDERS_BLOCKED',
  review_policy:{
   year_claim_not_trim_proof:true,
   source_link_not_maintenance_approval:true,
   never_guess_OEM_document_precedence:true,
   keep_manual_and_CVT_service_isolated:true,
   missing_authoritative_edition_blocks_reminders:true,
   nonproduction_no_IndexedDB_or_user_data:true
  },
  summary:{
   source_model_names:roster.records.length,
   verified_model_year_names:verified.length,
   MY2025:total2025,MY2026:total2026,
   with_egypt_service_schedule_reference:verified.filter(v=>v.official_egypt_service_schedule_candidate).length,
   with_eligible_manual_or_portal_reference:verified.filter(v=>v.owner_manual_or_portal_link).length,
   with_an_inspected_regional_manual_in_separate_research:1,
   manufacturer_edition_decisions_required:2,
   Hyundai_identical_official_schedule_URL_alias_pairs_verified:1,
   approved_MY_2025_2026_schedules:0,
   automatic_reminders_enabled:0,
   by_review_class:counts
  },
  rows:verified
 };
}

function readCurrent(base=ROOT) {
 const read=name=>JSON.parse(fs.readFileSync(path.join(base,name),'utf8'));
 return buildTriage(
  read('egypt-official-showroom-master-v2.json'),
  read('egypt-eligible-approval-gates-v1.json'),
  read('egypt-maintenance-work-queue-v1.json'),
  read('egypt-hyundai-elantra-ad-actual-owner-manual-batch32.json'),
  read('egypt-byd-f3-transmission-fitment-batch28.json'),
  read('egypt-hyundai-adfl-pdf-alias-identity-batch35.json')
 );
}
if(require.main===module){
 const result=readCurrent();
 const output=process.argv.includes('--json')?result:{schema:result.schema,summary:result.summary,first_10:result.rows.slice(0,10).map(r=>({make:r.make,model:r.model,MY:r.MY,priority:r.priority,review_class:r.review_class}))};
 process.stdout.write(JSON.stringify(output,null,2)+'\n');
}
module.exports={buildTriage,readCurrent,httpsEvidence};
