'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {mergeLegacyFavorites}=require('../cockpit/unified-chrome.js');
test('AutoHome favorites move to dock without duplicate or self shortcuts',()=>{
 const favorites=['com.altabloh.app','org.road.music','org.road.phone','org.road.weather'].map(packageName=>({packageName,label:packageName}));
 const result=mergeLegacyFavorites({position:'left',apps:[favorites[3]]},favorites,['app:org.road.phone','app:org.road.music']);
 assert.equal(result.position,'left');
 assert.deepEqual(result.apps.map(x=>x.packageName),['org.road.weather','org.road.phone','org.road.music']);
 assert.equal(favorites.length,4);
});
