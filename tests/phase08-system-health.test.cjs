'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { assess } = require('../intelligence/system-health.js');
const now = 200000;
const sample = (state, at = now) => ({ state, at });
const by = (result, channel) => result.records.find(record => record.channel === channel);

test('no readings mean unknown, never a false all-clear', () => {
  const result = assess({}, now);
  assert.equal(result.overall, 'unknown');
  assert.equal(result.records.length, 7);
  assert.ok(result.records.every(row => row.state === 'unknown'));
});

test('checks freshness and timestamp per channel without stale fallback', () => {
  const result = assess({
    gps: sample('ready', now - 15001),
    obd: sample('connected', now + 1001),
    internet: sample('online', now - 15001),
    power: sample('ok'),
  }, now);
  assert.equal(by(result, 'gps').reason, 'stale');
  assert.equal(by(result, 'obd').reason, 'invalid-timestamp');
  assert.equal(by(result, 'internet').state, 'ok');
  assert.equal(by(result, 'power').reason, 'invalid-state');
});

test('opted-out or unsupported capabilities are distinct from confirmed failures', () => {
  const result = assess({
    gps: sample('ready'), obd: sample('unsupported'), bluetooth: sample('disabled'),
    internet: sample('online'), storage: sample('sufficient'), power: sample('normal'),
    permissions: sample('granted'),
  }, now);
  assert.equal(result.overall, 'ok');
  assert.equal(by(result, 'obd').state, 'unsupported');
  assert.equal(by(result, 'bluetooth').state, 'disabled');
  assert.equal(assess({ obd: sample('disconnected') }, now).overall, 'degraded');
});

test('attention wins over connectivity degradation and unobserved checks', () => {
  const result = assess({ internet: sample('offline'), storage: sample('exhausted') }, now);
  assert.equal(result.overall, 'attention');
  assert.equal(by(result, 'storage').reason, 'exhausted');
});

test('records contain only allowlisted enums, not location, identifiers or raw messages', () => {
  const result = assess({
    gps: { ...sample('ready'), latitude: 30, longitude: 31, vehicleId: 'private-vehicle' },
    bluetooth: sample('private-device-mac'),
    unknown: sample('secret'),
  }, now);
  assert.deepEqual(by(result, 'gps'), { channel: 'gps', state: 'ok', reason: 'ready' });
  assert.equal(by(result, 'bluetooth').reason, 'invalid-state');
  assert.doesNotMatch(JSON.stringify(result), /private|latitude|longitude|secret/);
  assert.ok(Object.isFrozen(result.records));
});
