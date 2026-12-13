'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createFinishParkingEvidence}=require('../assets/parking-ui.js');
const {createEngine}=require('../assets/parking-log.js');
test('parking after finish requires fresh stationary speed and two precise consistent GPS fixes',()=>{
 let now=100000;const gate=createFinishParkingEvidence(()=>now);
 const gps=(at,patch={})=>({phase:'tracking',kmh:0,fix:{lat:30,lon:31,accuracy:8,timestamp:at,...patch}});
 gate.observeGps(gps(now));gate.observeSpeed({source:'obd',kmh:0,timestamp:now});
 assert.equal(gate.read(now),null);
 now+=3000;gate.observeGps(gps(now));gate.observeSpeed({source:'obd',kmh:0,timestamp:now});assert.ok(gate.read(now));
 assert.equal(gate.read(now-5001),null);
 gate.observeSpeed({source:'obd',kmh:20,timestamp:now});assert.equal(gate.read(now),null);
 gate.observeGps(gps(now));now+=3000;gate.observeGps(gps(now,{approximatePermission:true}));gate.observeSpeed({source:'gps',kmh:0,timestamp:now});assert.equal(gate.read(now),null);
 gate.reset();gate.observeGps(gps(now));now+=3000;gate.observeGps(gps(now,{lon:32}));gate.observeSpeed({source:'gps',kmh:0,timestamp:now});assert.equal(gate.read(now),null);
 gate.reset();gate.observeGps(gps(now));now+=3000;gate.observeGps(gps(now));gate.observeSpeed({source:'gps',kmh:0,timestamp:now});assert.ok(gate.read(now));
 const ended=now;now+=5001;assert.equal(gate.read(ended),null);
});
test('automatic parking uses local-only existing journal and is idempotent with a transaction-time vehicle guard',async()=>{
 const state={rows:[],enabledOwner:'owner'},profile={email:'a@example.com',sub:'owner'},trip='12345678-1234-4123-8123-123456789abc';let vehicle='car',allowed=true;
 const engine=createEngine({store:async(fn)=>fn(state,profile,vehicle),sessionFactory:()=>({}),id:()=>trip,fetchImpl:()=>{throw Error('no remote calls')}});
 const row={vehicleId:'car',vehicleLabel:'Car',latitude:30,longitude:31,accuracy:8,parkedAt:'2026-12-13T10:00:00Z'};
 const first=await engine.saveAfterTrip(row,trip,()=>allowed);
 assert.equal(first.syncStatus,'local');assert.equal(first.autoTripId,undefined);
 await engine.saveAfterTrip(row,trip,()=>allowed);assert.equal(state.rows.length,1);
 vehicle='other';await assert.rejects(()=>engine.saveAfterTrip(row,trip,()=>allowed),/parking-vehicle-changed/);
 vehicle='car';allowed=false;await assert.rejects(()=>engine.saveAfterTrip(row,trip,()=>allowed),/parking-auto-invalid/);
 assert.equal(state.rows.length,1);
});
