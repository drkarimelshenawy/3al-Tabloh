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
    assert.ok(['PENDING', 'REVIEW', 'ACCEPTED', 'BUNDLED_REFERENCE'].includes(entry.status));
    if (!['ACCEPTED','BUNDLED_REFERENCE'].includes(entry.status)) continue;
    assert.ok(['VERIFIED','VERIFIED_2015_VARIANT'].includes(entry.model_match));
    assert.ok(['VERIFIED','2015_ONLY'].includes(entry.year_match));
    assert.ok(['CLEARED','CC_BY_SA_4_0_WITH_ATTRIBUTION'].includes(entry.redistribution));
    assert.ok(entry.source_page && /^https:\/\//.test(entry.source_page));
    assert.ok(entry.license && entry.attribution && entry.asset);
    assert.match(entry.asset, /^assets\/motorcycle-(?:model-)?photos\/[a-z0-9][a-z0-9/_-]*\.(?:jpg|jpeg|png|webp)$/i, 'invalid or unsafe image path');
    const root = path.resolve(__dirname, '..', entry.asset.startsWith('assets/motorcycle-model-photos/')?'assets/motorcycle-model-photos':'assets/motorcycle-photos');
    const file = path.resolve(__dirname, '..', entry.asset);
    assert.ok(file.startsWith(root + path.sep), 'photo escapes approved asset directory');
    assert.ok(fs.existsSync(file), 'missing licensed image: ' + entry.asset);
    assert.ok(fs.statSync(file).size > 1000, 'empty image: ' + entry.asset);
  }
});
test('remote references are not treated as locally bundled photos', () => {
  const accepted = manifest.entries.filter(e => ['ACCEPTED','BUNDLED_REFERENCE'].includes(e.status));
  assert.equal(catalog.image_coverage.fully_bundled, accepted.length);
});

test('review-only photo references must never be treated as approved local assets', () => {
  for (const entry of manifest.entries) {
    assert.ok(['PENDING', 'REVIEW', 'ACCEPTED', 'BUNDLED_REFERENCE'].includes(entry.status));
    if (['ACCEPTED','BUNDLED_REFERENCE'].includes(entry.status)) continue;
    assert.equal(entry.asset, null, 'unapproved photo must not be shipped: ' + entry.model_id);
  }
});
