'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const data = require('../data/maintenance-research/egypt-renault-manual-edition-gates-batch29.json');
const file = path.join(__dirname, '..', 'data/maintenance-research/egypt-renault-manual-edition-gates-batch29.csv');

test('five model CSV and JSON source-edition records match with no invented MY/schedule approvals', () => {
  const lines = fs.readFileSync(file, 'utf8').trimEnd().split(/\r?\n/);
  assert.equal(lines.length, data.records.length + 1);
  const columns = lines[0].split(',');
  const parsed = lines.slice(1).map(line => {
    const cells = line.match(/"[^"]*"/g);
    assert.ok(cells);
    assert.equal(cells.length, columns.length);
    return Object.fromEntries(cells.map((v, i) => [columns[i], v.slice(1,-1)]));
  });
  assert.equal(new Set(parsed.map(x => x.id)).size, 5);
  for (const row of parsed) {
    const source = data.records.find(x => x.id === row.id);
    assert.ok(source);
    assert.equal(row.make, 'Renault');
    assert.equal(row.model, source.model);
    assert.equal(row.market, 'EG');
    assert.equal(row.model_year, '2026');
    assert.equal(row.current_manual_edition_url, source.current_manual_edition.url);
    assert.equal(row.current_edition_start, source.current_manual_edition.edition_start);
    assert.equal(row.earlier_edition_url, source.earlier_manual_editions[0]?.url || '');
    assert.equal(row.earlier_edition_end, source.earlier_manual_editions[0]?.edition_end || '');
    assert.equal(row.egypt_powertrain_exact_fitment, 'false');
    assert.equal(row.egypt_schedule_exact_fitment, 'false');
    assert.equal(row.approved_for_reminders, 'false');
    assert.equal(row.status, 'PENDING_OFFICIAL_EGYPT_VARIANT_AND_SERVICE_BOOKLET');
  }
});
