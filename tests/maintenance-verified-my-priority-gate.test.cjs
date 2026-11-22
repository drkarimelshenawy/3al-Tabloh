'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readCurrent,buildTriage,httpsEvidence} = require('../scripts/maintenance-verified-my-priority-gate.cjs');
const roster=require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
const gates=require('../data/maintenance-research/egypt-eligible-approval-gates-v1.json');
const queue=require('../data/maintenance-research/egypt-maintenance-work-queue-v1.json');
const hyundai=require('../data/maintenance-research/egypt-hyundai-elantra-ad-actual-owner-manual-batch32.json');
const byd=require('../data/maintenance-research/egypt-byd-f3-transmission-fitment-batch28.json');
const aliases=require('../data/maintenance-research/egypt-hyundai-adfl-pdf-alias-identity-batch35.json');

function altered(fn){
 const data=[roster,gates,queue,hyundai,byd,aliases].map(x=>structuredClone(x));
 fn(...data);
 return ()=>buildTriage(...data);
}
test('all eligible MY2025/26 records are deterministically prioritized without changing original research',()=>{
 const result=readCurrent();
 assert.equal(result.release_status,'RESEARCH_ONLY__ALL_REMINDERS_BLOCKED');
 assert.equal(result.summary.source_model_names,roster.records.length);
 assert.equal(result.rows.length,gates.rows.length);
 assert.equal(result.summary.verified_model_year_names,gates.summary.confirmed_MY_names);
 assert.equal(result.summary.MY2025,gates.summary.verified_MY2025);
 assert.equal(result.summary.MY2026,gates.summary.verified_MY2026);
 assert.equal(result.summary.approved_MY_2025_2026_schedules,0);
 assert.equal(result.summary.automatic_reminders_enabled,0);
 assert.equal(result.summary.manufacturer_edition_decisions_required,2);
 assert.equal(result.summary.Hyundai_identical_official_schedule_URL_alias_pairs_verified,1);
 assert.equal(result.summary.with_egypt_service_schedule_reference,2);
 assert.equal(new Set(result.rows.map(x=>x.id)).size,result.rows.length);
 for(const row of result.rows){
  assert.ok([2025,2026].includes(row.MY));
  assert.equal(row.market,'EG');
  assert.equal(row.confirmed_all_required_gates,false);
  assert.equal(row.exact_owner_manual_fitment_verified,false);
  assert.equal(row.exact_service_schedule_fitment_verified,false);
  assert.equal(row.approved_for_reminders,false);
  assert.equal(row.production_import_allowed,false);
  assert.ok(row.official_model_year_evidence_url.startsWith('https://'));
 }
 for(let i=1;i<result.rows.length;i++) assert.ok(result.rows[i-1].priority<=result.rows[i].priority);
});
test('Hyundai 2025 leads: inspected 555-page regional source but CKD/manual edition unresolved',()=>{
 const result=readCurrent(),first=result.rows[0];
 assert.equal(first.id,'eg-my-pending-hyundai-elantra-ad');
 assert.equal(first.priority,1);
 assert.equal(first.MY,2025);
 assert.equal(first.owner_manual_or_portal_link,null);
 assert.ok(first.official_egypt_service_schedule_candidate?.startsWith('https://hyundai-egypt.net/'));
 assert.equal(first.review_class,'INSPECTED_REGIONAL_OWNER_GUIDE_PLUS_EGYPT_SCHEDULE__OEM_EDITION_DECISION_REQUIRED');
 assert.equal(first.evidence_exception.document_pages_inspected,555);
 assert.equal(first.evidence_exception.official_schedule_two_URL_aliases_same_pdf_verified,true);
 assert.equal(first.evidence_exception.official_schedule_MY2025_CKD_applicability_pending,true);
 assert.equal(first.evidence_exception.coolant_check_vs_replacement_conflict_pending,true);
 assert.equal(first.evidence_exception.no_automatic_customer_intervals,true);
 assert.equal(first.exact_service_schedule_fitment_verified,false);
});
test('BYD F3 2025 ranks second and remains split by manual vs CVT gearboxes',()=>{
 const result=readCurrent(),second=result.rows[1];
 assert.equal(second.id,'eg-new-survey-byd-f3');
 assert.equal(second.priority,2);
 assert.equal(second.MY,2025);
 assert.equal(second.owner_manual_or_portal_link,null);
 assert.equal(second.review_class,'OFFICIAL_EGYPT_F3_L3_SCHEDULE__MANUAL_VS_CVT_EDITION_FITMENT_PENDING');
 assert.deepEqual(second.evidence_exception.separate_gearbox_candidate_sections,['F3-L3 manual','F3-L3 automatic']);
 assert.equal(second.evidence_exception.no_cross_transmission_service_transfer,true);
 assert.equal(second.evidence_exception.MY2025_exact_engine_code_missing,true);
 assert.equal(second.approved_for_reminders,false);
});
test('unverified years or unknown vehicles cannot be inserted into verified-year review',()=>{
 assert.throws(altered((r)=>{r.records.find(x=>x.id==='eg-my-pending-hyundai-elantra-ad').model_year=2026;}),/queue-roster-mismatch/);
 assert.throws(altered((r,g)=>{g.rows[0].production_reminder_enabled=true;}),/unsafe-eligibility/);
 assert.throws(altered((r,g)=>{g.rows[0].engine_gearbox_year_fitment_verified=true;}),/unsafe-eligibility/);
 assert.throws(altered((r)=>{r.records[0].approved_for_reminders=true;}),/unexpected-vehicle-approval/);
 assert.throws(altered((r,g)=>{g.rows.push({...g.rows[0]});}),/duplicate-eligibility/);
 assert.throws(altered((r,g,q)=>{q.rows.pop();}),/queue-roster-mismatch|queue-total-mismatch/);
});
test('stale or forged manufacturer evidence must fail closed rather than re-prioritize incorrectly',()=>{
 assert.throws(altered((r,g,q,h)=>{h.source_pdf.pdf_pages=500;}),/Hyundai-MY2025-revision-gate/);
 assert.throws(altered((r,g,q,h)=>{h.outcome.approved_customer_reminder_rules=1;}),/Hyundai-MY2025-revision-gate/);
 assert.throws(altered((r,g,q,h,b)=>{b.trim_candidates=[];}),/BYD-MY2025-gearbox-revision-gate/);
 assert.throws(altered((r,g,q,h,b)=>{b.summary.approved_schedules=1;}),/BYD-MY2025-gearbox-revision-gate/);
 assert.throws(altered((r,g,q,h,b,a)=>{a.file_identity.raw_PDF_bytes_identical=false;}),/Hyundai-official-PDF-alias-proof-invalid/);
 assert.throws(altered((r,g,q,h,b,a)=>{a.file_identity.sha256_pdf_bytes_both='not-the-known-version';}),/Hyundai-official-PDF-alias-proof-invalid/);
 assert.throws(altered((r,g,q,h,b,a)=>{a.interpretation.official_Egypt_MY2025_CKD_vehicle_schedule_edition_fitment_verified=true;}),/Hyundai-official-PDF-alias-proof-invalid/);
 assert.throws(altered((r)=>{r.records.find(x=>x.id==='eg-new-survey-byd-f3').owner_manual_url='https://evil.example/manual';}),/BYD-MY2025-gearbox-revision-gate/);
 assert.throws(altered((r)=>{r.records.find(x=>x.id==='eg-new-survey-byd-f3').year_evidence_url='http://untrusted.example';}),/unsafe-evidence-url/);
});
test('no research-only review can manufacture approved replacements, VINs, private records or archived road journal',()=>{
 const result=readCurrent(),str=JSON.stringify(result);
 assert.equal(result.review_policy.never_guess_OEM_document_precedence,true);
 assert.equal(result.review_policy.missing_authoritative_edition_blocks_reminders,true);
 assert.equal(result.review_policy.nonproduction_no_IndexedDB_or_user_data,true);
 for(const forbidden of ['road-reports/','roadReportJournal:','"interval":','"vehicleId":','"vin":','"password":','"access_token":']){
  assert.equal(str.includes(forbidden),false,forbidden);
 }
});
test('URLs must have official secure syntax (not credentials, fragments or http)',()=>{
 assert.throws(()=>httpsEvidence('https://user:pass@hyundai-egypt.net/a','a','manual'),/unsafe-evidence-url/);
 assert.throws(()=>httpsEvidence('http://bydegypt.com/maintenance','a','service'),/unsafe-evidence-url/);
 assert.throws(()=>httpsEvidence('https://bydegypt.com/a#token','a','service'),/unsafe-evidence-url/);
 assert.equal(httpsEvidence(null,'a','manual'),null);
 assert.equal(httpsEvidence('https://bydegypt.com/en/maintenance/','a','service'),'https://bydegypt.com/en/maintenance/');
});
