'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {tripInspectionWindow,tripInspectionSummaries,readTripInspections}=require('../assets/trip-session.js');
const trip={phase:'finished',vehicleId:'car-a',startedAt:1900000000000,endedAt:1900000600000};
const report=(id,at,storedDtc=[],opts={})=>({id,at,storedDtc,...opts});
test('only a completed trip with a valid interval and matching active vehicle can be associated',()=>{
 assert.deepEqual(tripInspectionWindow(trip,'car-a'),{startedAt:trip.startedAt,endedAt:trip.endedAt});
 for(const candidate of [{...trip,phase:'running'},{...trip,phase:'paused'},{...trip,unavailable:true},{...trip,endedAt:null},{...trip,endedAt:trip.startedAt},{...trip,startedAt:NaN}]){
  assert.equal(tripInspectionWindow(candidate,'car-a'),null);
 }
 assert.equal(tripInspectionWindow(trip,'car-b'),null);
});
test('association is bounded, time-scoped, ordered, and does not expose private input',()=>{
 const rows=tripInspectionSummaries(trip,'car-a',[
  report('early',trip.startedAt-1,['P0300']),report('late',trip.endedAt+1,['P0300']),
  report('other',trip.startedAt+5,['P0300'],{vehicleId:'car-b'}),
  report('first',trip.startedAt,[]),report('last',trip.endedAt,['P0300','P0300','P0133'],{vin:'private',raw:'private'}),
  report('last',trip.endedAt,['P0420'])
 ]);
 assert.deepEqual(rows,[{at:trip.endedAt,status:'codes',count:2},{at:trip.startedAt,status:'none-reported',count:0}]);
 assert.doesNotMatch(JSON.stringify(rows),/P0300|car-a|first|private/);
 assert.deepEqual(tripInspectionSummaries(trip,'car-a',[]),[]);
});
test('partial and missing scans never look like complete empty stored-code responses',()=>{
 const rows=tripInspectionSummaries(trip,'car-a',[
  report('partial',trip.startedAt+3,[],{dtcEvidence:{storedDtc:{partial:true}}}),
  report('missing',trip.startedAt+2,null),report('malformed',trip.startedAt+1,['not a DTC'])
 ]);
 assert.deepEqual(rows.map(x=>x.status),['partial','unverified','unverified']);
});
test('queries only active vehicle, and suppresses result when vehicle or display permission changes',async()=>{
 let active='car-b',allowed=true,loads=[];
 const p={current:async()=>active,listInspections:async v=>{loads.push(v);return [report('sample',trip.startedAt)]}};
 assert.equal(await readTripInspections(trip,p,()=>allowed),null);assert.deepEqual(loads,[]);
 active='car-a';assert.equal((await readTripInspections(trip,p,()=>allowed))[0].status,'none-reported');assert.deepEqual(loads,['car-a']);
 const changed={...p,listInspections:async()=>{active='car-b';return [report('sample',trip.startedAt)]}};
 assert.equal(await readTripInspections(trip,changed,()=>allowed),null);
 active='car-a';const hidden={...p,listInspections:async()=>{allowed=false;return [report('sample',trip.startedAt)]}};
 assert.equal(await readTripInspections(trip,hidden,()=>allowed),null);
});
