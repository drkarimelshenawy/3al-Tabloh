'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const batch24 = require('../data/maintenance-research/egypt-official-service-claim-gates-batch24.json');
const index = require('../data/maintenance-research/egypt-maintenance-rule-index-v1.json');
const batch23 = require('../data/maintenance-research/egypt-toyota-nissan-variants-batch23.json');

test('batch24 service claims are kept separate from maintenance rule index', () => {
  assert.equal(index.summary.approved_for_reminders, 0);
  assert.equal(batch24.summary.additional_approved_replacement_intervals, 0);
  assert.equal(batch24.summary.reminders_enabled, 0);
  assert.equal(batch24.policy.never_use_as_replacement_interval, true);
  assert.ok(index.sources.every(source => !JSON.stringify(source).includes('batch24')));
  for (const record of batch24.observations) {
    assert.equal(record.approved_for_reminders, false);
    assert.equal(record.periodic_replacement_table_verified, false);
    for (const forbidden of ['oil_change_interval_km','filter_change_interval_km','replacement_interval_km','approved_for_user_notifications']) {
      assert.equal(Object.hasOwn(record, forbidden), false);
      assert.equal(Object.hasOwn(record.claim, forbidden), false);
    }
  }
});

test('Nissan X-Trail coverage matches previously reviewed package and remains a benefit, not an interval', () => {
  const page = 'https://en.nissan.com.eg/owners/prepaid-maintenance.html';
  assert.ok(batch23.extra_source_assessments.some(source => source.url === page && source.approved_schedule_found === false));
  const observation = batch24.observations.find(row => row.id === 'eg-b24-nissan-xtrail-prepaid');
  assert.equal(observation.source_url, page);
  assert.equal(observation.claim_kind, 'prepaid_coverage_window_not_service_interval');
  assert.equal(observation.model_year, null);
});
