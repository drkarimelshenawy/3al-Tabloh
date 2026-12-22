'use strict';
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const crypto = require('node:crypto');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

test('Android staging excludes the retired browser map trial without mutating its input', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tabloh-android-assets-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  function write(file, value = '') {
    const target = path.join(root, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, value);
  }
  const read = file => fs.readFileSync(path.join(root, file), 'utf8');
  require('./garage-preview-fixture.cjs')(root,'dist');
  const exists = file => fs.existsSync(path.join(root, file));
  write('scripts/prepare-android.cjs', fs.readFileSync(require.resolve('../scripts/prepare-android.cjs')));
  write('scripts/native-navigation-compaction.cjs', fs.readFileSync(require.resolve('../scripts/native-navigation-compaction.cjs')));
  for (const f of ['scripts/release-manifest.cjs','scripts/release-version.cjs','scripts/offline-package-payload.cjs','package.json']) {
    write(f, fs.readFileSync(path.join(__dirname, '..', f)));
  }
  for (const f of ['sw.js','manifest.webmanifest','assets/pwa.js','version.json']) write('dist/' + f, '{}');
  write('dist/index.html', '<head><meta http-equiv="Content-Security-Policy" content="connect-src \'self\' https://example.test"><link rel="manifest" href="manifest.webmanifest"><script src="https://accounts.google.com/gsi/client"></script><script src="assets/pwa.js"></script><script src="assets/garaj-core.js"></script><script src="assets/app.js"></script></head><main id="app"></main>');
  for (const f of ['transfer','egypt-market','content','diagnostics','roadside','trips','install','privacy','terms','design-studio']) {
    write('dist/' + f + '/index.html', '<head></head>');
  }
  write('dist/trips/parking.html', '<head></head>');
  const webPage = fs.readFileSync(path.join(__dirname, '../cockpit/index.html'), 'utf8');
  assert.match(webPage, /maplibre-trial\.js/);
  assert.match(webPage, /maplibre-trial\.css/);
  write('dist/cockpit/index.html', webPage);
  for (const f of ['native-platform.js','native-platform.css','native-update-notice.js']) {
    write('src/native/' + f, fs.readFileSync(path.join(__dirname, '..', 'src', 'native', f)));
  }
  const retained = ['assets/app.js','assets/app.css','assets/data-services.js','assets/vehicle-report.mjs','assets/trip-session.js',
    'assets/vendor/leaflet/leaflet.js','assets/vendor/leaflet-rotate/leaflet-rotate.js',
    'cockpit/drive-native-live.js','cockpit/integration-lab.js','cockpit/integration-lab.css','cockpit/integration-live.js',
    'cockpit/integration-live.css','cockpit/cockpit-v4.js','cockpit/cockpit-v4.css',
    'cockpit/hybrid-navigation.js','cockpit/native-trip.js','cockpit/offline-routing.js','cockpit/obd-transports.js'];
  const omitted = ['cockpit/maplibre-trial.js','cockpit/maplibre-trial.css',
    'assets/vendor/maplibre/maplibre-gl-csp.js','assets/vendor/maplibre/maplibre-gl-csp-worker.js',
    'assets/vendor/maplibre/maplibre-gl.css','assets/vendor/maplibre/LICENSE.txt'];
  for (const f of [...retained, ...omitted]) write('dist/' + f, f);

  const chunk = 'test chunk';
  const prefix = 'offline-data/example/';
  const pack = JSON.stringify({chunks:[{file:'chunk.bin',sha256:crypto.createHash('sha256').update(chunk).digest('hex')}]});
  for (const [file, value] of [['manifest.json',pack],['README.md','Attribution'],['chunk.bin',chunk]]) {
    write(prefix + file, value);
    write('dist/' + prefix + file, value);
  }

  const payloadAliases=['offline-routing-data/example/routing.tar.gz.0000','offline-search-data/example/places.sqlite.gz.0000',
    'assets/old-map.pmtiles.00','assets/roads.tar','assets/old-lookup.sqlite','assets/old-sq.sqlite3-wal'];
  for(const f of payloadAliases)write('dist/'+f,chunk);
  const proc = spawnSync(process.execPath, [path.join(root, 'scripts/prepare-android.cjs')], {encoding:'utf8'});
  for(const f of payloadAliases){
    assert.equal(exists('dist-android/'+f),false,f);
    assert.equal(read('dist/'+f),chunk);
    fs.rmSync(path.join(root,'dist',f),{force:true});
  }
  assert.equal(proc.status, 0, proc.stderr);
  for (const f of omitted) {
    assert.equal(exists('dist-android/' + f), false, f);
    assert.equal(read('dist/' + f), f);
  }
  for (const f of retained) assert.equal(read('dist-android/' + f), f);
  assert.equal(read('dist/cockpit/index.html'), webPage);
  assert.equal(read('dist/design-studio/index.html'),'<head></head>');
  assert.match(read('dist-android/design-studio/index.html'),/native-platform\.js/);
  const androidPage = read('dist-android/cockpit/index.html');
  assert.doesNotMatch(androidPage, /maplibre-trial\.(?:js|css)/);
  assert.match(androidPage, /hybrid-navigation\.js/);
  assert.match(androidPage, /leaflet\.js/);
  assert.match(androidPage, /native-trip\.js/);
  assert.equal(exists('dist-android/offline-data'), false);

  const {parity} = require(path.join(root, 'scripts/release-manifest.cjs'));
  const verify = () => parity(path.join(root, 'dist'), path.join(root, 'dist-android'));
  assert.throws(verify, /Retired browser map trial included in Web/);
  for (const f of omitted) fs.rmSync(path.join(root, 'dist', f));
  write('dist/cockpit/index.html', webPage.replace(/^.*maplibre-trial\.(?:js|css).*(?:\r?\n|$)/gm, ''));
  const manifest = verify();
  for (const f of omitted) {
    assert.ok(!manifest.web[f]);
    assert.ok(!manifest.android[f]);
    write('dist-android/' + f, f);
    assert.throws(verify, /Web map trial included in Android/);
    fs.rmSync(path.join(root, 'dist-android', f));
    write('dist/' + f, f);
    assert.throws(verify, /Retired browser map trial included in Web/);
    fs.rmSync(path.join(root, 'dist', f));
  }
  write('dist-android/assets/app.js', 'changed');
  assert.throws(verify, /Shared bundle mismatch assets\/app\.js/);
});
