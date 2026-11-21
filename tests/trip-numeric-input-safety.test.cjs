'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const core=require('../trips/trip-core.js');
const base={id:'t',vehicleId:'v',date:'2026-11-21',from:'A',to:'B',purpose:'work',startOdo:10,endOdo:20,parkingCost:0,tollCost:0};
test('numeric coercion cannot manufacture odometer or estimated distances',()=>{
 for(const value of [true,false,{},[],[42],'   ','0x10','1e2','Infinity','NaN']){
   assert.throws(()=>core.validate({...base,startOdo:value}),/invalid-odometer/);
   assert.throws(()=>core.validate({...base,startOdo:null,endOdo:null,manualDistanceKm:value}),/invalid-distance/);
 }
});
test('decimal form strings and actual numbers remain supported',()=>{
 assert.equal(core.distance(core.validate({...base,startOdo:'100',endOdo:'120'})).km,20);
 assert.equal(core.distance(core.validate({...base,startOdo:null,endOdo:null,manualDistanceKm:'12.50'})).km,12.5);
 assert.equal(core.distance(core.validate({...base,startOdo:100,endOdo:120})).km,20);
});
test('corrupt imported numeric values quarantine journal and block mutation',()=>{
 const bad={version:1,revision:2,entries:[{...base,startOdo:true,endOdo:20}]};
 assert.equal(core.validateJournal(bad,'v').invalidCount,1);
 assert.throws(()=>core.nextJournal(bad,{type:'delete',id:'t'},'v'),/journal-corrupt/);
});
