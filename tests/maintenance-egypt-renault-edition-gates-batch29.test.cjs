'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const data = require('../data/maintenance-research/egypt-renault-manual-edition-gates-batch29.json');
const roster = require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
const index = require('../data/maintenance-research/egypt-maintenance-rule-index-v1.json');

const evidenceFor = model => data.records.find(row => row.model === model);
const rosterFor = model => roster.records.find(row => row.make === 'Renault' && row.model === model);
const isDate = date => /^20\d\d-(0[1-9]|1[012])-([012]\d|3[01])$/.test(date);

test('five source-linked Renault 2026 names exist already; no invented MY or reminder', () => {
  assert.equal(data.schema, 'egypt-renault-2026-official-manual-edition-evidence/1');
  assert.deepEqual(data.scope_model_years, [2025, 2026]);
  assert.equal(data.summary.existing_MY2026_model_names_reviewed, 5);
  assert.equal(data.records.length, 5);
  assert.equal(new Set(data.records.map(x => x.model)).size, 5);
  assert.deepEqual(data.records.map(x => x.model).sort(),
    ['Austral', 'Duster', 'Kardian', 'Megane', 'Taliant']);
  for (const row of data.records) {
    const old = rosterFor(row.model);
    assert.ok(old, row.model);
    assert.equal(old.id, row.id);
    assert.equal(old.model_year, 2026);
    assert.equal(old.market, 'EG');
    assert.equal(old.approved_for_reminders, false);
    assert.equal(row.model_year, 2026);
    assert.equal(row.market, 'EG');
    assert.equal(row.manufacturer_market_model_year_source,
      'https://renault.com.eg/brochures/brochures.html');
    assert.equal(row.exact_egypt_engine_gearbox_manual_match, false);
    assert.equal(row.exact_egypt_maintenance_schedule_match, false);
    assert.equal(row.approved_for_reminders, false);
    assert.equal(row.model_year_from_guide_dates_proven, false);
    assert.equal(row.separate_egypt_maintenance_plan_url, null);
    assert.ok(isDate(row.current_manual_edition.edition_start));
    assert.equal(row.current_manual_edition.edition_end, null);
    assert.equal(new URL(row.current_manual_edition.url).hostname, 'www.user-manual.renault.com');
    assert.ok(row.blocking_reason.length > 30);
  }
  assert.equal(data.summary.new_model_names, 0);
  assert.equal(data.summary.new_model_years, 0);
  assert.equal(data.summary.exact_component_maintenance_schedules_verified, 0);
  assert.equal(data.summary.new_approved_reminder_rules, 0);
  assert.equal(index.summary.approved_for_reminders, 0);
});

test('manufacturer manual edition dates are not MY labels or Egypt VIN fitment evidence', () => {
  for (const row of data.records) {
    for (const edition of [row.current_manual_edition, ...row.earlier_manual_editions]) {
      assert.ok(isDate(edition.edition_start));
      if (edition.edition_end) {
        assert.ok(isDate(edition.edition_end));
        assert.ok(edition.edition_start <= edition.edition_end);
        assert.ok(edition.edition_end < row.current_manual_edition.edition_start);
      }
      const u = new URL(edition.url);
      assert.equal(u.protocol, 'https:');
      assert.equal(u.hostname, 'www.user-manual.renault.com');
      assert.equal(u.username, '');
      assert.equal(u.password, '');
    }
  }
});

test('Duster two 2026 editions and old engine page never silently bind to Egypt 1.3 turbo 7AT', () => {
  const x = evidenceFor('Duster');
  assert.equal(x.earlier_manual_editions.length, 1);
  assert.equal(x.earlier_manual_editions[0].edition_start, '2026-04-01');
  assert.equal(x.earlier_manual_editions[0].edition_end, '2026-10-25');
  assert.equal(x.current_manual_edition.edition_start, '2026-10-26');
  assert.equal(x.egypt_powertrain_claim.includes('1.3-litre turbo'), true);
  assert.equal(x.egypt_powertrain_claim.includes('seven-speed automatic'), true);
  assert.ok(x.legacy_page_guard.includes('/ar/cars/duster/index.html'));
  const old = rosterFor('Duster');
  assert.equal(old.egypt_2026_generation_guard.same_exact_Egypt_powertrain_manual_fitment_verified, false);
  assert.equal(x.exact_egypt_engine_gearbox_manual_match, false);
});

test('Austral current research roster contains old edition: record both and fail closed', () => {
  const x = evidenceFor('Austral');
  const older = x.earlier_manual_editions[0];
  assert.equal(older.url, rosterFor('Austral').owner_manual_url);
  assert.equal(older.edition_end, '2026-01-11');
  assert.equal(x.current_manual_edition.edition_start, '2026-07-13');
  assert.equal(x.previous_roster_guide_is_outdated_for_newer_edition, true);
  assert.notEqual(older.url, x.current_manual_edition.url);
  assert.ok(x.current_manual_edition.url.includes('/renault-austral-2/alsyant'));
  assert.equal(x.exact_egypt_maintenance_schedule_match, false);
});

test('Kardian onboard example is not a maintenance replacement table or automatic schedule', () => {
  const x = evidenceFor('Kardian');
  assert.equal(x.current_manual_edition.edition_start, '2026-07-21');
  assert.equal(x.example_service_counter_km, 30000);
  assert.equal(x.example_service_counter_months, 12);
  assert.equal(x.example_is_approved_oil_interval, false);
  assert.ok(x.official_separate_service_reference.includes('/running'));
  assert.equal(x.separate_egypt_maintenance_plan_url, null);
  assert.equal(data.guards.service_counter_examples_are_not_scheduled_replacement_rules, true);
});

test('Megane and Taliant official edition start dates do not create component rules', () => {
  assert.equal(evidenceFor('Megane').current_manual_edition.edition_start, '2026-11-04');
  assert.equal(evidenceFor('Taliant').current_manual_edition.edition_start, '2026-05-26');
  assert.equal(data.guards.manual_publication_date_is_not_vehicle_model_year, true);
  assert.equal(data.guards.owner_guide_maintenance_advice_not_automatically_interval_table, true);
  assert.equal(data.guards.legacy_road_reports_must_not_be_imported, true);
  assert.equal(JSON.stringify(data).includes('roadReportJournal:'), false);
  assert.equal(JSON.stringify(data).includes('road-reports/'), false);
});
