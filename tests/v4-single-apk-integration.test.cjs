'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('release preview has motorcycles, opt-in GPS, Egypt cars and OBD all in one PWA and APK',()=>{
 const pkg=JSON.parse(read('package.json')),html=read('index.html'),cockpit=read('cockpit/index.html'),sw=read('sw.js'),ci=read('.github/workflows/android-capacitor-debug.yml');
 for(const asset of ['assets/motorcycle-catalog.js','assets/motorcycle-ui.js','assets/motorcycle.css','assets/motorcycle-placeholder.svg','cockpit/gps-speed.js','cockpit/gps-speed.css','assets/egypt-vehicle-bridge.js','cockpit/obd-transports.js'])assert.ok(sw.includes(asset),'missing offline asset: '+asset);
 assert.match(html,/motorcycle-catalog\.js/);const gpsAsset=cockpit.match(/src="(gps-speed\.js\?v=\d+)"/)?.[1];assert.ok(gpsAsset&&sw.includes('./cockpit/'+gpsAsset));
 assert.ok(pkg.scripts.check.includes('motorcycle-catalog.js'));assert.ok(pkg.scripts.check.includes('gps-speed.js'));
 assert.equal(pkg.dependencies['@capacitor/geolocation'],'8.2.5');
 assert.match(ci,/feat\/v4-unified-apk-motorcycles-gps-20261123/);
 assert.doesNotMatch(html,/road-reports\//);
});
test('Android preserves native safety, standby Back and foreground GPS permissions',()=>{
 const prep=read('scripts/prepare-android.cjs'),gps=read('cockpit/gps-speed.js'),inject=read('scripts/inject-obd-wifi-native.cjs'),native=read('src/native/native-platform.js');
 for(const section of ['cockpit','diagnostics','roadside','trips','transfer','egypt-market','install','privacy','terms'])assert.ok(prep.includes("'"+section+"'"));
 assert.match(gps,/visibilitychange/);assert.match(gps,/pagehide/);assert.match(inject,/ACCESS_COARSE_LOCATION/);assert.match(inject,/ACCESS_FINE_LOCATION/);
 assert.match(native,/rootHashLink/);assert.doesNotMatch(gps+inject,/ACCESS_BACKGROUND_LOCATION/);
});
