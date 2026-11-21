'use strict';

/*
 * Strictly research-only, no-I/O transform that prepares safe, scoped review
 * metadata. No import path into the consumer PWA, no records or schedules
 * made ready for deployment, no browser DB or personal vehicle data.
 */
const fs = require('node:fs');
const path = require('node:path');
const { auditResearchDatabase } = require('./maintenance-db-integrity.cjs');
const { auditHyundaiManualCandidate } = require('./maintenance-hyundai-elantra-manual-candidate-gate.cjs');
const { auditRegionalOwnerManual } = require('./maintenance-hyundai-ad-owner-regional-evidence-gate.cjs');
const { auditOfficialDocumentRevisions } = require('./maintenance-chery-arrizo6gt-revision-gate.cjs');

const ROOT = path.join(__dirname, '..', 'data', 'maintenance-research');
const SOURCE_FILES = Object.freeze({
  roster: 'egypt-official-showroom-master-v2.json',
  scorecard: 'egypt-market-coverage-scorecard-v1.json',
  rules: 'egypt-maintenance-rule-index-v1.json'
});
const YEARS = Object.freeze([2025, 2026]);

function validateEvidenceUrl(value, id, kind) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string') throw Error('invalid-url-type:' + id + ':' + kind);
  let url;
  try { url = new URL(value); } catch { throw Error('invalid-url:' + id + ':' + kind); }
  if (url.protocol !== 'https:' || !url.hostname || url.username || url.password || url.hash) {
    throw Error('unsafe-url:' + id + ':' + kind);
  }
  return value;
}

function produceReviewCatalog(roster, scorecard, rules) {
  const crossCheck = auditResearchDatabase(roster, scorecard, rules);
  if (!crossCheck.ok) throw Error('integrity-gate:' + crossCheck.errors.join(','));
  const survey = scorecard.egypt_official_sources_survey;
  if (survey.production_ready_schedule_model_variants !== 0 ||
      survey.exact_owner_manual_engine_year_schedule_matched !== 0 ||
      survey.reminders_enabled !== 0 ||
      rules.summary.approved_for_reminders !== 0) {
    throw Error('unexpected-approved-rules');
  }
  const result = roster.records.map(row => {
    const modelYear = YEARS.includes(row.model_year) ? row.model_year : null;
    const outOfScopeYear = Number.isInteger(row.official_documented_year) &&
      !YEARS.includes(row.official_documented_year) ? row.official_documented_year : null;
    const marketUrl = validateEvidenceUrl(row.official_market_listing_url, row.id, 'market');
    const manualCandidate = validateEvidenceUrl(row.owner_manual_url, row.id, 'manual');
    const scheduleCandidate = validateEvidenceUrl(row.maintenance_schedule_url, row.id, 'schedule');
    if (!marketUrl) throw Error('missing-market-evidence:' + row.id);
    return {
      id: row.id, make: row.make, model: row.model,
      market: 'EG',
      observed_model_year: modelYear,
      older_year_outside_current_scope: outOfScopeYear,
      model_year_in_research_scope: modelYear !== null,
      model_year_verified_for_exact_trim: false,
      sold_new_in_current_year_independently_verified: false,
      candidate_links: {
        official_market_page: marketUrl,
        owner_manual_or_selector: manualCandidate,
        maintenance_schedule: scheduleCandidate
      },
      exact_owner_manual_egypt_model_year_powertrain_matched: false,
      exact_maintenance_schedule_egypt_model_year_powertrain_matched: false,
      approved_for_reminders: false,
      status: 'RESEARCH_ONLY_NOT_PUBLICATION_APPROVED'
    };
  }).sort((a,b) =>
    a.make.localeCompare(b.make, 'en') ||
    a.model.localeCompare(b.model, 'en') ||
    a.id.localeCompare(b.id, 'en')
  );

  const brands = [...new Set(result.map(r => r.make))].sort((a,b) => a.localeCompare(b,'en'));
  const countYear = y => result.filter(r => r.observed_model_year === y).length;
  const modelYearNull = result.filter(r => r.observed_model_year === null).length;
  const manualCount = result.filter(r => r.candidate_links.owner_manual_or_selector !== null).length;
  const scheduleCount = result.filter(r => r.candidate_links.maintenance_schedule !== null).length;
  const bothCount = result.filter(r => r.candidate_links.owner_manual_or_selector !== null &&
                                            r.candidate_links.maintenance_schedule !== null).length;
  const summary = {
    makes: brands.length,
    model_names: result.length,
    with_2025_year_evidence: countYear(2025),
    with_2026_year_evidence: countYear(2026),
    year_null_or_outside_scope: modelYearNull,
    owner_manual_or_selector_candidate_links: manualCount,
    maintenance_schedule_candidate_links: scheduleCount,
    models_with_both_candidate_link_types: bothCount,
    separately_held_unapproved_research_rules: rules.rules.length,
    exact_vehicle_schedule_approvals: 0,
    automatic_reminders_enabled: 0
  };
  if (summary.makes !== survey.distinct_brand_names ||
      summary.model_names !== survey.model_names ||
      summary.with_2025_year_evidence !== survey.year_evidence.MY2025 ||
      summary.with_2026_year_evidence !== survey.year_evidence.MY2026 ||
      summary.year_null_or_outside_scope !== survey.year_evidence.pending ||
      summary.automatic_reminders_enabled !== 0) {
    throw Error('preview-count-mismatch');
  }

  return {
    schema: 'egypt-maintenance-research-review/1',
    project: '3al-Tabloh Web/PWA',
    scope_market: 'EG',
    scope_MY: [...YEARS],
    release_status: 'RESEARCH_ONLY_NOT_FOR_CONSUMER_APP',
    source_kind: 'official_egypt_source_candidates_not_independent_fitment_approval',
    policy: {
      has_manufacturer_replacement_intervals: false,
      has_pdf_bytes: false,
      has_local_user_data: false,
      has_executable_app_code: false,
      import_into_live_app_allowed: false,
      reminder_activation_allowed: false
    },
    sources: { ...SOURCE_FILES },
    summary,
    brands,
    models: result
  };
}

function attachManufacturerGuideWarnings(preview, evidence) {
  if (evidence?.schema !== 'egypt-renault-2026-official-manual-edition-evidence/1' ||
      evidence.research_only !== true ||
      evidence.summary?.new_approved_reminder_rules !== 0 ||
      evidence.summary?.exact_component_maintenance_schedules_verified !== 0 ||
      evidence.guards?.manual_publication_date_is_not_vehicle_model_year !== true ||
      !Array.isArray(evidence.records) || evidence.records.length !== 5) {
    throw Error('invalid-manufacturer-guide-research');
  }
  const models = new Map(preview.models.map(row => [row.id, row]));
  const seen = new Set();
  const items = evidence.records.map(row => {
    if (seen.has(row.id)) throw Error('duplicate-guide-review:' + row.id);
    seen.add(row.id);
    const model = models.get(row.id);
    if (!model || model.make !== 'Renault' || model.model !== row.model ||
        model.observed_model_year !== 2026 || row.model_year !== 2026 ||
        row.exact_egypt_engine_gearbox_manual_match !== false ||
        row.exact_egypt_maintenance_schedule_match !== false ||
        row.approved_for_reminders !== false ||
        row.separate_egypt_maintenance_plan_url !== null) {
      throw Error('unsupported-guide-fitment:' + row.id);
    }
    const guide = row.current_manual_edition;
    const currentUrl = validateEvidenceUrl(guide?.url, row.id, 'new-guide');
    if (!currentUrl || new URL(currentUrl).hostname !== 'www.user-manual.renault.com' ||
        !/^20\d\d-\d\d-\d\d$/.test(guide.edition_start)) {
      throw Error('invalid-new-manufacturer-guide:' + row.id);
    }
    const oldCandidate = model.candidate_links.owner_manual_or_selector;
    const older = row.earlier_manual_editions || [];
    if (!Array.isArray(older)) throw Error('invalid-older-guide-list:' + row.id);
    const olderInCatalog = older.some(edition => {
      const u = validateEvidenceUrl(edition.url, row.id, 'older-guide');
      if (!u || new URL(u).hostname !== 'www.user-manual.renault.com' ||
          !/^20\d\d-\d\d-\d\d$/.test(edition.edition_end) ||
          edition.edition_end >= guide.edition_start) {
        throw Error('invalid-old-manufacturer-guide:' + row.id);
      }
      return u === oldCandidate;
    });
    return {
      id: row.id, make: model.make, model: model.model,
      stored_guide_candidate: oldCandidate,
      current_manufacturer_guide_candidate: currentUrl,
      current_guide_edition_start: guide.edition_start,
      stored_link_to_older_edition: olderInCatalog,
      exact_egypt_vehicle_manual_match: false,
      exact_egypt_component_service_schedule_match: false,
      approved_for_reminders: false,
      review_status: olderInCatalog ? 'OLDER_EDITION_LINK_REQUIRES_REVIEW' :
        'GUIDE_EXISTS_BUT_EGYPT_TRIM_AND_SCHEDULE_NOT_MATCHED'
    };
  });
  if (items.length !== 5 || items.filter(row => row.stored_link_to_older_edition).length !== 1 ||
      items.find(row => row.model === 'Austral')?.stored_link_to_older_edition !== true) {
    throw Error('guide-edition-exceptions-changed-review-required');
  }
  return {
    ...preview,
    manual_edition_review: {
      source_file: 'egypt-renault-manual-edition-gates-batch29.json',
      reviewed_on: evidence.research_checked_on,
      reviewed_model_names: items.length,
      older_guide_links_requiring_review: 1,
      manufacturer_guide_is_not_egypt_VIN_fitment_proof: true,
      document_is_not_an_approved_parts_schedule: true,
      review_only: true,
      items
    }
  };
}

function attachCheryDocumentConflictWarnings(preview, evidence, roster, index) {
  const audit = auditOfficialDocumentRevisions(evidence,roster,index);
  if (!audit.ok) throw Error('blocked-manufacturer-document-evidence:' + audit.problems.join(','));
  const vehicle = preview.models.find(model => model.id === evidence.vehicle_record_id);
  if (!vehicle || vehicle.make !== 'Chery' || vehicle.model !== 'Arrizo 6 GT' ||
      vehicle.observed_model_year !== null || vehicle.approved_for_reminders !== false ||
      vehicle.exact_maintenance_schedule_egypt_model_year_powertrain_matched !== false ||
      vehicle.candidate_links.maintenance_schedule !== evidence.official_documents[1].url) {
    throw Error('chery-conflict-vehicle-not-research-only');
  }
  return {
    ...preview,
    manufacturer_timetable_conflict_review: {
      source_file: 'egypt-chery-arrizo6gt-document-conflict-batch30.json',
      model_record_id: vehicle.id,
      make: vehicle.make,
      model: vehicle.model,
      research_checked_on: evidence.checked_on,
      official_source_document_urls: evidence.official_documents.map(doc => doc.url),
      shared_odometer_visit_mismatches: audit.differences.length,
      first_mismatch_at_km: audit.differences[0].km,
      first_mismatch_booklet_month: audit.differences[0].booklet_month,
      first_mismatch_standalone_month: audit.differences[0].standalone_month,
      mismatched_visit_months: audit.differences.map(x => ({...x})),
      actual_egypt_MY2025_or_MY2026_confirmed: false,
      exact_owner_handbook_fitment_verified: false,
      exact_manufacturer_engine_gearbox_code_fitment_verified: false,
      authoritative_schedule_edition_verified: false,
      approved_for_reminders: false,
      review_only: true,
      review_status: audit.conclusion
    }
  };
}

function attachHyundaiManualCandidateWarning(preview, evidence, roster, prior, legacy) {
  const assessment = auditHyundaiManualCandidate(evidence, roster, prior, legacy);
  if(!assessment.ok) throw Error('hyundai-manual-candidate-rejected:' + assessment.issues.join(','));
  const vehicle=preview.models.find(r=>r.id===assessment.record_id);
  if(!vehicle || vehicle.make!=='Hyundai' || vehicle.model!=='Elantra AD' ||
     vehicle.observed_model_year!==2025 || vehicle.approved_for_reminders!==false ||
     vehicle.candidate_links.owner_manual_or_selector!==null ||
     vehicle.exact_owner_manual_egypt_model_year_powertrain_matched!==false ||
     vehicle.exact_maintenance_schedule_egypt_model_year_powertrain_matched!==false) {
    throw Error('hyundai-manual-candidate-not-bound-to-research-only-model');
  }
  const source=evidence.source_evidence.find(r=>r.id==='eg-b31-official-eg-owner-candidate');
  const url=validateEvidenceUrl(source.url,vehicle.id,'hyundai-manual');
  if(!url || new URL(url).hostname!=='hyundai-egypt.net') throw Error('hyundai-manual-host-not-verified');
  return {
    ...preview,
    owner_manual_candidate_qualification_review:{
      source_file:'egypt-hyundai-elantra-owner-manual-cbu-ckd-batch31.json',
      record_id:vehicle.id,
      make:'Hyundai',
      model:'Elantra AD FL',
      model_year:2025,
      market:'EG',
      discovered_manufacturer_hosted_owner_manual_url:url,
      manufacturer_pdf_content_inspected:false,
      manufacturer_pdf_candidate_filename_contains_CBU:true,
      egypt_product_page_local_assembly_claim:true,
      exact_egypt_CKD_MY2025_engine_transmission_match_proven:false,
      owner_manual_content_matches_specific_variant:false,
      schedule_document_revision_MY2025_fitment_proven:false,
      usage_normal_severe_intervals_reconciled:false,
      independent_model_year_2025_product_listing_verified:true,
      approved_for_reminders:false,
      review_status:assessment.status,
      safe_research_only:true
    }
  };
}

function attachVerifiedRegionalHyundaiManualResearch(preview, evidence, roster, previous) {
  const result=auditRegionalOwnerManual(evidence, roster, previous);
  if(!result.ok) throw Error('Hyundai regional manual audit invalid: '+result.errors.join(','));
  const candidate=preview.owner_manual_candidate_qualification_review;
  if (!candidate || candidate.record_id!=='eg-my-pending-hyundai-elantra-ad' ||
      candidate.approved_for_reminders!==false || candidate.manufacturer_pdf_content_inspected!==false ||
      candidate.discovered_manufacturer_hosted_owner_manual_url!==evidence.source_pdf.official_url) {
    throw Error('Legacy manual candidate mismatch: stop research export');
  }
  return {
    ...preview,
    owner_manual_candidate_qualification_review:{
      ...candidate,
      historical_batch31_pdf_was_not_yet_inspected:true,
      manufacturer_pdf_content_inspected:true,
      source_page_count_verified:555,
      owner_manual_content_matches_specific_variant:false,
      exact_egypt_CKD_MY2025_engine_transmission_match_proven:false,
      review_status:'SOURCE_PDF_FULLY_INSPECTED_REGIONAL_EGYPT__EXACT_MY2025_CKD_FITMENT_PENDING'
    },
    verified_owner_manual_source_level_research:{
      source_file:'egypt-hyundai-elantra-ad-actual-owner-manual-batch32.json',
      official_document_url:evidence.source_pdf.official_url,
      full_pdf_page_count:555,
      source_text_pages_inspected:555,
      pdf_content_originally_created_2019:true,
      last_modified_in_2025_does_not_prove_model_year:true,
      source_manual_includes_Egypt_in_Middle_East:true,
      owner_manual_1_6_MPI_normal_and_severe_service_sections_verified:true,
      normal_and_severe_require_separate_driver_classification:true,
      automatic_transmission_inspection_not_the_same_as_replacement:true,
      coolant_document_discrepancy_still_unresolved:true,
      exact_2025_Egypt_CKD_engine_gearbox_owner_manual_fitment:false,
      approved_service_schedule:false,
      customer_reminders_enabled:false,
      original_PDF_or_service_interval_table_embedded_in_preview:false,
      release_status:'RESEARCH_ONLY__SOURCE_TEXT_VERIFIED__EXACT_VARIANT_UNAPPROVED'
    }
  };
}

function readCurrent() {
  const read = filename => JSON.parse(fs.readFileSync(path.join(ROOT, filename), 'utf8'));
  const roster = read(SOURCE_FILES.roster), scorecard = read(SOURCE_FILES.scorecard), rules = read(SOURCE_FILES.rules);
  const preview = produceReviewCatalog(roster, scorecard, rules);
  const withGuides = attachManufacturerGuideWarnings(preview, read('egypt-renault-manual-edition-gates-batch29.json'));
  const withChery = attachCheryDocumentConflictWarnings(withGuides, read('egypt-chery-arrizo6gt-document-conflict-batch30.json'), roster, rules);
  const candidate=read('egypt-hyundai-elantra-owner-manual-cbu-ckd-batch31.json');
  const withCandidate=attachHyundaiManualCandidateWarning(withChery, candidate, roster,
    read('egypt-hyundai-ad-fl-2025-powertrain-evidence-batch27.json'),
    read('egypt-hyundai-elantra-ad-fl-2025-evidence.json'));
  return attachVerifiedRegionalHyundaiManualResearch(withCandidate, read('egypt-hyundai-elantra-ad-actual-owner-manual-batch32.json'), roster, candidate);
}

if (require.main === module) {
  const preview = readCurrent();
  if (process.argv.includes('--json')) process.stdout.write(JSON.stringify(preview, null, 2) + '\n');
  else process.stdout.write(JSON.stringify({ schema: preview.schema, release_status: preview.release_status, summary: preview.summary, guide_edition_review_summary: { reviewed_models: preview.manual_edition_review.reviewed_model_names, older_links_to_review: preview.manual_edition_review.older_guide_links_requiring_review }, chery_timetable_review_summary: { conflicting_visit_months: preview.manufacturer_timetable_conflict_review.shared_odometer_visit_mismatches, approved_for_reminders: false }, hyundai_manual_review_summary: { candidates_pending_content_inspection: 0, inspected_source_pdf_pages: 555, exact_2025_egypt_CKD_owner_manual_matches: 0, approved_for_reminders: false } }, null, 2) + '\n');
}

module.exports = Object.freeze({ produceReviewCatalog, readCurrent, validateEvidenceUrl, attachManufacturerGuideWarnings, attachCheryDocumentConflictWarnings, attachHyundaiManualCandidateWarning, attachVerifiedRegionalHyundaiManualResearch });
