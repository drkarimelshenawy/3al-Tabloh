'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {vehicleHealthSnapshot:h}=require('../cockpit/obd-transports.js');
const decoder=require('../diagnostics/obd-pid-core.js');
const empty={storedDtc:[],pendingDtc:[],permanentDtc:[],readiness:{mil:false}};
test('connected is not healthy and incomplete coverage never claims no codes',()=>{
 assert.equal(h().status,'disconnected');
 assert.equal(h({connected:true}).status,'not-scanned');
 assert.equal(h({connected:true,report:empty}).status,'no-codes-observed');
 for(const report of [{...empty,pendingDtc:null},{...empty,readiness:null},{...empty,storedDtc:['invalid']},{...empty,dtcEvidence:{storedDtc:{partial:true}}}])assert.equal(h({connected:true,report}).status,'incomplete');
});
test('verified codes or MIL are retained even when another response is missing',()=>{
 const result=h({connected:true,report:{...empty,storedDtc:['P0300','P0300'],pendingDtc:null,dtcEvidence:{storedDtc:{partial:true}}},scanAt:100});
 assert.equal(result.status,'review');assert.deepEqual(result.scan[0],{key:'storedDtc',codes:['P0300'],state:'partial'});assert.equal(result.scanAt,100);
 assert.equal(h({connected:true,report:{...empty,readiness:{mil:true}}}).status,'review');
});
test('fresh real zero is shown but stale, missing and unsupported values are not',()=>{
 const samples=[{pid:'05',timestamp:10000,reading:decoder.decode('05','410582')},{pid:'0C',timestamp:10000,reading:decoder.decode('0C','410C0000')},{pid:'42',timestamp:4000,reading:decoder.decode('42','414236B0')},{pid:'2F',timestamp:10000,reading:null}];
 const result=h({connected:true,samples,supported:new Set(['05','0C','42','2F','04']),now:10000});
 assert.deepEqual(result.readings.map(r=>[r.pid,r.state,r.value]),[['05','live',90],['0C','live',0],['42','stale',null],['2F','missing',null],['04','waiting',null],['0F','unsupported',null]]);
});
test('disconnect and a new scan hide previous results and timestamp',()=>{
 for(const args of [{connected:false},{connected:true,scanning:true}]){
  const result=h({...args,report:empty,scanAt:100});
  assert.deepEqual(result.scan,[]);assert.equal(result.scanAt,null);assert.equal(result.mil,null);
 }
});

test('live chart statistics retain actual zero and exclude invalid samples',()=>{
 const {liveSeriesStats}=require('../cockpit/obd-transports.js');
 assert.deepEqual(liveSeriesStats([0,20,40,null,NaN]),{count:3,min:0,max:40,mean:20});
 assert.equal(liveSeriesStats([]),null);
 assert.deepEqual(liveSeriesStats([0]),{count:1,min:0,max:0,mean:0});
});
