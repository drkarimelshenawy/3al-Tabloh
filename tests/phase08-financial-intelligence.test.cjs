'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
require('../assets/core-services.js');
const {intelligencePeriods,maintenanceUsageEstimate}=globalThis.TablohCore;
const now=new Date(2026,11,13,12),day=n=>{const d=new Date(now);d.setDate(d.getDate()+n);return d.toISOString()};
const car={id:'car-a',currentOdometer:2000};
const fuel=(id,offset,odometer,liters=20,full=true)=>({id,vehicleId:car.id,recordedAt:day(offset),odometer,liters,total:liters*10,fuelType:'بنزين 92',isFull:full});
const inputs=()=>({fuels:[fuel('p1',-57,100),fuel('p2',-40,400,30),fuel('r1',-27,700),fuel('r2',-20,850,10,false),fuel('r3',-8,1100,30),fuel('today',0,1500),{...fuel('other',-5,1800),vehicleId:'car-b'}],exp:[{id:'linked',vehicleId:car.id,source:'fuel',sourceRef:'r3',amount:300,recordedAt:day(-8)}],maint:[{id:'plan',vehicleId:car.id,status:'planned',total:9000,recordedAt:day(-8)}],docs:[],inc:[]});
test('two disjoint complete 30-day periods scope vehicle, deduplicate linked fuel and exclude planned cost',()=>{
 const data=inputs(),x=intelligencePeriods(car,data,now);
 assert.equal(x.recent.refuels,3);
 assert.equal(x.previous.refuels,2);
 assert.equal(x.recent.totals.fuel,600);
 assert.equal(x.recent.totals.maintenance,0);
 assert.equal(x.previous.totals.total,500);
 assert.equal(x.costChange,100);
 assert.equal(x.recent.energy.per100,10);
 assert.equal(x.previous.energy.per100,10);
 assert.equal(x.consumptionChange,0);
 assert.equal(data.fuels.length,7);
});
test('mixed fuel types, duplicate readings, unfinished fills and empty periods do not create a comparable rate',()=>{
 let data=inputs();data.fuels[4].fuelType='بنزين 95';
 assert.equal(intelligencePeriods(car,data,now).recent.energy,null);
 data=inputs();data.fuels[4].odometer=850;
 assert.equal(intelligencePeriods(car,data,now).recent.energy,null);
 data=inputs();data.fuels[4].isFull=false;
 assert.equal(intelligencePeriods(car,data,now).recent.energy,null);
 const empty=intelligencePeriods(car,{},now);
 assert.equal(empty.costChange,null);assert.equal(empty.consumptionChange,null);
});
test('maintenance estimate uses current vehicle readings and explicit planned odometer, without changing schedule',()=>{
 const odos=[{vehicleId:car.id,reading:1000,recordedAt:day(-40)},{vehicleId:car.id,reading:1500,recordedAt:day(-20)},{vehicleId:car.id,reading:2000,recordedAt:day(-1)}];
 const plans=[{vehicleId:car.id,status:'planned',nextDueOdometer:2500},{vehicleId:'car-b',status:'planned',nextDueOdometer:2010}];
 const result=maintenanceUsageEstimate(car,odos,plans,+now);
 assert.equal(result.remainingKm,500);assert.ok(result.estimatedDays>=19&&result.estimatedDays<=20);
 assert.equal(plans[0].nextDueOdometer,2500);
 assert.equal(maintenanceUsageEstimate({...car,currentOdometer:2100},odos,plans,+now),null);
 assert.equal(maintenanceUsageEstimate(car,odos.slice(0,2),plans,+now),null);
 assert.equal(maintenanceUsageEstimate(car,[...odos,{vehicleId:car.id,reading:900,recordedAt:day(-10)}],plans,+now),null);
});
test('existing reports surface uses read-only intelligence helpers',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const source=fs.readFileSync(path.join(__dirname,'../assets/app.js'),'utf8')+fs.readFileSync(path.join(__dirname,'../intelligence/report-renderer.js'),'utf8');
 assert.ok(source.includes('TablohCore.intelligencePeriods(v,{...allData,odos},nowD)'));
 assert.ok(source.includes('TablohCore.maintenanceUsageEstimate(v,odos,allData.maint,+nowD)'));
 assert.ok(source.includes('${insightHtml}${usageHtml}'));
});
