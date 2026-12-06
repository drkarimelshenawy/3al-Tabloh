'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
require('../assets/core-services.js');
const source=fs.readFileSync('src/app/03-access-and-vehicles.part','utf8');
const extract=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
const ctx={T:(a,b)=>b,num:String};
vm.runInNewContext(extract('const FUEL_CNG=','function maintenanceChoice')+
 extract('async function fuelConsumptionMetrics','async function data(v)')+
 'globalThis.fuel={preferredFuelType,fuelEntryAmounts,fuelQuantities,fuelQuantitiesText,fuelUnit,fuelConsumptionMetrics};',ctx);
const {fuel}=ctx;
const base={vehicleId:'ev',recordedAt:'2026-12-01T08:00:00Z',odometer:100};
const gasoline={...base,id:'petrol',fuelType:'بنزين 92',liters:20,pricePerLiter:22.25,total:445};
const gas={...base,id:'gas',fuelType:'غاز طبيعي',quantity:12,quantityUnit:'m3',pricePerUnit:13,total:156};
const electric={...base,id:'charge',fuelType:'كهرباء',quantity:30,quantityUnit:'kWh',pricePerUnit:3.39,total:101.7};
const freeCharge={...electric,id:'free',pricePerUnit:0,total:0};
test('CNG, charging and legacy petrol retain separate quantities and labels',()=>{
 assert.equal(fuel.fuelQuantitiesText(fuel.fuelQuantities([gasoline,gas,electric,freeCharge])),'20 L · 12 m³ · 60 kWh');
 assert.equal(fuel.preferredFuelType({vehicleKind:'scooter_electric',preferredFuel:'بنزين 92'}),'كهرباء');
 assert.equal(fuel.preferredFuelType({vehicleKind:'car',preferredFuel:'غاز طبيعي'}),'غاز طبيعي');
 assert.equal(fuel.fuelEntryAmounts(30,3.39,0,'liters').total,101.7);
 assert.equal(fuel.fuelEntryAmounts(0,13,156,'amount').value,12);
 assert.equal(fuel.fuelEntryAmounts(30,0,0,'liters').total,0);
});
test('Consumption rates use the active dimension, and are not fabricated for mixed units',async()=>{
 const odos=[{reading:300}];
 assert.equal((await fuel.fuelConsumptionMetrics({},[gas],odos)).l100,6);
 assert.equal((await fuel.fuelConsumptionMetrics({},[electric],odos)).unit,'kWh');
 assert.equal((await fuel.fuelConsumptionMetrics({},[gasoline,gas,electric],odos)).l100,null);
});
test('Mixed legacy and new typed energy records survive backup validation',()=>{
 const stores={vehicles:[{id:'ev',currentOdometer:100}],odometerReadings:[],fuelEntries:[gasoline,gas,electric,freeCharge],
 maintenanceEntries:[],expenseEntries:[gasoline,gas,electric].map(f=>({...base,id:'expense-'+f.id,category:'وقود',amount:f.total,source:'fuel',sourceRef:f.id,auto:true})),documents:[],incidents:[],settings:[]};
 const backup={format:'3al-tabloh-backup',version:2,schemaVersion:6,stores};
 assert.deepEqual(TablohCore.validateBackup(backup,Object.keys(stores),6).fuelEntries,stores.fuelEntries);
 assert.throws(()=>TablohCore.validateRow('fuelEntries',{...gas,quantityUnit:'L'}),/invalid-energy-quantity/);
 assert.throws(()=>TablohCore.validateRow('fuelEntries',{...electric,total:100}),/invalid-energy-cost/);
 assert.throws(()=>TablohCore.validateRow('fuelEntries',{...gas,quantity:undefined}),/invalid-energy-quantity/);
});
