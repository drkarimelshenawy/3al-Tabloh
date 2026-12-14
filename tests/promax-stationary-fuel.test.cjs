'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const {createTripFuelCollector,mergeTripFuel,validFuelAggregate,stationaryFuelEvidence}=require('../assets/trip-session.js');
const trip={id:'12345678-1234-4123-8123-123456789abc',vehicleId:'car',startedAt:10000};
const row=(start,litres,distanceKm)=>({start,end:start+2000,litres,distanceKm});
test('zero-speed endpoint intervals have separate fuel and time estimates',()=>{
 const x=mergeTripFuel(trip,null,[row(10000,.002,0),row(12000,.004,.02),row(14000,0,0)]);
 const b=stationaryFuelEvidence(x,trip);
 a.equal(b.stationaryMs,4000);a.equal(b.classifiedMs,6000);a.equal(b.litres,.002);a.equal(b.coveragePercent,100);
 a.ok(Math.abs(b.litresPerHour-1.8)<1e-10);a.equal(x.litres,.006);a.equal(validFuelAggregate(x,trip),true);
});
test('old aggregates stay unknown; only new intervals count towards classification',()=>{
 const old=mergeTripFuel(trip,null,[row(10000,.002,0)]);delete old.stationary;
 a.equal(validFuelAggregate(old,trip),true);a.equal(stationaryFuelEvidence(old,trip),null);
 const x=mergeTripFuel(trip,old,[row(10000,.002,0),row(12000,.002,0)]);
 a.equal(x.litres,.004);a.equal(x.stationary.litres,.002);a.equal(stationaryFuelEvidence(x,trip).coveragePercent,50);
 a.equal(Object.hasOwn(old,'stationary'),false);
});
test('moving-only samples report no zero-speed intervals and no rate',()=>{
 const x=mergeTripFuel(trip,null,[row(10000,.002,.03)]),b=stationaryFuelEvidence(x,trip);
 a.equal(b.stationaryMs,0);a.equal(b.litres,0);a.equal(b.litresPerHour,null);
});
test('reject invalid breakdown or foreign vehicle and preserve duplicate protection',()=>{
 const x=mergeTripFuel(trip,null,[row(10000,.002,0)]);
 for(const stationary of [{classifiedMs:3000,stationaryMs:2000,litres:.002},{classifiedMs:2000,stationaryMs:0,litres:.001},{classifiedMs:2000,stationaryMs:2000,litres:1},null]){
  a.equal(validFuelAggregate({...x,stationary},trip),false);
  a.throws(()=>mergeTripFuel(trip,{...x,stationary},[]),/trip-fuel-conflict/);
 }
 a.equal(stationaryFuelEvidence(x,{...trip,vehicleId:'other'}),null);
 a.deepEqual(mergeTripFuel(trip,x,[row(10000,.002,0)]),x);
});
test('actual streaming collector classifies zero endpoints but not a speed transition',()=>{
 const c=createTripFuelCollector();
 const samples=(timestamp,speed)=>[{pid:'5E',timestamp,reading:{value:3.6,unit:'L/h'}},{pid:'0D',timestamp,reading:{value:speed,unit:'km/h'}}];
 a.equal(c.sample(samples(10000,0),10000,10000),null);
 const a1=c.sample(samples(12000,0),12000,10000),a2=c.sample(samples(14000,36),14000,10000);
 const x=mergeTripFuel(trip,null,[a1,a2]);a.equal(x.stationary.stationaryMs,2000);a.equal(x.stationary.classifiedMs,4000);
 a.ok(Math.abs(x.stationary.litres-.002)<1e-12);
});
