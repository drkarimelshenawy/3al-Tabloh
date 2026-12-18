'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {leafletCamera,shortAngle,point}=require('../cockpit/maplibre-trial.js');
test('leaflet and vector basemap project the same center, scale and compass angle',()=>{
 assert.deepEqual(leafletCamera({lng:31,lat:30},16,-93),{center:[31,30],zoom:15,bearing:93,pitch:0});
 assert.equal(shortAngle(359,1),2);assert.equal(shortAngle(1,359),-2);
 assert.equal(point(31,30),true);assert.equal(point(181,30),false);assert.equal(point(31,90),false);
});
test('vector map opt-in leaves navigation, offline and data boundaries intact',()=>{
 const nav=fs.readFileSync('cockpit/hybrid-navigation.js','utf8'), sdk=fs.readFileSync('cockpit/maplibre-trial.js','utf8');
 assert.match(nav,/if\(!root\.confirm[\s\S]*OpenFreeMap receives map tile requests/);
 assert.match(nav,/if\(!eligible\|\|!trial\|\|offlineMode\|\|savedRouteOnly\|\|doc\.hidden\|\|fullMapVisible\|\|standby\|\|doc\.body\.dataset\.proMapVisible==='false'\)/);
 assert.match(nav,/removeSmallVector\(\);announceMapVisibility\(\)/);
 assert.doesNotMatch(sdk,/mountLeaflet|map\.on\(cameraEvents/);
 assert.match(nav,/root\.addEventListener\('tabloh-gps-fix'/);
 assert.doesNotMatch(sdk,/watchPosition|navigator\.geolocation|calculateRoute|router\.project-osrm/);
 assert.match(sdk,/u\.origin!==host/);assert.match(sdk,/credentials:'omit'/);
});
