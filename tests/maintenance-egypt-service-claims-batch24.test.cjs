'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const data = require('../data/maintenance-research/egypt-official-service-claim-gates-batch24.json');

const byId = Object.fromEntries(data.observations.map(record => [record.id, record]));

test('batch24 has complete, unique, official Egyptian source attribution', () => {
  assert.equal(data.schema, 'egypt-official-service-claims-batch24/1');
  assert.deepEqual(data.research_scope.model_years, [2025, 2026]);
  assert.equal(data.observations.length, 4);
  assert.equal(Object.keys(byId).length, 4);
  assert.deepEqual([...new Set(data.observations.map(row => row.make))].sort(), ['MG', 'Nissan', 'Toyota']);
  const approvedHosts = new Map([
    ['Toyota', 'toyota.com.eg'],
    ['MG', 'www.mgmotor.com.eg'],
    ['Nissan', 'en.nissan.com.eg']
  ]);
  for (const row of data.observations) {
    assert.ok(row.id.startsWith('eg-b24-'));
    assert.equal(typeof row.document_kind, 'string');
    const source = new URL(row.source_url);
    assert.equal(source.protocol, 'https:');
    assert.equal(source.host, approvedHosts.get(row.make));
    assert.equal(source.username, '');
    assert.equal(source.password, '');
    assert.equal(source.hash, '');
    assert.equal(row.model_year, null);
    assert.equal(row.model_year_verified, false);
    assert.equal(row.owner_manual_exact_match, false);
    assert.equal(row.periodic_replacement_table_verified, false);
    assert.equal(row.approved_for_reminders, false);
    assert.ok(row.scope_note.length > 20);
  }
});

test('an initial service visit must not be reclassified as a part replacement interval', () => {
  const toyota = byId['eg-b24-toyota-warranty-first-service'];
  const mg = byId['eg-b24-mg-faq-first-service'];
  assert.equal(toyota.claim_kind, 'first_service_visit_guidance');
  assert.equal(toyota.claim.first_service_km, 1000);
  assert.equal(mg.claim_kind, 'first_service_visit_guidance');
  assert.equal(mg.claim.first_service_km, 10000);
  assert.equal(mg.claim.first_service_months, 6);
  assert.equal(mg.claim.whichever_comes_first, true);
  for (const row of [toyota, mg]) {
    assert.equal(row.model, null);
    assert.equal(row.periodic_replacement_table_verified, false);
  }
});

test('price selector and prepaid coverage are never automatic maintenance schedules', () => {
  const selector = byId['eg-b24-toyota-price-selector'];
  const nissan = byId['eg-b24-nissan-xtrail-prepaid'];
  assert.equal(selector.claim_kind, 'service_price_lookup_not_schedule');
  assert.deepEqual(selector.claim.selector_inputs, ['model', 'year', 'kilometers']);
  assert.equal(nissan.claim_kind, 'prepaid_coverage_window_not_service_interval');
  assert.equal(nissan.claim.coverage_km, 100000);
  assert.equal(nissan.claim.coverage_years, 5);
  assert.equal(nissan.claim.whichever_comes_first, true);
  assert.equal(selector.periodic_replacement_table_verified, false);
  assert.equal(nissan.periodic_replacement_table_verified, false);
});

test('batch24 may never enable an Egyptian MY2025/2026 reminder or restore retired road journal', () => {
  assert.equal(data.summary.additional_approved_replacement_intervals, 0);
  assert.equal(data.summary.exact_vehicle_owner_manual_schedule_matches, 0);
  assert.equal(data.summary.reminders_enabled, 0);
  assert.equal(data.policy.research_only, true);
  assert.equal(data.policy.never_use_as_replacement_interval, true);
  assert.equal(data.policy.no_revival_of_retired_road_journal, true);
  const serialized = JSON.stringify(data);
  assert.equal(serialized.includes('roadReportJournal:'), false);
  assert.equal(serialized.includes('road-reports/'), false);
});
