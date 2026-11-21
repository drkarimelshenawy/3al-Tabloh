'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const data = require('../data/maintenance-research/egypt-byd-f3-transmission-fitment-batch28.json');

test('batch28 grade CSV matches vetted research JSON without inventing model-year fitment', () => {
  const file = path.join(__dirname, '..', 'data/maintenance-research/egypt-byd-f3-transmission-fitment-batch28.csv');
  const content = fs.readFileSync(file, 'utf8').trimEnd().split(/\r?\n/);
  assert.equal(content.length, data.trim_candidates.length + 1);
  const headers = content[0].split(',');
  const rows = content.slice(1).map(line => Object.fromEntries(
    line.split(',').map((cell,index) => [headers[index],cell])
  ));
  assert.equal(new Set(rows.map(row => row.id)).size, 2);
  for (const row of rows) {
    const original = data.trim_candidates.find(candidate => candidate.id === row.id);
    assert.ok(original, row.id);
    assert.equal(row.make, original.make);
    assert.equal(row.model, original.model);
    assert.equal(row.grade, original.grade);
    assert.equal(row.model_year_listed_for_model, String(data.model_year_as_stated_on_egypt_product_page));
    assert.equal(row.gearbox_type, original.official_grade_list_transmission);
    assert.equal(row.gear_count_confirmed, original.official_grade_list_gears === null ? '' : String(original.official_grade_list_gears));
    assert.equal(row.engine_code_from_older_brochure_candidate, original.engine_code_from_older_brochure_candidate);
    assert.equal(row.official_schedule_section, original.maintenance_section);
    assert.equal(row.grade_MY2025_explicitly_confirmed, 'false');
    assert.equal(row.exact_MY2025_maintenance_fitment, 'false');
    assert.equal(row.approved_for_reminders, 'false');
    assert.equal(row.grade_source_url, data.grade_evidence_url);
    assert.equal(row.maintenance_source_url, data.maintenance_url);
  }
});

test('batch28 keeps exact transmission evidence pending and does not inflate base market figures', () => {
  assert.equal(data.summary.new_market_model_names, 0);
  assert.equal(data.summary.new_verified_model_years, 0);
  assert.equal(data.summary.grade_candidates_reviewed, 2);
  assert.equal(data.summary.exact_owner_manual_MY2025_matches, 0);
  assert.equal(data.summary.approved_schedules, 0);
  assert.equal(data.summary.reminders_enabled, 0);
  assert.equal(data.explicitly_out_of_scope[0].observed_model_year, 2023);
  assert.equal(data.trim_candidates.some(x => x.official_grade_list_transmission === 'CVT'), true);
  assert.equal(data.trim_candidates.some(x => x.official_grade_list_transmission === 'manual'), true);
});
