'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {tripCaptureEvidence,readTripCaptureEvidence,sampledFuelCost}=require('../assets/trip-session.js');
const analytics=require('../cockpit/obd-transports.js');
const now=100000,trip={phase:'finished',vehicleId:'car',startedAt:10000,endedAt:20000};
const capture=(a,b)=>({startedAt:a,rows:[{at:a,pid:'5E',value:6,unit:'L/h'},{at:a,pid:'0D',value:60,unit:'km/h'},{at:b,pid:'5E',value:6,unit:'L/h'},{at:b,pid:'0D',value:60,unit:'km/h'}]});
test('matches only in-window samples and never joins separate captures or extrapolates',()=>{
 const result=tripCaptureEvidence(trip,'car',[capture(10000,12000),capture(15000,17000),capture(19000,21000)],analytics,now);
 assert.equal(result.used,2);assert.equal(result.fuel.coveredMs,4000);assert.equal(result.patterns.coveredMs,4000);
 assert.ok(Math.abs(result.fuel.litresPer100Km-10)<1e-9);
 assert.ok(Math.abs(sampledFuelCost(result,20)-6*4000/3600000*20)<1e-9);
 assert.equal(sampledFuelCost(result,0),null);assert.equal(sampledFuelCost(result,'20'),null);
 assert.equal(tripCaptureEvidence(trip,'other',[],analytics,now),null);
 assert.equal(tripCaptureEvidence(trip,'car',[capture(9000,21000)],analytics,now).fuel,null);
});
test('all overlapping windows are excluded, distinct windows remain',()=>{
 const result=tripCaptureEvidence(trip,'car',[capture(10000,13000),capture(12000,14000),capture(16000,18000)],analytics,now);
 assert.equal(result.omitted,2);assert.equal(result.used,1);assert.equal(result.fuel.coveredMs,2000);
 assert.doesNotMatch(JSON.stringify(result),/vehicleId|startedAt|rows/);
});
test('vehicle change during asynchronous read discards the result',async()=>{
 let vehicle='car';const profiles={current:async()=>vehicle,listLiveCaptures:async()=>[{startedAt:10000}],loadLiveCapture:async()=>{vehicle='other';return capture(10000,12000)}};
 assert.equal(await readTripCaptureEvidence(trip,profiles,analytics,()=>true,now),null);
 vehicle='car';profiles.loadLiveCapture=async()=>capture(10000,12000);
 assert.equal((await readTripCaptureEvidence(trip,profiles,analytics,()=>true,now)).used,1);
 assert.equal(await readTripCaptureEvidence(trip,profiles,analytics,()=>false,now),null);
});
