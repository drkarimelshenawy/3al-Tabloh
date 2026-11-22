'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const source=require('../data/maintenance-research/egypt-hyundai-adfl-pdf-alias-identity-batch35.json');
const {readCurrent}=require('../scripts/maintenance-verified-my-priority-gate.cjs');

test('two official AD FL PDF download URLs are byte-for-byte identical in observed CI run',()=>{
 assert.equal(source.schema,'egypt-hyundai-adfl-official-pdf-alias-identity/1');
 assert.equal(source.official_source_aliases.length,2);
 assert.equal(new Set(source.official_source_aliases).size,2);
 for(const url of source.official_source_aliases){
   const u=new URL(url);
   assert.equal(u.hostname,'hyundai-egypt.net');
   assert.equal(u.protocol,'https:');
   assert.equal(u.username,'');
   assert.equal(u.password,'');
   assert.equal(u.hash,'');
 }
 assert.equal(source.file_identity.pdf_pages_each,3);
 assert.equal(source.file_identity.file_size_bytes_each,817063);
 assert.equal(source.file_identity.sha256_pdf_bytes_both,'70679791c0a053171a857f739af05dba8f7dbadebbdfcb03657ef09789500d2c');
 assert.equal(source.file_identity.sha256_normalized_pdf_text_both,'b6ec5989af3419a2be998b30ae0c27aa61070ee247e02f5561eadc0198836642');
 assert.equal(source.file_identity.raw_PDF_bytes_identical,true);
 assert.equal(source.file_identity.normalized_text_identical,true);
 assert.equal(source.file_identity.all_three_page_text_hashes_equal,true);
 assert.equal(source.file_identity.different_pdf_versions_found,false);
 assert.equal(source.file_identity.pdf_metadata_created_utc,'2024-10-30');
 assert.equal(source.source_pdf_content_or_bytes_embedded,false);
});

test('identical PDF aliases do not establish MY2025 locally assembled Hyundai variant fitment',()=>{
 const pr=readCurrent();
 const hyundai=pr.rows[0];
 assert.equal(hyundai.id,'eg-my-pending-hyundai-elantra-ad');
 assert.equal(hyundai.evidence_exception.official_schedule_two_URL_aliases_same_pdf_verified,true);
 assert.equal(hyundai.evidence_exception.official_schedule_MY2025_CKD_applicability_pending,true);
 assert.equal(source.interpretation.alias_links_share_one_single_official_document,true);
 assert.equal(source.interpretation.url_suffix_difference_only_not_an_edition_difference,true);
 assert.equal(source.interpretation.official_Egypt_MY2025_CKD_vehicle_schedule_edition_fitment_verified,false);
 assert.equal(source.interpretation.owner_manual_created_in_2019_different_document_authority_unresolved,true);
 assert.equal(source.interpretation.exact_engine_and_gearbox_technical_code_match_not_verified,true);
 assert.equal(source.interpretation.coolant_inspection_versus_replacement_ambiguity_pending,true);
 assert.equal(source.interpretation.customer_reminders_permitted,false);
 assert.equal(source.interpretation.approved_schedule_variants,0);
 assert.equal(pr.summary.approved_MY_2025_2026_schedules,0);
 assert.equal(pr.summary.automatic_reminders_enabled,0);
});

test('fingerprint evidence never transports copyrighted source bytes or retired road journal',()=>{
 assert.equal(source.no_main_or_production_or_IndexedDB_change,true);
 assert.equal(source.no_road_reports_revival,true);
 assert.equal(source.research_only,true);
 const x=JSON.stringify(source);
 assert.equal(x.includes('road-reports/'),false);
 assert.equal(x.includes('roadReportJournal:'),false);
 assert.equal(x.includes('"vehicleId":'),false);
 assert.equal(x.includes('"interval":'),false);
});
