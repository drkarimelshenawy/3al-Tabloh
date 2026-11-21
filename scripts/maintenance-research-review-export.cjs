'use strict';

/*
 * Strictly research-only, no-I/O transform that prepares safe, scoped review
 * metadata. No import path into the consumer PWA, no records or schedules
 * made ready for deployment, no browser DB or personal vehicle data.
 */
const fs = require('node:fs');
const path = require('node:path');
const { auditResearchDatabase } = require('./maintenance-db-integrity.cjs');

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

function readCurrent() {
  const read = filename => JSON.parse(fs.readFileSync(path.join(ROOT, filename), 'utf8'));
  return produceReviewCatalog(read(SOURCE_FILES.roster), read(SOURCE_FILES.scorecard), read(SOURCE_FILES.rules));
}

if (require.main === module) {
  const preview = readCurrent();
  if (process.argv.includes('--json')) process.stdout.write(JSON.stringify(preview, null, 2) + '\n');
  else process.stdout.write(JSON.stringify({ schema: preview.schema, release_status: preview.release_status, summary: preview.summary },null,2) + '\n');
}

module.exports = Object.freeze({ produceReviewCatalog, readCurrent, validateEvidenceUrl });
