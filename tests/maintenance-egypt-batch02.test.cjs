'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const source = require('../data/maintenance-research/egypt-official-batch02.json');
const previous = require('../data/maintenance-research/rules-batch01.json');
const cars = require('../assets/car-catalog.json');

test('maintenance research batch: complete 1713-row coverage inventory', () => {
  assert.equal(cars.length, 88);
  assert.equal(cars.reduce((n, brand) => n + brand.models.length, 0), 1713);
  assert.equal(source.documents.length, 37);
  assert.equal(source.candidate_rules.length, 21);
  assert.equal(previous.rules.length, 56);
});

test('maintenance source URLs are official, unique, and not redistributed', () => {
  const ids = new Set();
  for (const doc of source.documents) {
    assert.equal(ids.has(doc.id), false);
    ids.add(doc.id);
    assert.match(doc.url, /^https:\/\/(?:www\.)?(?:chery-eg\.com|hyundai-egypt\.net)\//);
    assert.equal(doc.pdf_embedded, false);
    assert.equal(doc.release_status, 'unmatched_do_not_use_for_reminders');
  }
});

test('candidate intervals are strictly typed and disabled pending exact fitment', () => {
  assert.equal(source.approved_for_automatic_reminders, 0);
  const docIds = new Set(source.documents.map(d => d.id));
  const ids = new Set();
  for (const rule of source.candidate_rules) {
    assert.equal(ids.has(rule.id), false);
    ids.add(rule.id);
    assert.ok(docIds.has(rule.document_id));
    assert.equal(rule.approved_for_automatic_reminders, false);
    assert.equal(rule.fitment, 'engine_year_transmission_VIN_review_pending');
    assert.ok(['replace', 'rotate'].includes(rule.action));
    assert.ok(['normal', 'severe'].includes(rule.usage));
    assert.ok(['recurring', 'first_then_recurring'].includes(rule.schedule.mode));
    const numeric = ['km', 'months', 'first_km', 'first_months', 'next_km', 'next_months'];
    for (const key of numeric) {
      const value = rule.schedule[key];
      assert.ok(value === undefined || value === null || (Number.isSafeInteger(value) && value > 0));
    }
  }
});

test('EV coolant and severe-use intervals stay distinct', () => {
  const byId = new Map(source.candidate_rules.map(r => [r.id, r]));
  assert.equal(byId.get('tucson-severe-oil').schedule.km, 5000);
  assert.equal(byId.get('tucson-nx4-oil').schedule.km, 10000);
  assert.equal(byId.get('ioniq6-ev-coolant').schedule.first_km, 195000);
  assert.equal(byId.get('ioniq6-ev-coolant').schedule.next_months, 24);
  assert.equal(byId.get('ioniq6-tire-rotation').action, 'rotate');
});
