'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{scanTransition,nextNotice}=require('../cockpit/smart-obd-alerts.js');

test('scan transition ignores a scan that names no vehicle',()=>{
 assert.deepEqual(scanTransition(null,{}),{baseline:null,notice:null});
 assert.deepEqual(scanTransition(null,{vehicleId:''}),{baseline:null,notice:null});
 assert.deepEqual(scanTransition(null,null),{baseline:null,notice:null});
 assert.deepEqual(scanTransition(null,{vehicleId:42,storedDtc:[]}),{baseline:null,notice:null});
});

test('the first complete scan becomes the baseline without raising a notice',()=>{
 const result=scanTransition(null,{vehicleId:'car-1',mil:false,storedDtc:['P0300','P0300'],storedPartial:false});
 assert.deepEqual(result,{baseline:{vehicleId:'car-1',mil:false,codes:['P0300']},notice:null});
});

test('a stored code that was not in the previous scan raises new-codes',()=>{
 const result=scanTransition({vehicleId:'car-1',mil:false,codes:['P0300']},{vehicleId:'car-1',mil:false,storedDtc:['P0300','P0420'],storedPartial:false});
 assert.equal(result.notice,'new-codes');
 assert.deepEqual(result.baseline.codes,['P0300','P0420']);
});

test('a code that disappeared is not a new notice',()=>{
 const result=scanTransition({vehicleId:'car-1',mil:false,codes:['P0300','P0420']},{vehicleId:'car-1',mil:false,storedDtc:['P0300'],storedPartial:false});
 assert.equal(result.notice,null);
 assert.deepEqual(result.baseline.codes,['P0300']);
});

test('an illuminated MIL is reported before a new code',()=>{
 const result=scanTransition({vehicleId:'car-1',mil:false,codes:['P0300']},{vehicleId:'car-1',mil:true,storedDtc:['P0300','P0420'],storedPartial:false});
 assert.equal(result.notice,'mil');
 assert.equal(result.baseline.mil,true);
});

test('a partial scan keeps the known codes and never claims a new one',()=>{
 const result=scanTransition({vehicleId:'car-1',mil:false,codes:['P0300']},{vehicleId:'car-1',mil:false,storedDtc:['P0300','P0420'],storedPartial:true});
 assert.deepEqual(result,{baseline:{vehicleId:'car-1',mil:false,codes:['P0300']},notice:null});
});

test('a malformed code list cannot replace a known baseline',()=>{
 const result=scanTransition({vehicleId:'car-1',mil:false,codes:['P0300']},{vehicleId:'car-1',mil:false,storedDtc:['P0300','BAD'],storedPartial:false});
 assert.deepEqual(result.baseline.codes,['P0300']);
 assert.equal(result.notice,null);
});

test('a scan from another vehicle never inherits the previous vehicle state',()=>{
 const result=scanTransition({vehicleId:'car-1',mil:true,codes:['P0300']},{vehicleId:'car-2',mil:false,storedDtc:['P0420'],storedPartial:false});
 assert.deepEqual(result,{baseline:{vehicleId:'car-2',mil:false,codes:['P0420']},notice:null});
});

test('an unreadable MIL carries forward instead of being reported as clean',()=>{
 const result=scanTransition({vehicleId:'car-1',mil:true,codes:['P0300']},{vehicleId:'car-1',storedDtc:['P0300'],storedPartial:false});
 assert.equal(result.baseline.mil,true);
 assert.equal(result.notice,null);
});

test('next notice only speaks for verified state changes on the same vehicle',()=>{
 assert.equal(nextNotice(null,{connected:false}),null,'a disconnect with no previous state is not news');
 assert.equal(nextNotice({connected:true,vehicleId:'car-1'},{connected:false,vehicleId:'car-1'},true),'disconnect');
 assert.equal(nextNotice({connected:true,vehicleId:'car-1'},{connected:false,vehicleId:'car-1'},false),null,'a parked disconnect is not worth interrupting the driver');
 assert.equal(nextNotice({connected:true,vehicleId:'car-1',mil:false},{connected:true,vehicleId:'car-1',mil:true},false),'mil');
 assert.equal(nextNotice({connected:true,vehicleId:'car-1',storedDtcCount:1},{connected:true,vehicleId:'car-1',storedDtcCount:2},false),'new-codes');
 assert.equal(nextNotice({connected:true,vehicleId:'car-1',storedDtcCount:2},{connected:true,vehicleId:'car-1',storedDtcCount:1},false),null,'codes that were cleared are not a new fault');
 assert.equal(nextNotice({connected:true,vehicleId:'car-1',mil:true},{connected:true,vehicleId:'car-2',mil:true},false),null);
});
