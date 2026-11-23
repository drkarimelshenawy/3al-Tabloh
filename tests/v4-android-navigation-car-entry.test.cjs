'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');

test('all standalone Android module navigation is explicit and has safe Back support',()=>{
 const native=read('src/native/native-platform.js');
 const prepare=read('scripts/prepare-android.cjs');
 const drawer=read('src/app/02-alerts-and-drawer.part');
 assert.doesNotThrow(()=>new vm.Script(native));
 assert.doesNotThrow(()=>new vm.Script(prepare));
 for(const name of ['cockpit','diagnostics','roadside','trips','transfer','egypt-market','install','privacy','terms']){
  assert.ok(prepare.includes("'"+name+"'"),name+' not bundled with native Back handler');
  assert.ok(native.includes(name),name+' absent from native subpage return route');
 }
 assert.ok(prepare.includes('src="../assets/native-platform.js"'));
 assert.ok(native.includes("url.pathname += 'index.html'"));
 assert.ok(native.includes('url.origin !== w.location.origin'));
 assert.ok(drawer.includes("(window.TablohNativeApp?'index.html':'')"));
 assert.ok(native.includes("egypt-market|cockpit|diagnostics|roadside|trips"));
});

test('first-car setup shows essential fields first and keeps advanced research optional',()=>{
 const src=read('src/app/03-access-and-vehicles.part');
 const section=src.slice(src.indexOf('function addScreen(){'),src.indexOf('async function fuelConsumptionMetrics'));
 assert.ok(section.length>1000);
 const essential=section.indexOf('<div class="vehicle-core-fields">');
 const extra=section.indexOf('<details class="vehicle-more-details">');
 const research=section.indexOf('<details class="vehicle-research-details">');
 assert.ok(essential>0&&extra>essential&&research>extra);
 const first=section.slice(essential,extra);
 for(const field of ['make','model','year','odometer'])assert.ok(first.includes('name="'+field+'"'),field+' missing');
 for(const field of ['generation','engineCode','market'])assert.ok(!first.includes('name="'+field+'"'),field+' leaked into essentials');
 assert.ok(section.includes('class="vehicle-photo-picker empty-photo"'));
 assert.ok(section.includes('class="vehicle-research-picker"'));
 assert.ok(section.includes("firstCarForm.querySelector('.egypt-bridge-status')"));
 assert.ok(section.includes('TablohEgyptBridge.bindForm'));
 assert.ok(section.includes('TablohSmart.bindCatalog'));
 const css=read('assets/app.css');
 assert.ok(css.includes('/* V4 first-car setup: required fields before optional evidence */'));
 assert.ok(css.includes('vehicle-core-fields'));
});

test('Android standalone header links are rewritten to packaged index.html, not blank root fallback',()=>{
 const bridge=read('src/native/native-platform.js');
 assert.match(bridge,/rootHashLink/);
 assert.match(bridge,/url\.pathname = '\/index\.html'/);
 assert.match(bridge,/fromModule/);
 assert.match(bridge,/url\.origin !== w\.location\.origin/);
 assert.doesNotMatch(bridge,/location\.href\s*=\s*['"]https?:/);
});
