'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const root = path.join(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const sw = read('sw.js');

test('the version generator preserves the deployed cache revision', () => {
  const { version, cacheRevision } = JSON.parse(read('package.json'));
  assert.ok(Number.isSafeInteger(cacheRevision));
  const cache = sw.match(/\bconst CACHE='([^']+)'/)?.[1];
  assert.equal(cache, `3al-tabloh-v${version}-r${cacheRevision}`);
});

test('offline diagnostics and cockpit load their OBD modules at the precached URLs', () => {
  const core = sw.match(/\bconst CORE=\[([^\]]*)\]/)?.[1];
  assert.ok(core, 'missing service worker precache list');
  const cached = new Set(Array.from(core.matchAll(/(['"])([^'"]+)\1/g), m => m[2]));
  const files = new Set([
    'assets/obd-profile-store.js', 'diagnostics/advanced-core.js',
    'diagnostics/obd-pid-core.js', 'cockpit/obd-wifi.js',
    'cockpit/obd-transports.js', 'diagnostics/smart-obd-reports.js',
    'cockpit/smart-obd-alerts.js'
  ]);
  const shared = new Map();
  for (const entry of ['diagnostics/index.html', 'cockpit/index.html']) {
    const base = new URL(entry, 'https://tabloh.test/');
    const scripts = new Map();
    for (const match of read(entry).matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)) {
      const url = new URL(match[1], base);
      if (url.origin !== base.origin || !files.has(url.pathname.slice(1))) continue;
      const asset = url.pathname.slice(1);
      assert.ok(!scripts.has(asset), `${entry} loads ${asset} twice`);
      scripts.set(asset, url.search);
      assert.ok(cached.has('.' + url.pathname + url.search), `${entry}: ${url.pathname + url.search} is not precached`);
      if (shared.has(asset)) assert.equal(shared.get(asset), url.search, `${asset} differs between pages`);
      shared.set(asset, url.search);
    }
    const expected = [...files].filter(name => name !== (entry.startsWith('cockpit/') ? 'diagnostics/smart-obd-reports.js' : 'cockpit/smart-obd-alerts.js'));
    assert.deepEqual([...scripts.keys()].sort(), expected.sort(), entry);
  }
});
