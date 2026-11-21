'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readCurrent, produceReviewCatalog, attachManufacturerGuideWarnings } =
  require('../scripts/maintenance-research-review-export.cjs');
const roster = require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
const scorecard = require('../data/maintenance-research/egypt-market-coverage-scorecard-v1.json');
const index = require('../data/maintenance-research/egypt-maintenance-rule-index-v1.json');
const evidence = require('../data/maintenance-research/egypt-renault-manual-edition-gates-batch29.json');

const baseline = () => produceReviewCatalog(roster,scorecard,index);
const modified = transform => { const copy = structuredClone(evidence); transform(copy); return copy; };

test('review artifact makes older Austral manual URL conspicuously review-required', () => {
  const pack = readCurrent();
  assert.equal(pack.release_status, 'RESEARCH_ONLY_NOT_FOR_CONSUMER_APP');
  assert.equal(pack.manual_edition_review.review_only, true);
  assert.equal(pack.manual_edition_review.reviewed_model_names, 5);
  assert.equal(pack.manual_edition_review.older_guide_links_requiring_review, 1);
  const austral = pack.manual_edition_review.items.find(x => x.model === 'Austral');
  assert.ok(austral);
  assert.equal(austral.stored_link_to_older_edition, true);
  assert.equal(austral.review_status, 'OLDER_EDITION_LINK_REQUIRES_REVIEW');
  assert.ok(austral.stored_guide_candidate.endsWith('/en/content/renault-austral'));
  assert.ok(austral.current_manufacturer_guide_candidate.endsWith('/ar/content/renault-austral-2/alsyant'));
  assert.notEqual(austral.current_manufacturer_guide_candidate, austral.stored_guide_candidate);
  const model = pack.models.find(x => x.id === austral.id);
  assert.equal(model.candidate_links.owner_manual_or_selector, austral.stored_guide_candidate,
    'Historical source remains unchanged until separate exact-fitment review');
  assert.equal(model.approved_for_reminders,false);
});

test('five official 2026 Renault guides are candidates only, never approved parts intervals', () => {
  const pack = readCurrent();
  assert.equal(pack.manual_edition_review.items.length, 5);
  assert.equal(pack.manual_edition_review.manufacturer_guide_is_not_egypt_VIN_fitment_proof, true);
  assert.equal(pack.manual_edition_review.document_is_not_an_approved_parts_schedule, true);
  const duster = pack.manual_edition_review.items.find(x => x.model === 'Duster');
  assert.equal(duster.current_guide_edition_start, '2026-10-26');
  assert.equal(duster.stored_link_to_older_edition,false);
  for(const row of pack.manual_edition_review.items){
    assert.equal(row.make,'Renault');
    assert.equal(row.exact_egypt_vehicle_manual_match,false);
    assert.equal(row.exact_egypt_component_service_schedule_match,false);
    assert.equal(row.approved_for_reminders,false);
    assert.ok(row.current_manufacturer_guide_candidate.startsWith('https://www.user-manual.renault.com/'));
  }
  assert.equal(pack.summary.automatic_reminders_enabled,0);
  assert.equal(JSON.stringify(pack).includes('roadReportJournal:'),false);
  assert.equal(JSON.stringify(pack).includes('road-reports/'),false);
});

test('manufacturer source evidence alterations cannot silently change approved fitment', () => {
  assert.throws(() => attachManufacturerGuideWarnings(baseline(),modified(x=>{
    x.records[0].approved_for_reminders=true;
  })), /unsupported-guide-fitment/);
  assert.throws(() => attachManufacturerGuideWarnings(baseline(),modified(x=>{
    x.records[0].current_manual_edition.url='https://user:pass@www.user-manual.renault.com/wrong';
  })), /unsafe-url/);
  assert.throws(() => attachManufacturerGuideWarnings(baseline(),modified(x=>{
    x.records[0].current_manual_edition.edition_start='garbled';
  })), /invalid-new-manufacturer-guide/);
  assert.throws(() => attachManufacturerGuideWarnings(baseline(),modified(x=>{
    x.records.find(r=>r.model==='Austral').earlier_manual_editions[0].edition_end='2027-01-01';
  })), /invalid-old-manufacturer-guide/);
});

test('stale-link detector fails closed if record identities or unresolved exceptions change', () => {
  assert.throws(() => attachManufacturerGuideWarnings(baseline(),modified(x=>{
    x.records[0].id='fake-vehicle';
  })), /unsupported-guide-fitment/);
  assert.throws(() => attachManufacturerGuideWarnings(baseline(),modified(x=>{
    const austral=x.records.find(r=>r.model==='Austral');
    austral.earlier_manual_editions=[];
  })), /guide-edition-exceptions-changed/);
  assert.throws(() => attachManufacturerGuideWarnings(baseline(),modified(x=>{
    x.records.push(structuredClone(x.records[0]));
  })), /invalid-manufacturer-guide-research/);
});

test('manufacturer guide warnings are deterministic and do not alter base research data', () => {
  const before = JSON.stringify([roster.records.find(r=>r.id==='eg-2026-renault-austral'),evidence]);
  assert.deepEqual(readCurrent().manual_edition_review, readCurrent().manual_edition_review);
  assert.equal(JSON.stringify([roster.records.find(r=>r.id==='eg-2026-renault-austral'),evidence]),before);
});
