'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const evidence = require('../data/maintenance-research/egypt-hyundai-ad-fl-2025-powertrain-evidence-batch27.json');
const previous = require('../data/maintenance-research/egypt-hyundai-elantra-ad-fl-2025-evidence.json');
const roster = require('../data/maintenance-research/egypt-official-showroom-master-v2.json');

const source = role => evidence.evidence.find(entry => entry.role === role);

test('MY2025 market listing and 1.6 MPI 6SP-AT official brochure stay independently attributed', () => {
  assert.equal(evidence.scope.model_year, 2025);
  assert.equal(evidence.scope.market, 'EG');
  assert.equal(evidence.evidence.length, 4);
  const listing = source('official_egypt_model_year_listing');
  const brochure = source('official_egypt_powertrain_brochure');
  assert.match(listing.model_year_claim, /2025/);
  assert.equal(brochure.engine_family_label, '1.6 MPI');
  assert.equal(brochure.transmission_type, '6SP-AT');
  assert.equal(brochure.visually_reviewed_page_1_based, 4);
  assert.equal(brochure.explicit_2025_model_year_on_this_brochure, false);
  assert.equal(brochure.exact_engine_code, null);
  assert.equal(brochure.exact_transmission_code, null);
  assert.notEqual(listing.url, brochure.url);
  for (const entry of evidence.evidence) {
    const u = new URL(entry.url);
    assert.equal(u.protocol, 'https:');
    assert.equal(u.hostname, 'hyundai-egypt.net');
    assert.equal(u.username, '');
    assert.equal(u.password, '');
  }
});

test('existing AD FL generation schedule remains an unapproved 2025 fitment candidate', () => {
  const schedule = source('official_egypt_generation_schedule');
  assert.equal(schedule.url, previous.official_egypt_schedule.alternate_same_generation_url);
  assert.deepEqual(schedule.visually_reviewed_pages_1_based, [1,2]);
  assert.equal(schedule.explicit_2025_model_year_on_this_pdf, false);
  assert.equal(previous.counts.candidate_rules, 9);
  assert.equal(previous.schedule_rules.length, 9);
  assert.equal(previous.counts.approved_rules, 0);
  assert.ok(previous.schedule_rules.every(rule => rule.approved_for_reminders === false));
  assert.equal(evidence.summary.previous_candidate_rules_preserved, 9);
  const elantra = roster.records.find(row => row.make === 'Hyundai' && row.model.includes('Elantra AD'));
  assert.ok(elantra);
  assert.equal(elantra.approved_for_reminders, false);
});

test('warranty booklet is not reclassified as owner manual or MY2025 maintenance schedule', () => {
  const warranty = source('official_egypt_warranty_booklet');
  assert.equal(warranty.owner_manual, false);
  assert.equal(warranty.schedule, false);
  assert.equal(warranty.publication_or_filename_year_not_model_year, true);
  assert.equal(evidence.verified_facts.owner_manual_MY2025_exact_found, false);
  assert.equal(evidence.blocking_gates.exact_engine_code, 'pending');
  assert.equal(evidence.blocking_gates.exact_gearbox_code, 'pending');
  assert.equal(evidence.blocking_gates.schedule_revision_applicable_to_MY2025, 'pending');
});

test('extra brochure evidence cannot trigger any new rule, notification or restored pothole module', () => {
  assert.equal(evidence.summary.new_approved_schedule_variants, 0);
  assert.equal(evidence.summary.new_reminders, 0);
  assert.equal(evidence.approved_for_reminders, false);
  assert.equal(evidence.release_channel, 'research_only');
  const contents = JSON.stringify(evidence);
  assert.equal(contents.includes('roadReportJournal:'), false);
  assert.equal(contents.includes('road-reports/'), false);
});
