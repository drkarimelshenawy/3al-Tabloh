'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname,'..');
const workflow = fs.readFileSync(path.join(root, '.github/workflows/maintenance-research-validation.yml'),'utf8');
const cli = path.join(root,'scripts/maintenance-research-review-export.cjs');

test('maintenance CI publishes a research-only artifact, never an app production bundle', () => {
  assert.match(workflow,/data\/maintenance-research-\*\*/);
  assert.match(workflow,/npm run verify:bundle/);
  assert.match(workflow,/npm test/);
  assert.match(workflow,/node scripts\/maintenance-research-review-export\.cjs --json/);
  assert.match(workflow,/RESEARCH_ONLY_NOT_FOR_CONSUMER_APP/);
  assert.match(workflow,/actions\/upload-artifact@v4/);
  assert.match(workflow,/name: egypt-maintenance-review-only/);
  assert.equal(workflow.includes('path: maintenance-review-audit/*'), true);
  assert.match(workflow,/retention-days: 7/);
  assert.equal(workflow.includes('path: .maintenance-review-audit/*'), false);
  assert.ok(workflow.indexOf('npm test') < workflow.indexOf('--json'));
  assert.ok(workflow.indexOf('--json') < workflow.indexOf('actions/upload-artifact@v4'));
  assert.doesNotMatch(workflow,/\b(?:deploy|publish-pages|firebase|wrangler)\b/i);
  assert.doesNotMatch(workflow,/path: (?:dist|road-reports|data)\/\*/);
});

test('review export CLI emits valid JSON with blocked approvals and no retired features', () => {
  const output = execFileSync(process.execPath,[cli,'--json'],{
    cwd:root, encoding:'utf8', maxBuffer:8*1024*1024
  });
  const packageData = JSON.parse(output);
  assert.equal(packageData.release_status, 'RESEARCH_ONLY_NOT_FOR_CONSUMER_APP');
  assert.equal(packageData.policy.reminder_activation_allowed, false);
  assert.equal(packageData.policy.import_into_live_app_allowed, false);
  assert.equal(packageData.policy.has_manufacturer_replacement_intervals, false);
  assert.equal(packageData.summary.model_names, packageData.models.length);
  assert.equal(packageData.summary.exact_vehicle_schedule_approvals, 0);
  assert.equal(packageData.summary.automatic_reminders_enabled, 0);
  assert.ok(packageData.models.every(x=>x.approved_for_reminders===false));
  assert.ok(packageData.models.every(x=>x.exact_maintenance_schedule_egypt_model_year_powertrain_matched===false));
  for (const forbidden of ['roadReportJournal:','road-reports/','"interval":','"vehicleId":','"password":']) {
    assert.equal(output.includes(forbidden),false,forbidden);
  }
});
