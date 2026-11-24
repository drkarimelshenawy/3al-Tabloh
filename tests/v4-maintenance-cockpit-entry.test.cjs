'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const files = ['src/app/04-maintenance-ui.part', 'assets/app.js'];
for (const file of files) {
  test(file + ': maintenance exposes real cockpit and OBD route in Arabic and English', () => {
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    assert.match(source, /class="maintenance-cockpit-link" href="#\/module\/cockpit"/);
    assert.match(source, /لوحة القيادة وقراءة OBD/);
    assert.match(source, /Cockpit & OBD readings/);
    assert.match(source, /class="maintenance-tools-hub-link" href="#\/tools"/);
    assert.match(source, /href="#\/module\/diagnostics"/);
  });
}
test('maintenance cockpit shortcut matches in source and generated bundle', () => {
  const [source, bundle] = files.map(file => fs.readFileSync(path.join(root, file), 'utf8'));
  const marker = 'class="maintenance-cockpit-link" href="#/module/cockpit"';
  assert.equal(source.split(marker).length, 2);
  assert.equal(bundle.split(marker).length, 2);
});
