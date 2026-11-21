'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const { produceReviewCatalog, readCurrent } = require('../scripts/maintenance-research-review-export.cjs');
const roster = require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
const scorecard = require('../data/maintenance-research/egypt-market-coverage-scorecard-v1.json');
const rules = require('../data/maintenance-research/egypt-maintenance-rule-index-v1.json');

const fork = change => {
  const copies = [structuredClone(roster), structuredClone(scorecard), structuredClone(rules)];
  change(...copies);
  return copies;
};

test('review pack safely reconciles all Egyptian market model names and excludes automatic schedules', () => {
  const pack = readCurrent();
  assert.equal(pack.schema, 'egypt-maintenance-research-review/1');
  assert.equal(pack.release_status, 'RESEARCH_ONLY_NOT_FOR_CONSUMER_APP');
  assert.equal(pack.summary.makes, scorecard.egypt_official_sources_survey.distinct_brand_names);
  assert.equal(pack.summary.model_names, roster.records.length);
  assert.equal(pack.summary.with_2025_year_evidence, scorecard.egypt_official_sources_survey.year_evidence.MY2025);
  assert.equal(pack.summary.with_2026_year_evidence, scorecard.egypt_official_sources_survey.year_evidence.MY2026);
  assert.equal(pack.summary.year_null_or_outside_scope, scorecard.egypt_official_sources_survey.year_evidence.pending);
  assert.equal(pack.summary.separately_held_unapproved_research_rules, rules.rules.length);
  assert.equal(pack.summary.exact_vehicle_schedule_approvals, 0);
  assert.equal(pack.summary.automatic_reminders_enabled, 0);
  assert.equal(pack.policy.has_manufacturer_replacement_intervals, false);
  assert.equal(pack.policy.has_pdf_bytes, false);
  assert.equal(pack.policy.has_local_user_data, false);
  assert.equal(pack.policy.has_executable_app_code, false);
  assert.equal(pack.policy.import_into_live_app_allowed, false);
  assert.equal(pack.policy.reminder_activation_allowed, false);
});

test('whitelist removes unreviewed raw intervals, archived feature code and private vehicle data', () => {
  const pack = readCurrent();
  assert.equal(new Set(pack.models.map(x => x.id)).size, pack.models.length);
  const topKeys = ['id','make','model','market','observed_model_year','older_year_outside_current_scope',
    'model_year_in_research_scope','model_year_verified_for_exact_trim',
    'sold_new_in_current_year_independently_verified','candidate_links',
    'exact_owner_manual_egypt_model_year_powertrain_matched',
    'exact_maintenance_schedule_egypt_model_year_powertrain_matched',
    'approved_for_reminders','status'];
  for (const model of pack.models) {
    assert.deepEqual(Object.keys(model), topKeys);
    assert.equal(model.approved_for_reminders, false);
    assert.equal(model.status, 'RESEARCH_ONLY_NOT_PUBLICATION_APPROVED');
    assert.equal(model.sold_new_in_current_year_independently_verified, false);
    assert.equal(model.model_year_verified_for_exact_trim, false);
    assert.equal(model.exact_owner_manual_egypt_model_year_powertrain_matched, false);
    assert.equal(model.exact_maintenance_schedule_egypt_model_year_powertrain_matched, false);
    for (const v of Object.values(model.candidate_links)) {
      if (v !== null) assert.ok(v.startsWith('https://'));
    }
  }
  const serialized = JSON.stringify(pack);
  for (const forbidden of ['roadReportJournal:', 'road-reports/', '"interval":', '"vehicleId":',
      '"odometer":', '"password":', '"ciphertext":', '"access_token":']) {
    assert.equal(serialized.includes(forbidden), false, forbidden);
  }
});

test('research consumer preview clearly distinguishes old BYD L3 from MY2025 F3', () => {
  const pack = readCurrent();
  const f3 = pack.models.find(x => x.make === 'BYD' && x.model === 'F3');
  const l3 = pack.models.find(x => x.make === 'BYD' && x.model === 'L3');
  assert.ok(f3 && l3);
  assert.equal(f3.observed_model_year, 2025);
  assert.equal(f3.model_year_in_research_scope, true);
  assert.equal(f3.exact_maintenance_schedule_egypt_model_year_powertrain_matched, false);
  assert.equal(l3.observed_model_year, null);
  assert.equal(l3.older_year_outside_current_scope, 2023);
  assert.equal(l3.model_year_in_research_scope, false);
  assert.equal(l3.approved_for_reminders, false);
});

test('unsafe source URLs and unexpected data approvals fail closed before creating any preview', () => {
  assert.throws(() => produceReviewCatalog(...fork(rosterCopy => {
    rosterCopy.records[0].owner_manual_url = 'http://example.com/manual';
  })), /unsafe-url/);
  assert.throws(() => produceReviewCatalog(...fork(rosterCopy => {
    rosterCopy.records[0].official_market_listing_url = 'https://user:pass@example.com';
  })), /unsafe-url/);
  assert.throws(() => produceReviewCatalog(...fork(rosterCopy => {
    rosterCopy.records[0].approved_for_reminders = true;
  })), /integrity-gate/);
  assert.throws(() => produceReviewCatalog(...fork((r,s,index) => {
    index.rules[0].approved_for_reminders = true;
  })), /integrity-gate/);
});

test('repeated builds produce the same model order and never mutate research inputs', () => {
  const before = JSON.stringify([roster.records[0], rules.rules[0]]);
  const a = produceReviewCatalog(roster, scorecard, rules);
  const b = produceReviewCatalog(roster, scorecard, rules);
  assert.deepEqual(a, b);
  assert.equal(JSON.stringify([roster.records[0], rules.rules[0]]), before);
  const labels = a.models.map(r => [r.make, r.model, r.id].join('|'));
  assert.equal(new Set(labels).size, labels.length);
});
