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

test('unified vehicle tools are visible in the home page and side drawer', () => {
 const home = read('src/app/03-access-and-vehicles.part');
 const drawer = read('src/app/02-alerts-and-drawer.part');
 const bundle = read('assets/app.js');
 for (const item of ['cockpit', 'trips', 'diagnostics', 'egypt-market', 'roadside', 'transfer']) {
  assert.ok(home.includes('#/module/' + item), 'home missing: ' + item);
  if (item === 'cockpit') {
   assert.match(drawer, /data-short="drive-mode"/);
   assert.match(drawer, /data-short="autohome"/);
   assert.match(drawer, /index\.html\?mode=drive/);
   assert.match(drawer, /#\/module\/cockpit\?panel=autohome/);
  } else assert.ok(drawer.includes("row('" + item + "'"), 'drawer missing: ' + item);
  assert.ok(bundle.includes('#/module/' + item), 'bundle missing: ' + item);
 }
});

test('dashboard exposes bilingual in-app car tools route in source and synced bundle', () => {
 const source = read('src/app/03-access-and-vehicles.part');
 const bundle = read('assets/app.js');
 for (const content of [source, bundle]) {
  assert.match(content, /href="#\/tools" class="unified-feature-link"/);
  assert.match(content, /أدوات السيارة والتشخيص/);
  assert.match(content, /Car tools & diagnostics/);
 }
 assert.equal(source.includes('href="#/tools"'), bundle.includes('href="#/tools"'));
});


test('garage offers the relocated bilingual tools link and maintenance no longer embeds it',()=>{
 const source=read('src/app/04-maintenance-ui.part'),bundle=read('assets/app.js');
 for(const content of [source,bundle]){
  assert.match(content,/class="module-action pg7-garage-tools\b[^"]*"/);
  assert.match(content,/href="#\/tools"/);
  assert.match(content,/أدوات المركبة/);
  assert.match(content,/Vehicle tools/);
  assert.doesNotMatch(content,/class="maint-tools-disclosure"/);
 }
});
test('garage tools link retains touch target and keyboard focus styling',()=>{
 const css=read('assets/garaj-pro.css');
 assert.match(css,/\.pg7-garage-tools a,[^{]+{[^}]+min-height:44px/);
 assert.match(css,/:focus-visible/);
});