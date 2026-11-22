'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('new vehicle tools route is discoverable in top-level navigation',()=>{
 const routing=read('src/app/01-foundation-routing.part');
 const drawer=read('src/app/02-alerts-and-drawer.part');
 const home=read('src/app/03-access-and-vehicles.part');
 const maintenance=read('src/app/04-maintenance-ui.part');
 const profile=read('src/app/05-vehicle-profile.part');
 assert.match(routing,/root==='tools'/);
 assert.match(drawer,/row\('tools'/);
 assert.match(drawer,/'attachments','tools'/);
 assert.match(home,/feature-discovery-banner/);
 assert.match(maintenance,/maintenance-tool-main/);
 assert.match(maintenance,/cars-tools-entry/);
 assert.match(profile,/function vehicleToolsHub\(/);
 for(const href of ['./cockpit/','./diagnostics/','./trips/','./roadside/','./egypt-market/'])
   assert.ok(profile.includes(href),href);
});
test('smart maintenance stays optional and compact without changing configured schedules',()=>{
 const view=read('assets/smart-maintenance-ui.js');
 assert.match(view,/id="smartToggle"/);
 assert.match(view,/smart-more/);
 assert.match(view,/id="smartConditions"/);
 assert.match(view,/id="smartConfigure"/);
 assert.match(view,/smart-profile-summary/);
 assert.doesNotMatch(view,/localStorage|indexedDB|fetch\(/);
 const css=read('assets/smart-maintenance.css');
 assert.match(css,/maintenance-tool-shortcuts/);
});
test('vehicle form collapses technical fields but keeps all record inputs intact',()=>{
 const src=read('src/app/04-maintenance-ui.part');
 for(const name of ['generation','market','engineCode','vin','plateNumber','engineNumber','purchaseDate',
   'purchasePrice','purchaseCondition','ownershipNotes','odometer'])
   assert.match(src,new RegExp('name="'+name+'"'));
 assert.match(src,/vehicle-optional-section/);
 assert.match(read('assets/app.css'),/sheet-shade:has\(\.vehicle-full-form\)/);
});
test('Android build has distinguishable release number and web bundle parity sources',()=>{
 assert.match(read('package.json'),/"version": "0\.9\.10\.2"/);
 assert.match(read('src/app/01-foundation-routing.part'),/APP_VERSION='0\.9\.10\.2'/);
 assert.match(read('assets/app.js'),/APP_VERSION='0\.9\.10\.2'/);
 assert.match(read('index.html'),/v0\.9\.10\.2/);
 assert.match(read('sw.js'),/v0\.9\.10\.2-r1/);
});
