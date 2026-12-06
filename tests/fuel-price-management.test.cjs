'use strict';
const fs=require('node:fs'),test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const source=fs.readFileSync('src/app/03-access-and-vehicles.part','utf8');
const body=source.slice(source.indexOf('const APP_CORE_FUEL_TYPES'),source.indexOf('function queueFuelPriceSettings'));
const FUEL_CNG='غاز طبيعي',FUEL_ELECTRIC='كهرباء',P80='بنزين 80',P92='بنزين 92',P95='بنزين 95',D='سولار';
const merge=vm.runInNewContext(body+';mergeFuelPriceSettings',{FUEL_CNG,FUEL_ELECTRIC,FUEL_TYPES:[P80,P92,P95,D,FUEL_CNG,FUEL_ELECTRIC]});
const official=(revision=1,publishedAt=2000,prices={petrol80:17,petrol92:18,petrol95:19,diesel:16,cng:8})=>({type:'official',data:{revision,publishedAt,effectiveAt:publishedAt,prices}});
const rows=(x)=>[{value:x.values,updatedAt:new Date(5000).toISOString()},{value:x.meta}];
test('official publication writes all five combustible defaults but never the electric charging price',()=>{
 const previous={value:{[P80]:9,[FUEL_ELECTRIC]:3.5},updatedAt:new Date(1000).toISOString()};
 const r=merge(previous,null,official(),3000);
 assert.equal(r.official,true);assert.equal(r.priceChanged,true);assert.equal(r.values[P80],17);
 assert.equal(r.values[P92],18);assert.equal(r.values[P95],19);assert.equal(r.values[D],16);
 assert.equal(r.values[FUEL_CNG],8);assert.equal(r.values[FUEL_ELECTRIC],3.5);assert.equal(previous.value[P80],9);
});
test('latest valid edit wins per fuel, including delayed delivery and subsequent publication',()=>{
 const manual=merge(null,null,{type:'manual',changes:{[P92]:22,[P80]:21},editedAt:2500},2500);
 const delayed=merge(...rows(manual),official(),3000);
 assert.equal(delayed.values[P92],22);assert.equal(delayed.values[P80],21);assert.equal(delayed.values[P95],19);
 const newer=merge(...rows(delayed),official(2,3000),3000);
 assert.equal(newer.values[P92],18);
 const outOfOrder=merge(...rows(newer),{type:'manual',changes:{[P92]:25},editedAt:2700},5000);
 assert.equal(outOfOrder.values[P92],18);
 const later=merge(...rows(newer),{type:'manual',changes:{[P92]:25},editedAt:3200},5000);
 assert.equal(later.values[P92],25);assert.equal(later.values[P80],17);
});
test('legacy local settings newer than publication, rollbacks, and partial or invalid prices are preserved',()=>{
 const legacy={value:{[P80]:12,[P92]:0},updatedAt:new Date(2500).toISOString()};
 const r=merge(legacy,null,official(),3000);
 assert.equal(r.values[P80],12);assert.equal(r.values[P92],18);
 for(const action of [official(),official(2,1000),official(2,3000,{petrol80:17,petrol92:0,petrol95:18,diesel:16,cng:8}),official(2,3000,{petrol80:17})]){
  const ignored=merge(...rows(r),action,4000);assert.equal(ignored.metaChanged,false);assert.equal(ignored.values[P80],12);
 }
});
test('notice is consumed only by refuel and only once per accepted fuel revision',()=>{
 const r=merge(null,null,official(),3000);
 const noticed=merge(...rows(r),{type:'notice'},4000);
 assert.equal(noticed.notice.revision,1);
 const replay=merge(...rows(noticed),{type:'notice'},5000);assert.equal(replay.notice,null);
 const fresh=merge(...rows(replay),official(2,5000),5000);
 assert.equal(merge(...rows(fresh),{type:'notice'},5500).notice.revision,2);
});
test('sync writes only the current settings, and the first refuel notice excludes electric vehicles',()=>{
 const body=source.slice(source.indexOf('async function updateFuelPriceSettings'),source.indexOf('async function fuelPrices'));
 assert.match(body,/transaction\(\['settings'\],'readwrite'\)/);assert.doesNotMatch(body,/fuelEntries|expenseEntries/);
 const workflow=fs.readFileSync('src/app/08-service-workflows.part','utf8');
 assert.match(workflow,/electricOnly\|\|f\.fuelType\.value===FUEL_ELECTRIC/);
 assert.match(workflow,/updateFuelPriceSettings\(\{type:'notice',isActive:/);
});
