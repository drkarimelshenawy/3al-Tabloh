'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('unified V4 keeps GPS from PR40 and photo fallback from PR41',()=>{
 const p=JSON.parse(read('package.json'));
 assert.equal(p.dependencies['@capacitor/geolocation'],'8.2.5');
 assert.match(read('cockpit/gps-speed.js'),/function speedKmh/);
 assert.match(read('cockpit/index.html'),/gps-speed\.js/);
 assert.match(read('assets/motorcycle-ui.js'),/Model photo unavailable offline; generic illustration only/);
});
test('unified V4 imports electric safety and logo assets from PR39',()=>{
 const source=read('src/app/03-access-and-vehicles.part');
 const route=read('src/app/01-foundation-routing.part');
 const fuel=read('src/app/08-service-workflows.part');
 assert.match(route,/if\(v\?\.vehicleKind==='scooter_electric'\)/);
 assert.match(source,/function openForm\(t,v\)\{if\(t==='fuel'\)\{if\(v\?\.vehicleKind==='scooter_electric'\)/);
 assert.match(source,/if\(v\?\.vehicleKind==='scooter_electric'\)return toast/);
 assert.match(fuel,/async function fuelForm\(v\)\{\s*if\(v\?\.vehicleKind==='scooter_electric'\)/);
 const style=read('assets/brand-logos.js');
 const sw=read('sw.js');
 for(const brand of ['bmw','ducati','ktm','suzuki','vespa']){
  const filename='assets/motorcycle-brand-logos/'+brand+'.svg';
  assert.match(read(filename),/^<svg\b/);
  assert.ok(sw.includes("'./"+filename+"'"));
 }
 assert.match(style,/motorcycleMarks/);
 const gpsAsset=read('cockpit/index.html').match(/src="(gps-speed\.js\?v=\d+)"/)?.[1];
 assert.ok(gpsAsset&&sw.includes("'./cockpit/"+gpsAsset+"'"),'precache exactly the GPS asset loaded by the cockpit');
});
test('unified V4 keeps 181 research models, all nine compiled app parts and safe legacy storage',()=>{
 const catalog=require('../assets/motorcycle-catalog.js');
 assert.equal(catalog.models.length,181);
 assert.equal(catalog.brands.length,30);
 const names=['01-foundation-routing','02-alerts-and-drawer','03-access-and-vehicles','04-maintenance-ui','05-vehicle-profile','06-install-and-settings','07-backup-and-drive','08-service-workflows','09-reports-and-boot'];
 const assembled=names.map(n=>read('src/app/'+n+'.part')).join('');
 assert.equal(read('assets/app.js'),assembled);
 assert.match(assembled,/const DB='3alTablohDB',VER=6/);
});
