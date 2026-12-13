'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createTripFuelCollector,mergeTripFuel,validFuelAggregate}=require('../assets/trip-session.js');
const trip={id:'12345678-1234-4123-8123-123456789abc',vehicleId:'car',startedAt:10000};
function samples(at,flow=6,speed=60){return [{pid:'5E',timestamp:at,reading:{value:flow,unit:'L/h'}},{pid:'0D',timestamp:at,reading:{value:speed,unit:'km/h'}}]}
test('streaming collector never extrapolates stale, repeated or missing evidence',()=>{
 const c=createTripFuelCollector();
 assert.equal(c.sample(samples(10000),10000,10000),null);
 assert.equal(c.sample(samples(10000),10000,10000),null);
 const row=c.sample(samples(12000),12000,10000);assert.equal(row.end-row.start,2000);assert.ok(Math.abs(row.litres-6*2000/3600000)<1e-12);
 assert.equal(c.sample(samples(18000),18000,10000),null);
 assert.equal(c.sample(samples(18000,7),18000,10000),null);
 assert.equal(c.sample(samples(20000),20000,10000),null);
 assert.equal(c.sample([],21000,10000),null);
 assert.equal(c.sample(samples(22000),22000,10000),null);
 assert.equal(c.sample(samples(23000),29000,10000),null);
});
test('durable aggregate never counts overlap twice or crosses trip scope',()=>{
 const row={start:10000,end:12000,litres:.003,distanceKm:.03},next={start:14000,end:16000,litres:.003,distanceKm:.03};
 const a=mergeTripFuel(trip,null,[row]);assert.equal(a.coveredMs,2000);
 const b=mergeTripFuel(trip,a,[row,next]);assert.equal(b.coveredMs,4000);assert.equal(b.intervals,2);
 assert.equal(validFuelAggregate(b,trip),true);assert.equal(validFuelAggregate(b,{...trip,vehicleId:'other'}),false);
 assert.throws(()=>mergeTripFuel({...trip,vehicleId:'other'},b,[]),/trip-fuel-conflict/);
 assert.throws(()=>mergeTripFuel(trip,b,[{...row,litres:999}]),/trip-fuel-invalid/);
});
