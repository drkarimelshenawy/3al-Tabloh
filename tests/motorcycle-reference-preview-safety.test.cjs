'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ui = fs.readFileSync(path.join(__dirname, '../assets/motorcycle-ui.js'), 'utf8');
const manifest = require('../assets/motorcycle-photo-provenance.json');
test('unapproved motorcycle references never render as exact model photos in picker', () => {
  assert.match(ui, /external reference is for review only/);
  assert.match(ui, /لم تُعتمد صورة مطابقة/);
  assert.doesNotMatch(ui, /i\.src=photo\.url/);
  assert.doesNotMatch(ui, /i\.alt=row\.brand\+' '\+row\.name_en/);
  assert.match(ui, /source\.rel='noopener noreferrer'/);
});
test('external review references remain unapproved in the image provenance manifest', () => {
  const review = manifest.entries.filter(e => e.status === 'REVIEW');
  assert.ok(review.length > 0);
  for (const entry of review) {
    assert.equal(entry.asset, null);
    assert.notEqual(entry.redistribution, 'CLEARED');
  }
});
