'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { collect } = require('../intelligence/cockpit-health.js');
const by = (collector, channel) => collector.read().find(row => row.channel === channel);

test('cockpit GPS observation is reduced to enums and expires from acquisition time', () => {
  let now = 20000;
  const state = collect(() => now);
  const fix = { timestamp: 18000, accuracy: 13, lat: 30.123, lon: 31.123 };
  state.gps({ phase: 'tracking', fix, kmh: 76 });
  assert.deepEqual(by(state, 'gps'), { channel: 'gps', state: 'ok', reason: 'ready' });
  assert.doesNotMatch(JSON.stringify(state.read()), /30\.123|31\.123|76/);
  assert.equal(state.millisecondsUntilStale(), 13001);
  now = 33001;
  state.gps({ phase: 'tracking', fix });
  assert.equal(by(state, 'gps').reason, 'stale');
  assert.equal(state.millisecondsUntilStale(), null);
});

test('approximate, denied, stopped and unobserved are distinct; delayed fix stays stopped', () => {
  let now = 20000;
  const state = collect(() => now);
  state.gps({ phase: 'approximate', mapFix: { timestamp: now, accuracy: 100 } });
  assert.equal(by(state, 'gps').reason, 'limited');
  now++;
  state.gps({ phase: 'denied' });
  assert.equal(by(state, 'gps').reason, 'unavailable');
  now++;
  state.gps({ phase: 'stopped' });
  state.gps({ phase: 'tracking', fix: { timestamp: now - 1, accuracy: 10 } });
  assert.equal(by(state, 'gps').reason, 'disabled');
  state.gps({ phase: 'waiting' });
  assert.equal(by(state, 'gps').reason, 'not-observed');
});

test('OBD starts unknown; observes adapter connection and actual disconnection without recording PIDs', () => {
  const state = collect(() => 30000);
  state.obd({ connected: false, rows: [] });
  assert.equal(by(state, 'obd').reason, 'not-observed');
  state.obd({ connected: true, rows: [{ pid: 'vehicle-id', reading: { value: 'sensitive' } }] });
  assert.equal(by(state, 'obd').reason, 'connected');
  assert.doesNotMatch(JSON.stringify(state.read()), /vehicle-id|sensitive/);
  state.obd({ connected: false });
  assert.equal(by(state, 'obd').reason, 'disconnected');
  state.reset();
  assert.equal(by(state, 'obd').reason, 'not-observed');
});

test('browser network hint reports offline only and never claims verified Internet', () => {
  const state = collect(() => 30000);
  state.network(false);
  assert.equal(by(state, 'internet').reason, 'offline');
  state.network(true);
  assert.equal(by(state, 'internet').reason, 'not-observed');
});

test('actual cockpit entry wires status scripts in order and the distribution retains them', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const source = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
  const html = source('cockpit/index.html');
  const policy = html.indexOf('../intelligence/system-health.js');
  const adapter = html.indexOf('../intelligence/cockpit-health.js');
  const gps = html.indexOf('gps-speed.js');
  const obd = html.indexOf('obd-transports.js');
  assert.ok(policy >= 0 && policy < adapter && adapter < gps && adapter < obd);
  assert.match(html, /<details id="phase08-system-health">/);
  for (const module of ['intelligence/system-health.js', 'intelligence/cockpit-health.js']) {
    assert.ok(source('scripts/build-pages.cjs').includes(module));
    assert.ok(source('sw.js').includes('./' + module));
  }
  assert.match(source('sw.js'), new RegExp('-r' + JSON.parse(source('package.json')).cacheRevision + "'"));
});

test('collapsed cockpit panel attaches passive listeners; opening shows real event statuses', () => {
  const { mount } = require('../intelligence/cockpit-health.js');
  class Stub extends EventTarget {
    open = false;
    hidden = false;
    children = [];
    replaceChildren(...children) { this.children = children; }
  }
  const win = new Stub();
  const document = new Stub();
  const panel = new Stub();
  const list = new Stub();
  panel.querySelector = () => list;
  document.getElementById = id => id === 'phase08-system-health' ? panel : null;
  document.documentElement = { lang: 'en' };
  document.createElement = () => ({});
  win.document = document;
  win.navigator = { onLine: true };
  let nextTimer = 0;
  const timers = new Set();
  win.setTimeout = () => { timers.add(++nextTimer); return nextTimer; };
  win.clearTimeout = id => timers.delete(id);
  mount(win);
  const emit = (type, detail) => {
    const event = new Event(type);
    Object.defineProperty(event, 'detail', { value: detail });
    win.dispatchEvent(event);
  };
  emit('tabloh-obd-readings', { connected: true, rows: [] });
  assert.equal(timers.size, 0);
  assert.equal(list.children.length, 0);
  panel.open = true;
  panel.dispatchEvent(new Event('toggle'));
  assert.ok(list.children.some(node => node.textContent === 'Adapter connected'));
  assert.equal(timers.size, 1);
  document.documentElement.lang = 'ar';
  win.navigator.onLine = false;
  emit('offline', {});
  assert.ok(list.children.some(node => node.textContent === 'الجهاز غير متصل بالشبكة'));
  assert.equal(timers.size, 1);
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(timers.size, 0);
  assert.equal(list.children.length, 0);
});

test('GPS diagnostics use current real accuracy and acquisition time, without coordinates', () => {
  let now=20000;
  const state=collect(()=>now);
  state.gps({phase:'tracking',fix:{timestamp:18000,accuracy:12.5,lat:30.123,lon:31.123}});
  assert.deepEqual(state.gpsDiagnostics(),{phase:'tracking',accuracyM:12.5,ageMs:2000,approximate:false,stale:false});
  state.gps({phase:'tracking',fix:{timestamp:17000,accuracy:2}});
  assert.equal(state.gpsDiagnostics().accuracyM,12.5);
  now=33001;
  assert.equal(state.gpsDiagnostics().accuracyM,null);
  assert.equal(state.gpsDiagnostics().stale,true);
  state.gps({phase:'stopped'});
  assert.equal(state.gpsDiagnostics().stale,false);
  assert.equal(state.gpsDiagnostics().ageMs,null);
  state.reset();assert.equal(state.gpsDiagnostics().phase,null);
});
test('approximate permission never claims precise readiness; guidance is bounded and local',()=>{
  const {guidance}=require('../intelligence/cockpit-health.js');
  const state=collect(()=>30000);
  state.gps({phase:'tracking',fix:{timestamp:30000,accuracy:8,approximatePermission:true}});
  assert.equal(by(state,'gps').reason,'limited');
  assert.equal(state.gpsDiagnostics().approximate,true);
  state.network(false);
  const tips=guidance(state.read(),true);
  assert.ok(tips.some(x=>x.channel==='gps'&&x.text.includes('precise location')));
  assert.ok(tips.some(x=>x.channel==='internet'&&x.text.includes('Wi-Fi')));
  assert.ok(tips.some(x=>x.channel==='obd'&&x.text.includes('unverified')===false&&x.text.includes('verified')));
  assert.deepEqual(guidance([{channel:'gps',reason:'ready'},{channel:'gps',reason:'unknown arbitrary data'}],true),[]);
});
