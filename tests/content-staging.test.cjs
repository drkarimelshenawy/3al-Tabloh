'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
test('publishes Content Center with a trusted app version and no retired map experiment; native still gets shared map dependencies',t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'tabloh-content-staging-'));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 const write=(relative,body='fixture')=>{const f=path.join(tmp,relative);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,body)};
 const copy=relative=>write(relative,fs.readFileSync(path.join(root,relative)));
 for(const p of ['scripts/build-pages.cjs','scripts/prepare-android.cjs','scripts/native-navigation-compaction.cjs','scripts/offline-package-payload.cjs','scripts/release-manifest.cjs','scripts/release-version.cjs','index.html','package.json','sw.js','content/index.html','content/content.css','content/content.js','assets/tabloh-asset-manager.js','intelligence/system-health.js','intelligence/cockpit-health.js','intelligence/core.js','intelligence/support-report.js','cockpit/automation-center.js'])copy(p);
 write('assets/garaj-pro/asset-manifest.json','[]');
 write('assets/offline-regions/legacy-demo.roads','synthetic historical source');
 write('manifest.webmanifest','{"icons":[]}');
 // Explicit minimal assets, no real personal data or network dependence.
 for(const d of ['diagnostics','roadside','trips','transfer','install','privacy','terms','egypt-market','design-studio'])write(d+'/index.html','<head></head>');
 write('trips/parking.html','<head></head>');
 for(const f of ['index.html','mini.js','mini.css'])write('tabloh-chat/'+f,'fixture');
 write('cockpit/index.html','<head><link rel="stylesheet" href="maplibre-trial.css"><script src="maplibre-trial.js" defer></script><script src="hybrid-navigation.js"></script><script src="../intelligence/system-health.js" defer></script><script src="../intelligence/support-report.js" defer></script><script src="../intelligence/cockpit-health.js" defer></script><script src="../intelligence/core.js" defer></script><script src="automation-center.js" defer></script><script src="../assets/garaj-core.js" defer></script></head>');
 for(const f of ['hybrid-navigation.js','obd-wifi.js','obd-transports.css','drive-native-live.js','integration-lab.js','integration-lab.css','integration-live.js','integration-live.css','cockpit-v4.js','cockpit-v4.css','maplibre-trial.js','maplibre-trial.css'])write('cockpit/'+f);
 write('assets/vendor/maplibre/maplibre-gl-csp.js');
 write('assets/vendor/leaflet/leaflet.js');
 for(const f of ['assets/app.js','assets/app.css','assets/data-services.js','assets/vehicle-report.mjs','assets/pwa.js','src/native/native-platform.js','src/native/native-platform.css','src/native/native-update-notice.js'])write(f);
 require('./garage-preview-fixture.cjs')(tmp);
 fs.mkdirSync(path.join(tmp,'offline-data'));
 execFileSync(process.execPath,[path.join(tmp,'scripts/build-pages.cjs')]);
 execFileSync(process.execPath,[path.join(tmp,'scripts/prepare-android.cjs')]);
 const body=p=>fs.readFileSync(path.join(tmp,p),'utf8');
 const exists=p=>fs.existsSync(path.join(tmp,p));
 for(const d of ['dist','dist-android']){
  for(const f of ['index.html','mini.js','mini.css'])assert.ok(exists(d+'/tabloh-chat/'+f));
  assert.doesNotMatch(body(d+'/cockpit/index.html'),/maplibre-trial/);
  assert.ok(!exists(d+'/assets/vendor/maplibre/maplibre-gl-csp.js'));
  assert.ok(exists(d+'/cockpit/obd-wifi.js'));
  assert.equal(body(d+'/cockpit/automation-center.js'),body('cockpit/automation-center.js'));
  assert.ok(body(d+'/cockpit/index.html').includes('automation-center.js'));
  assert.ok(exists(d+'/assets/vendor/leaflet/leaflet.js'));
  assert.ok(exists(d+'/content/content.js'));
  assert.ok(exists(d+'/design-studio/index.html'));
  for(const asset of ['intelligence/system-health.js','intelligence/cockpit-health.js','intelligence/core.js','intelligence/support-report.js']){
   assert.equal(body(d+'/'+asset),body(asset));
   assert.ok(body(d+'/cockpit/index.html').includes('../'+asset));
  }
  assert.match(body(d+'/content/index.html'),/data-app-version="[0-9.]+"/);
 }
 assert.match(body('dist/sw.js'),/\.\/content\/index\.html/);
 assert.doesNotMatch(body('dist/sw.js'),/maplibre-trial/);
 assert.match(body('dist/sw.js'),/\.\/intelligence\/system-health\.js/);
 assert.match(body('dist/sw.js'),/\.\/intelligence\/cockpit-health\.js/);
 assert.ok(body('dist/sw.js').includes('./intelligence/core.js'));
 assert.ok(body('dist/sw.js').includes('./intelligence/support-report.js'));
 assert.ok(body('dist/sw.js').includes('./cockpit/automation-center.js'));
 assert.match(body('dist-android/content/index.html'),/native-platform\.js/);
 assert.match(body('dist-android/design-studio/index.html'),/native-platform\.js/);
 assert.ok(!exists('dist-android/sw.js'));
 assert.ok(exists('dist/assets/offline-regions/legacy-demo.roads'));
 assert.ok(!exists('dist-android/assets/offline-regions/legacy-demo.roads'));
 const {parity}=require(path.join(tmp,'scripts/release-manifest.cjs'));
 assert.ok(parity(path.join(tmp,'dist'),path.join(tmp,'dist-android')).shared.some(i=>i.path==='assets/tabloh-asset-manager.js'));
});
