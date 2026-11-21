'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {auditHyundaiManualCandidate,auditCurrent}=require('../scripts/maintenance-hyundai-elantra-manual-candidate-gate.cjs');
const data=require('../data/maintenance-research/egypt-hyundai-elantra-owner-manual-cbu-ckd-batch31.json');
const roster=require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
const previous=require('../data/maintenance-research/egypt-hyundai-ad-fl-2025-powertrain-evidence-batch27.json');
const legacy=require('../data/maintenance-research/egypt-hyundai-elantra-ad-fl-2025-evidence.json');
function mutate(fn){const copies=[structuredClone(data),structuredClone(roster),structuredClone(previous),structuredClone(legacy)];fn(...copies);return auditHyundaiManualCandidate(...copies);}
function rejects(fn,expected){const r=mutate(fn);assert.equal(r.ok,false,JSON.stringify(r));assert.ok(r.issues.some(i=>i.startsWith(expected)),JSON.stringify(r.issues));}

test('official Egypt MY2025 Elantra and distinct 1.6MPI/6AT generation evidence reconcile',()=>{
 const result=auditCurrent();
 assert.equal(result.ok,true,JSON.stringify(result.issues));
 assert.equal(result.record_id,'eg-my-pending-hyundai-elantra-ad');
 assert.equal(data.vehicle.verified_model_year,2025);
 assert.equal(data.vehicle.engine_family_from_egypt_brochure,'1.6 MPI');
 assert.equal(data.vehicle.transmission_family_from_egypt_brochure,'6SP-AT');
 assert.equal(data.vehicle.exact_engine_code,null);
 assert.equal(data.vehicle.exact_transmission_code,null);
 assert.equal(result.approved,false);
 assert.ok(result.manual_candidate_url.endsWith('Hyundai-Elantra-AD-CBU-owners-manual-1.pdf'));
});

test('new manufacturer-hosted PDF candidate stays uninspected and CBU/CKD mismatch stays open',()=>{
 const manual=data.source_evidence.find(x=>x.id==='eg-b31-official-eg-owner-candidate');
 assert.ok(manual);
 assert.equal(manual.manufacturer_pdf_content_inspected,false);
 assert.equal(manual.filename_contains_CBU,true);
 assert.equal(manual.market_listing_claims_locally_assembled,true);
 assert.equal(manual.document_identity_CKD_MY2025_1_6MPI_6AT_confirmed,false);
 assert.equal(manual.exact_owner_manual_approved,false);
 assert.equal(data.approval.exact_MY2025_owner_manual_matches,0);
 assert.equal(data.approval.exact_MY2025_schedule_matches,0);
 assert.equal(data.approval.approved_service_rules,0);
 assert.equal(data.approval.enabled_reminders,0);
 rejects(x=>{x.source_evidence.find(s=>s.id===manual.id).manufacturer_pdf_content_inspected=true;},'manual-cbu-ckd-unresolved');
 rejects(x=>{x.source_evidence.find(s=>s.id===manual.id).document_identity_CKD_MY2025_1_6MPI_6AT_confirmed=true;},'manual-cbu-ckd-unresolved');
 rejects(x=>{x.risk_gates.pdf_owner_manual_candidate_needs_actual_page_inspection=false;},'risk-gate:pdf_owner_manual_candidate');
});

test('dealer schedule and warranty observations must remain unapproved and usage-dependent',()=>{
 const claims=data.observed_schedule_claims_not_approved;
 assert.equal(claims.length,3);
 const first=claims.find(x=>x.id==='eg-b31-hyundai-first-oil');
 const periodic=claims.find(x=>x.id==='eg-b31-hyundai-dealer-oil-grid');
 const atf=claims.find(x=>x.id==='eg-b31-hyundai-atf');
 assert.equal(first.event_at_odometer_km,1000);
 assert.equal(first.not_a_recurring_1000km_interval,true);
 assert.equal(periodic.nominal_recurring_km,10000);
 assert.equal(periodic.nominal_recurring_months,12);
 assert.equal(periodic.normal_severe_condition_reconciled,false);
 assert.equal(atf.observed_replacement_km,100000);
 assert.equal(atf.gearbox_exact_code_confirmed,false);
 assert.ok(claims.every(x=>x.approval_status==='SOURCE_CLAIM_ONLY_NOT_MY2025_VARIANT_APPROVED'));
 rejects(x=>{x.observed_schedule_claims_not_approved[1].normal_severe_condition_reconciled=true;},'severe-condition-not-reconciled');
 rejects(x=>{x.approval.enabled_reminders=1;},'approval-block');
 rejects((x,c)=>{c.records.find(v=>v.id===x.vehicle.record_id).owner_manual_exact_egypt_match=true;},'roster-exact-fitment-unresolved');
});

test('exact 2025 engine and gearbox codes cannot be guessed from 2024 brochure or 2021/09 URL',()=>{
 rejects(x=>{x.vehicle.exact_engine_code='G4FG';},'unverified-exact-codes');
 rejects(x=>{x.vehicle.exact_transmission_code='A6GF1';},'unverified-exact-codes');
 rejects(x=>{x.source_evidence.find(s=>s.id==='eg-b31-official-eg-adfl-periodic').printed_year_MY2025_explicit=true;},'adfl-maintenance-not-exact_MY');
 rejects(x=>{x.source_evidence.find(s=>s.id==='eg-b31-official-eg-ad-warranty').owner_manual=true;},'warranty-not-owner-manual');
});

test('untrusted manufacturer links, unknown provenance and forged older approvals fail closed',()=>{
 rejects(x=>{x.source_evidence[2].url='http://evil.invalid/manual.pdf';},'unexpected-source');
 rejects(x=>{x.source_evidence[2].url='https://name:pass@hyundai-egypt.net/secret.pdf';},'unexpected-source');
 rejects(x=>{x.source_evidence.push(structuredClone(x.source_evidence[0]));},'duplicate-source-role');
 rejects((x,r,p)=>{p.summary.new_approved_schedule_variants=1;},'earlier-gate');
 rejects((x,r,p,h)=>{h.schedule_rules[0].approved_for_reminders=true;},'historical-research-unapproved');
 rejects(x=>{x.notes='road-reports/index.html';},'retired-module-in-source');
});

test('retired pothole module and commercial PDF redistribution remain disallowed',()=>{
 assert.equal(data.safety.no_road_reports_revival,true);
 assert.equal(data.safety.no_pdf_bytes_or_private_VIN,true);
 assert.equal(data.safety.no_main_or_PWA_or_IndexedDB_v6_edit,true);
 assert.equal(data.safety.do_not_modify_189_rule_index,true);
 assert.equal(data.existing_rules.previously_recorded_candidate_count,9);
 assert.equal(data.existing_rules.change_original_rules,false);
 assert.equal(JSON.stringify(data).includes('road-reports/'),false);
 assert.equal(JSON.stringify(data).includes('roadReportJournal:'),false);
});
