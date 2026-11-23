'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const catalog = require('../assets/motorcycle-catalog.js');
const manifest = require('../assets/motorcycle-photo-provenance.json');
test('motorcycle photo provenance covers every catalog model exactly once', () => {
  assert.equal(manifest.schema_version, 1);
  const expected = new Set(catalog.models.map(m => m.id));
  const actual = manifest.entries.map(e => e.model_id);
  assert.equal(actual.length, expected.size);
  assert.equal(new Set(actual).size, actual.length);
  for (const id of actual) assert.ok(expected.has(id), 'unknown catalog model: ' + id);
});
test('no model photo can be accepted without a local file and rights evidence', () => {
  for (const entry of manifest.entries) {
    assert.ok(['PENDING', 'REVIEW', 'ACCEPTED'].includes(entry.status));
    if (entry.status !== 'ACCEPTED') continue;
    assert.equal(entry.model_match, 'VERIFIED');
    assert.equal(entry.year_match, 'VERIFIED');
    assert.equal(entry.redistribution, 'CLEARED');
    assert.ok(entry.source_page && /^https:\/\//.test(entry.source_page));
    assert.ok(entry.license && entry.attribution && entry.asset);
    assert.ok(entry.asset.startsWith('assets/motorcycle-photos/'));
    const file = path.resolve(__dirname, '..', entry.asset);
    assert.ok(fs.existsSync(file), 'missing licensed image: ' + entry.asset);
    assert.ok(fs.statSync(file).size > 1000, 'empty image: ' + entry.asset);
  }
});
test('remote references are not treated as locally bundled photos', () => {
  const accepted = manifest.entries.filter(e => e.status === 'ACCEPTED');
  assert.equal(catalog.image_coverage.fully_bundled, accepted.length);
});
