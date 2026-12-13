'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { prepare } = require('../intelligence/support-report.js');
const { assess } = require('../intelligence/system-health.js');
const { collect } = require('../intelligence/cockpit-health.js');

test('does not create a report when there is no current observation', () => {
  const empty = assess({}, 30000).records;
  assert.deepEqual(prepare(empty), { status: 'unavailable', reason: 'no-current-observations', locale: 'ar', text: null });
  const expired = assess({ gps: { state: 'ready', at: 100 } }, 30000).records;
  assert.equal(prepare(expired, 'en').text, null);
  assert.equal(prepare(Array(33)).reason, 'invalid-snapshot');
});

test('real cockpit status adapter feeds a bilingual, bounded and explicitly partial preview', () => {
  const state = collect(() => 30000);
  state.gps({ phase: 'tracking', fix: { timestamp: 29000, accuracy: 18, lat: 30.25, lon: 31.26 } });
  state.network(true);
  const first = prepare(state.read(), 'en');
  assert.deepEqual([first.status, first.coverage, first.observed, first.total], ['ready', 'partial', 1, 3]);
  assert.match(first.text, /Location \(GPS\): Recent fix/);
  assert.match(first.text, /Device network status: Not verified/);
  assert.match(prepare(state.read()).text, /قراءة حديثة/);
  assert.doesNotMatch(first.text, /30\.25|31\.26|29000/);
  assert.equal(first.text.split('\n').length, 5);
  assert.ok(Object.isFrozen(first));
});

test('observed disabled, disconnected and offline remain separate; completeness is not a health verdict', () => {
  const state = collect(() => 30000);
  state.gps({ phase: 'stopped' });
  state.obd({ connected: true });
  state.obd({ connected: false });
  state.network(false);
  const report = prepare(state.read(), 'en');
  assert.equal(report.coverage, 'all-observed');
  assert.match(report.text, /Location watcher stopped/);
  assert.match(report.text, /Adapter disconnected/);
  assert.match(report.text, /Device offline/);
  assert.match(report.text, /not a vehicle diagnosis/);
  assert.doesNotMatch(report.text, /all clear|healthy/i);
});

test('allowlists both channel and state, with no raw text, identifiers, URLs, logs or timestamps', () => {
  const hostile = [
    { channel: 'gps', state: 'ok', reason: 'ready', at: 1234567, raw: 'X_TOKEN', url: 'https://example.invalid', vin: 'VIN-EXAMPLE' },
    { channel: 'obd', state: 'ok', reason: 'disconnected', notes: 'SECRET-LOG' },
    { channel: 'internet', state: 'ok', reason: 'online', account: 'ACCOUNT-SECRET' },
    { channel: 'permissions', state: 'attention', reason: 'denied', error: 'THROW-SECRET' },
    { channel: '__proto__', state: 'ok', reason: 'name' },
  ];
  const report = prepare(hostile, 'en');
  assert.equal(report.observed, 1);
  assert.doesNotMatch(JSON.stringify(report), /X_TOKEN|example\.invalid|VIN-EXAMPLE|SECRET|1234567|__proto__|online/);
  assert.equal(prepare([{ channel: 'gps', state: 'ok', reason: 'name' }]).status, 'unavailable');
});

test('duplicates require fresh evidence, and stale observations are identified when another channel is usable', () => {
  const rows = [
    { channel: 'gps', state: 'ok', reason: 'ready' }, { channel: 'gps', state: 'ok', reason: 'ready' },
    { channel: 'obd', state: 'unknown', reason: 'stale' },
    { channel: 'internet', state: 'degraded', reason: 'offline' },
  ];
  const report = prepare(rows, 'en');
  assert.equal(report.observed, 1);
  assert.match(report.text, /Location \(GPS\): Not verified/);
  assert.match(report.text, /OBD adapter connection: Observation is stale/);
});

test('helper is published only with a voluntary stationary preview and explicit copy', () => {
  const fs = require('node:fs'), path = require('node:path');
  const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
  for (const name of ['cockpit/index.html', 'scripts/build-pages.cjs', 'sw.js']) {
    assert.match(read(name), /support-report\.js/);
  }
  const health=read('intelligence/cockpit-health.js');
  assert.ok(health.includes('win.TablohSupportReport.prepare(readings.read()'));
  assert.ok(health.includes('clock()-sample.at<=5000'));
  assert.ok(health.includes('clock()>=sample.at'));
  assert.ok(health.includes('sample.kmh<=2'));
  assert.ok(health.includes('&&stationarity.fresh()'));
  assert.ok(health.includes("win.addEventListener('tabloh-speed',e=>stationarity.update(e.detail))"));
  assert.ok(health.includes('if(!safe()||!prepared||report.value!==prepared)return'));
  assert.doesNotMatch(read('intelligence/support-report.js'), /navigator|localStorage|sessionStorage|fetch\(/);
});
