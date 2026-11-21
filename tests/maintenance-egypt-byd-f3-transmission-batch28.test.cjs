'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const batch = require('../data/maintenance-research/egypt-byd-f3-transmission-fitment-batch28.json');
const roster = require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
const previous = require('../data/maintenance-research/egypt-gap-closures-batch16.json');
const ruleIndex = require('../data/maintenance-research/egypt-maintenance-rule-index-v1.json');

const byId = (rows, id) => rows.find(row => row.id === id);

test('F3 model year claim is separate from 2025 grade and older brochure claims', () => {
  const car = roster.records.find(row => row.id === batch.model_record_id);
  assert.ok(car);
  assert.equal(car.make, 'BYD');
  assert.equal(car.model, 'F3');
  assert.equal(car.model_year, 2025);
  assert.equal(batch.model_year_as_stated_on_egypt_product_page, 2025);
  assert.equal(batch.trim_candidates.length, 2);
  const modelEvidence = byId(batch.evidence, 'eg-b28-byd-f3-model-my2025');
  assert.equal(modelEvidence.kind, 'official_Egypt_product_listing');
  const brochure = byId(batch.evidence, 'eg-b28-byd-f3-sales-brochure');
  assert.equal(brochure.document_owner_manual, false);
  assert.equal(brochure.document_model_year, null);
  assert.equal(brochure.visually_inspected_pdf_page_zero_based, 2);
  assert.equal(brochure.observed_engine_code, 'BYD473QE');
  assert.equal(brochure.observed_displacement_cc, 1497);
  for (const trim of batch.trim_candidates) {
    assert.equal(trim.grade_MY2025_explicitly_confirmed, false);
    assert.equal(trim.engine_code_MY2025_grade_match, false);
    assert.equal(trim.manufacturer_owner_manual_MY2025_exact, false);
    assert.equal(trim.exact_MY2025_maintenance_fitment, false);
  }
});

test('F3 M/T and A/T CVT are distinct grades and CVT has no asserted physical gear count', () => {
  const manual = byId(batch.trim_candidates, 'eg-b28-byd-f3-gl-i-mt');
  const auto = byId(batch.trim_candidates, 'eg-b28-byd-f3-glx-i-cvt');
  assert.ok(manual && auto);
  assert.equal(manual.official_grade_list_transmission, 'manual');
  assert.equal(manual.official_grade_list_gears, 5);
  assert.equal(auto.official_grade_list_transmission, 'CVT');
  assert.equal(auto.official_grade_list_gears, null);
  assert.match(auto.brochure_ambiguous_transmission_text, /6 AT \(CVT\)/);
  assert.equal(manual.maintenance_section, 'F3-L3 manual');
  assert.equal(auto.maintenance_section, 'F3-L3 automatic');
  assert.notEqual(manual.maintenance_section, auto.maintenance_section);
  assert.ok(batch.explicit_conflicts.some(c => c.id === 'eg-b28-gearbox-brochure-ambiguity'));
});

test('real manufacturer schedules disagree on manual versus CVT gearbox oil milestones', () => {
  const manual = byId(batch.witnessed_maintenance_milestones, 'eg-b28-f3-mt-oil-gearbox');
  const auto = byId(batch.witnessed_maintenance_milestones, 'eg-b28-f3-auto-oil-gearbox');
  assert.equal(manual.at_odometer_km, 40000);
  assert.equal(manual.service_item, 'manual_transmission_fluid');
  assert.equal(manual.section, 'F3-L3 manual');
  assert.equal(auto.at_odometer_km, 50000);
  assert.equal(auto.service_item, 'automatic_transmission_fluid');
  assert.equal(auto.section, 'F3-L3 automatic');
  assert.equal(manual.exact_MY2025_approved, false);
  assert.equal(auto.exact_MY2025_approved, false);

  const prevManual = byId(previous.candidate_maintenance_rules, 'eg-b16-byd-f3-manual-transmission-oil');
  const prevAuto = byId(previous.candidate_maintenance_rules, 'eg-b16-byd-f3-automatic-transmission-oil');
  assert.ok(prevManual.interval.events_km.includes(40000));
  assert.ok(prevAuto.interval.events_km.includes(50000));
  assert.equal(prevManual.transmission_variant, 'manual_only');
  assert.equal(prevAuto.transmission_variant, 'automatic_only');
  assert.equal(prevManual.approved_for_reminders, false);
  assert.equal(prevAuto.approved_for_reminders, false);
});

test('existing F3/L3 mixed schedule and out-of-scope L3 cannot authorize 2025 F3 reminders', () => {
  const evidence = byId(batch.evidence, 'eg-b28-byd-f3-maintenance-html');
  assert.deepEqual(evidence.two_distinct_sections, ['F3-L3 manual', 'F3-L3 automatic']);
  assert.equal(evidence.document_model_year, null);
  assert.equal(evidence.document_owner_manual, false);
  assert.equal(batch.explicitly_out_of_scope[0].observed_model_year, 2023);
  assert.equal(batch.summary.new_verified_model_years, 0);
  assert.equal(batch.summary.exact_owner_manual_MY2025_matches, 0);
  assert.equal(batch.summary.approved_schedules, 0);
  assert.equal(batch.summary.reminders_enabled, 0);
  assert.ok(batch.trim_candidates.every(x => !x.approved_for_reminders));
  assert.ok(batch.witnessed_maintenance_milestones.every(x => !x.exact_MY2025_approved));
});

test('official evidence is bounded to original links, never redistributes PDF or enables retired journal', () => {
  const domain = 'bydegypt.com';
  for (const e of batch.evidence) {
    const u = new URL(e.source_url);
    assert.equal(u.protocol, 'https:');
    assert.equal(u.hostname, domain);
    assert.equal(u.username, '');
    assert.equal(u.password, '');
  }
  assert.equal(batch.policy.research_only, true);
  assert.equal(batch.policy.no_cross_transmission_schedule, true);
  assert.equal(batch.policy.no_automatic_reminders, true);
  assert.equal(batch.policy.no_pdf_redistribution, true);
  assert.equal(batch.policy.no_road_reports_revival, true);
  assert.equal(ruleIndex.summary.approved_for_reminders, 0);
  const text = JSON.stringify(batch);
  assert.equal(text.includes('roadReportJournal:'), false);
  assert.equal(text.includes('road-reports/'), false);
});
