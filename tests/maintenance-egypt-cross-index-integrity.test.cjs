'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { auditResearchDatabase, auditCurrentFiles } = require('../scripts/maintenance-db-integrity.cjs');
const roster = require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
const score = require('../data/maintenance-research/egypt-market-coverage-scorecard-v1.json');
const rules = require('../data/maintenance-research/egypt-maintenance-rule-index-v1.json');

function check(change) {
  const items = [structuredClone(roster), structuredClone(score), structuredClone(rules)];
  change(...items);
  return auditResearchDatabase(...items);
}
function rejects(change, code) {
  const result = check(change);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some(issue => issue.startsWith(code)), JSON.stringify(result.errors));
}

test('current Egyptian inventory, scorecard and all research rules reconcile without writes', () => {
  const result = auditCurrentFiles();
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  assert.equal(result.stats.brands, score.brand_breakdown.length);
  assert.equal(result.stats.models, roster.records.length);
  assert.equal(result.stats.year2025, score.egypt_official_sources_survey.year_evidence.MY2025);
  assert.equal(result.stats.year2026, score.egypt_official_sources_survey.year_evidence.MY2026);
  assert.equal(result.stats.yearUnverifiedOrOutOfScope, score.egypt_official_sources_survey.year_evidence.pending);
  assert.equal(result.stats.manuals, roster.summary.owner_manual_or_portal_links);
  assert.equal(result.stats.schedules, roster.summary.maintenance_document_links_model_name_level);
  assert.equal(result.stats.bothDocumentTypes, score.egypt_official_sources_survey.document_link_status.both_links);
  assert.equal(result.stats.researchRules, rules.rules.length);
  assert.equal(result.stats.approvedVehicleSchedules, 0);
});

test('year claims cannot silently inflate roster or scorecard', () => {
  rejects(r => { r.records[0].model_year = r.records[0].model_year === 2025 ? 2026 : 2025; }, 'roster-year-subtotals');
  rejects(r => { r.records[0].model_year = 2027; }, 'out-of-scope-year');
  rejects((r,s) => { s.egypt_official_sources_survey.year_evidence.MY2026++; }, 'scorecard-year-subtotals');
});

test('duplicate models and forged brand summaries are rejected', () => {
  rejects(r => { r.records[1].id = r.records[0].id; }, 'duplicate-id');
  rejects(r => { r.records[1].model = r.records[0].model; r.records[1].make = r.records[0].make; },
          'duplicate-make-model');
  rejects((r,s) => { s.brand_breakdown[0].model_names++; }, 'brand-model-count');
  rejects((r,s) => { s.brand_breakdown.push(structuredClone(s.brand_breakdown[0])); },
          'duplicate-scorecard-brand');
});

test('manual and schedule links cannot be overstated as matched documents', () => {
  rejects((r,s) => { s.egypt_official_sources_survey.document_link_status.both_links++; },
          'scorecard-document-buckets');
  rejects(r => { r.records[0].maintenance_schedule_url = r.records[0].maintenance_schedule_url ? null : 'https://example.org/fake.pdf'; },
          'roster-schedule-links');
});

test('research rules must preserve source counts and operation taxonomy', () => {
  rejects((r,s,i) => { i.sources[0].count++; }, 'rule-source-count');
  rejects((r,s,i) => { i.rules[1].id = i.rules[0].id; }, 'duplicate-rule-id');
  rejects((r,s,i) => { i.rules[0].operation = 'guess'; }, 'unsupported-operation');
  rejects((r,s,i) => { i.rules[0].source_data_path = 'data/maintenance-research/unknown.json'; },
          'unindexed-rule-source');
});

test('nothing may auto-approve an unverified car or interval', () => {
  rejects(r => { r.records[0].approved_for_reminders = true; }, 'unverified-vehicle-approval');
  rejects((r,s,i) => { i.rules[0].approved_for_reminders = true; }, 'unverified-rule-approval');
  rejects((r,s,i) => { i.rules[0].engine_transmission_fuel_condition_fitment = 'APPROVED'; },
          'unverified-rule-fitment');
});

test('cancelled pothole journal cannot sneak through imported research rows', () => {
  rejects(r => { r.records[0].roadReportJournal = 'roadReportJournal:vehicle-one'; },
          'retired-module-content');
  rejects((r,s,i) => { i.rules[0].metadata = 'road-reports/index.html'; },
          'retired-module-in-rules');
});
