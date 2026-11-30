'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {choose,latest}=require('../cockpit/speed-source.js');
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

test('independent GPS producers preserve freshest valid reading when another stops',()=>{
 const trip={kmh:20,timestamp:11000},watch={kmh:25,timestamp:12000};
 const producers={trip,watch,navigation:{kmh:40,timestamp:30000}};
 assert.equal(latest('gps',producers,13000),watch);
 producers.watch={kmh:null,timestamp:13000};
 assert.equal(latest('gps',producers,13000),trip);
 assert.equal(latest('gps',producers,27000),null);
});
