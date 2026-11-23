'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildResearchCatalog } = require('../scripts/maintenance-research-catalog-adapter.cjs');
const queue = require('../data/maintenance-research/egypt-maintenance-work-queue-v1.json');
test('research adapter exports only proven 2025/2026 models and never approves reminders', () => {
  const records = buildResearchCatalog(queue);
  assert.equal(records.length, queue.summary.verified_MY2025 + queue.summary.verified_MY2026);
  assert.equal(new Set(records.map(x => x.id)).size, records.length);
  for (const row of records) {
    assert.ok([2025, 2026].includes(row.modelYear));
    assert.equal(row.market, 'EG');
    assert.equal(row.approvedForReminders, false);
    assert.equal(row.exactVariantMatched, false);
    assert.equal(row.status, 'research_only');
    assert.equal(Object.isFrozen(row), true);
  }
});
test('adapter rejects duplicate IDs and unapproved gate state', () => {
  const row = queue.rows.find(x => x.in_2025_2026_proven_scope);
  assert.throws(() => buildResearchCatalog({...queue, rows:[row,row]}), /duplicate/);
  assert.throws(() => buildResearchCatalog({...queue, rows:[{...row,current_approved_for_reminders:true}]}), /unexpected-reminder-approval/);
});
