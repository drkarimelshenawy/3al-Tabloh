'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {instrumentState}=require('../cockpit/drive-live-gauges.js');
test('needle/bar share the original rounded GPS and OBD digital values and calibrated scale',()=>{
 const state=instrumentState({source:'gps',kmh:67.6});
 assert.equal(state.value,68);
 assert.equal(state.max,240);
 assert.ok(Math.abs(state.angle-(-138+68/240*276))<1e-6);
 assert.ok(Math.abs(state.segments-68/240*20)<1e-6);
 assert.deepEqual(instrumentState({source:'obd',kmh:0}),{value:0,max:240,angle:-138,segments:0});
 assert.equal(instrumentState({source:'obd',kmh:360}).segments,20);
 assert.equal(instrumentState({source:'obd',kmh:241}).max,360);
});
test('unknown, expired or invalid sources never show zero on the instrument',()=>{
 for(const value of [null,{}, {source:'gps',kmh:NaN},{source:'gps',kmh:-1},{source:'gps',kmh:Infinity},{source:'gps',kmh:361},{source:'synthetic',kmh:60}]){
  assert.equal(instrumentState(value).value,null);
  assert.equal(instrumentState(value).segments,0);
 }
});
