'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'src/app/04-maintenance-ui.part'), 'utf8');
const bundle = fs.readFileSync(path.join(root, 'assets/app.js'), 'utf8');
const formStart = 'vehicleSheetForm';
for (const [name, code] of [['source', source], ['bundle', bundle]]) {
  test(name + ': vehicle editor keeps both optional sections, localized summaries, and required odometer outside', () => {
    const start = code.indexOf(formStart);
    const technical = code.indexOf('Technical details (optional)', start);
    const ownership = code.indexOf('Purchase & ownership (optional)', technical);
    const odo = code.indexOf("name=\"odometer\"", ownership);
    assert.ok(start >= 0 && technical > start && ownership > technical && odo > ownership);
    assert.ok(code.includes('البيانات الفنية (اختياري)'));
    assert.ok(code.includes('الشراء والملكية (اختياري)'));
    assert.ok(code.slice(start, odo).includes('vehicle-optional-section'));
    assert.ok(code.includes('TablohEgyptBridge.bindForm(form,currentLang'));
  });
}
test('source and bundle share optional section structure', () => {
  for (const phrase of ['Technical details (optional)', 'Purchase & ownership (optional)', 'vehicle-optional-content']) {
    assert.equal(source.split(phrase).length, bundle.split(phrase).length);
  }
});
