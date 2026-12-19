'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {tripView}=require('../cockpit/masar-widget-skins');
test('Masar trip view formats real active readings, including measured zero',()=>{
 assert.deepEqual(tripView({phase:'recording',statistics:true,distanceM:18640,durationMs:1440999}),{phase:'active',distance:18.64,minutes:24});
 assert.deepEqual(tripView({phase:'running',statistics:true,distanceM:0,durationMs:0}),{phase:'active',distance:0,minutes:0});
});
test('Masar trip view does not show hidden, invalid, or idle readings',()=>{
 for(const x of [null,{phase:'idle',statistics:true,distanceM:18640,durationMs:1400000}]){
  assert.deepEqual(tripView(x),{phase:'idle',distance:null,minutes:null});
 }
 assert.deepEqual(tripView({phase:'paused',statistics:false,distanceM:18640,durationMs:1400000}),{phase:'paused',distance:null,minutes:null});
 assert.deepEqual(tripView({phase:'paused',statistics:true,distanceM:-1,durationMs:Infinity}),{phase:'paused',distance:null,minutes:null});
 assert.deepEqual(tripView({phase:'running',error:true,statistics:true,distanceM:18640,durationMs:1400000}),{phase:'unavailable',distance:null,minutes:null});
});
