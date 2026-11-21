'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const file = path.join(root, 'data/maintenance-research/rules-batch01.json');
const index = path.join(root, 'data/maintenance-research/source-index-v1.json');
const db = JSON.parse(fs.readFileSync(file, 'utf8'));
const sources = JSON.parse(fs.readFileSync(index, 'utf8'));

test('research maintenance batch has unique IDs and official links only', () => {
  assert.equal(db.rules.length, 56);
  assert.equal(sources.sources.length, 23);
  assert.equal(new Set(db.rules.map(x => x.id)).size, db.rules.length);
  for (const r of db.rules) {
    assert.match(r.source_url, /^https:\/\//);
    assert.equal(r.auto_reminder_enabled, false);
    assert.equal(r.applicability_status, 'year_engine_transmission_confirmation_required');
    assert.equal(r.operation, 'replace');
    for (const key of ['distance_km', 'months']) {
      const n = r.interval[key];
      assert.ok(n === null || (Number.isSafeInteger(n) && n > 0), r.id);
    }
    assert.ok(r.interval.distance_km || r.interval.months || r.status === 'informational_only', r.id);
  }
});

test('research only: no official manuals are embedded or promoted as matched', () => {
  assert.equal(db.status, 'research_only_all_fitments_pending');
  assert.ok(sources.sources.every(x => x.fitment_approved === false));
  assert.ok(sources.sources.every(x => x.local_pdf_embedded !== true));
  assert.equal(sources.policy.automatic_reminders_disabled_until_exact_fitment, true);
});

test('Chery Egypt gearboxes stay distinct and the first service remains unresolved', () => {
  const tr = db.rules.filter(x => x.vehicle_profile_id === 'chery-eg-tiggo-4-pro' && x.service_item === 'transmission_fluid');
  assert.equal(tr.length, 2);
  assert.ok(tr.some(x => /CVT/.test(x.evidence_note || '')));
  assert.ok(tr.some(x => /DCT/.test(x.evidence_note || '')));
  assert.ok(db.notes.some(x => /first service/.test(x)));
});
