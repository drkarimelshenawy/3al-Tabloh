'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {choose}=require('../cockpit/speed-source.js');
test('Auto falls back when OBD expires, including reliable zero speed',()=>{
 const readings={obd:{kmh:0,timestamp:10000},gps:{kmh:32,timestamp:11000}};
 assert.deepEqual(choose('auto',readings,12000),{source:'obd',kmh:0});
 assert.deepEqual(choose('auto',readings,16000),{source:'gps',kmh:32});
 assert.equal(choose('auto',readings,27000),null);
});
test('manual source never silently falls back or accepts invalid/future readings',()=>{
 const gps={kmh:32,timestamp:11000};
 assert.equal(choose('obd',{gps},12000),null);
 for(const kmh of [null,NaN,-1,Infinity,'50',361])assert.equal(choose('gps',{gps:{kmh,timestamp:11000}},12000),null);
 assert.equal(choose('gps',{gps},10000),null);
});
