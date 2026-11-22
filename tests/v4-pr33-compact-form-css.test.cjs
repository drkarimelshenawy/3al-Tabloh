const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const css = fs.readFileSync('assets/app.css', 'utf8');

test('vehicle entry form keeps compact responsive spacing from PR33', () => {
  for (const selector of [
    '.entry:has(.car-entry)',
    '.entry .car-entry',
    '.entry .car-entry .vehicle-photo-picker.empty-photo',
    '.vehicle-full-form',
    '.vehicle-optional-section summary',
    '.sheet-shade .bottom-sheet:has(.vehicle-full-form)'
  ]) assert.ok(css.includes(selector), 'missing compact vehicle form rule: ' + selector);
  assert.match(css, /\.vehicle-full-form\{padding-bottom:calc\(32px \+ env\(safe-area-inset-bottom\)\)\}/);
  assert.match(css, /\.vehicle-optional-section summary\{[^}]*cursor:pointer/);
});
