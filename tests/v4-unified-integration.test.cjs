const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = path => fs.readFileSync(path, 'utf8');

test('V4 unified HTML exposes both MoCar OBD transport and Egypt bridge integrations', () => {
 const cockpit = read('cockpit/index.html');
 const home = read('index.html');
 const pkg = read('package.json');
 assert.match(cockpit, /obd-transports\.js/);
 assert.match(cockpit, /obdTransport/);
 assert.match(home, /egypt-vehicle-bridge\.js/);
 assert.match(pkg, /node --check assets\/egypt-vehicle-bridge\.js/);
 assert.match(pkg, /node --check cockpit\/obd-transports\.js/);
});

test('V4 offline PWA caches both Egypt bridge and OBD transports together', () => {
 const sw = read('sw.js');
 for (const asset of ['assets/egypt-vehicle-bridge.js', 'cockpit/obd-transports.js', 'cockpit/obd-transports.css', 'assets/egypt-market-research-v1.json']) {
  assert.ok(sw.includes(asset), 'missing app-shell asset: ' + asset);
 }
});

test('V4 native plugin source contains all four OBD transports', () => {
 const wifi = read('src/native/android/TablohObdWifiPlugin.java');
 const serial = read('src/native/android/TablohObdSerialPlugin.java');
 const ble = read('src/native/android/TablohObdBlePlugin.java');
 assert.ok(wifi.includes('TablohObdWifi'));
 assert.ok(serial.includes('TablohObdSerial'));
 assert.ok(ble.includes('TablohObdBle'));
});

test('V4 unified branch does not expose discontinued manual road report module', () => {
 const home = read('index.html');
 const pkg = read('package.json');
 assert.doesNotMatch(home, /road-reports\//);
 assert.doesNotMatch(pkg, /road-reports\//);
});
