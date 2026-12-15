'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),api=require('../cockpit/native-trip.js');
test('installed basemap bounds and switching hysteresis',()=>{
 const pack=(id,bounds,mapInstalled=true)=>({id,mapOnly:true,profiles:{balanced:{bounds,mapInstalled}}});
 const packs=[pack('eg-a',[30,29,31,31]),pack('eg-b',[31,29,32,31]),pack('eg-c',[32,29,33,31],false)],t=api.governorateTracker();
 assert.equal(t.update(packs,[30.5,30],0).id,'eg-a');
 assert.equal(t.update(packs,[31.0005,30],1000).id,'eg-a');
 assert.equal(t.update(packs,[31.1,30],2000).id,'eg-a');
 assert.equal(t.update(packs,[31.1,30],3000).id,'eg-a');
 assert.equal(t.update(packs,[31.1,30],4000).id,'eg-b');
 assert.equal(t.update(packs,[30.5,30],3999).id,'eg-b');
 assert.equal(t.update(packs,[32.1,30],5000).id,'eg-b');
 assert.equal(t.update(packs,[32.1,30],6000).id,'eg-b');
 assert.equal(t.update(packs,[32.1,30],7000),null);
 assert.equal(api.governorateMap(packs,[32.5,30]),null);
});
