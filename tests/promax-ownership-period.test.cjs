'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const fs=require('node:fs');
require('../assets/core-services.js');
const core=globalThis.TablohCore,from=new Date('2026-12-01T00:00:00Z'),to=new Date('2026-12-15T12:00:00Z');
const at=n=>'2026-12-'+String(n).padStart(2,'0')+'T08:00:00Z';
const odo=(d,reading,vehicleId='a')=>({recordedAt:typeof d==='number'?at(d):d,reading,vehicleId});
test('selected period never inherits distance traveled before it or after now',()=>{
 const rows=[odo('2026-11-28T08:00:00Z',100),odo(2,300),odo(9,'380'),odo(28,900),odo(14,5000,'b')];
 a.deepEqual(core.recordedOdometerDistance('a',rows,from,to),{km:80,intervals:1,conflicts:0});
 a.equal(core.recordedOdometerDistance('b',rows,from,to).km,null);
 a.equal(core.recordedOdometerDistance('a',rows,from,at(2)).km,null);
});
test('real zero is retained; malformed values and contradictory meter readings cannot invent distance',()=>{
 a.deepEqual(core.recordedOdometerDistance('a',[odo(4,0),odo(7,0)],from,to),{km:0,intervals:1,conflicts:0});
 const rows=[odo(4,400),odo(4,450),odo(6,500),odo(7,null),odo(8,600),odo(9,50),odo(11,70)];
 a.deepEqual(core.recordedOdometerDistance('a',rows,from,to),{km:20,intervals:1,conflicts:3});
 a.equal(core.recordedOdometerDistance('a',[odo(4,false),odo(7,0)],from,to).km,null);
});
test('period filters run after de-duplication and exclude planned work and other vehicles',()=>{
 const f=(id,d,total,vehicleId='a')=>({id,vehicleId,recordedAt:at(d),total});
 const e=(id,d,amount,source,sourceRef)=>({id,vehicleId:'a',recordedAt:at(d),amount,source,sourceRef});
 const sets={
  fuels:[f('linked',4,100),f('real',5,120),f('other',5,999,'b'),f('future',28,999)],
  exp:[{...e('older',1,100,'fuel','linked'),recordedAt:'2026-11-29T08:00:00Z'},e('road',6,20),e('planned-charge',5,777,'maintenance','job')],
  maint:[{...f('job',5,999),status:'planned'},{...f('done',6,50),status:'completed'}],
  odos:[odo(4,500),odo(6,600),odo(28,900)]
 };
 const before=JSON.stringify(sets);
 const r=core.recordedVehicleReport('a',sets,from,to);
 a.equal(r.finances.fuel,120);a.equal(r.finances.maintenance,50);a.equal(r.finances.total,190);
 a.deepEqual(r.rows.maint.map(x=>x.id),['done']);
 a.deepEqual(r.rows.fuels.map(x=>x.id),['linked','real']);a.equal(r.rows.odos.length,2);
 a.equal(r.distance.km,100);a.equal(JSON.stringify(sets),before);
});
test('dashboard and print call the same scoped report; no data is not zero',()=>{
 const dash=fs.readFileSync('src/app/05-vehicle-profile.part','utf8'),pdf=fs.readFileSync('assets/vehicle-report.mjs','utf8');
 a.match(dash,/TablohCore\.recordedVehicleReport/);a.match(pdf,/TablohCore\.recordedVehicleReport/);
 a.match(dash,/fuelConsumptionMetrics\(v,fuels,periodOdos\)/);a.match(pdf,/fuelConsumptionMetrics\(v,s\.fuels,s\.odos\)/);
 a.match(dash,/km===null\?'—'/);a.match(pdf,/x\.distance===null\?'—'/);
});
test('purchase breakdown separates fuel families even if measured in the same unit',()=>{
 const input=[
  {fuelType:'بنزين 80',liters:12},{fuelType:'بنزين 92',quantity:9},
  {fuelType:'سولار',liters:5},{fuelType:'غاز طبيعي',quantity:8},
  {fuelType:'كهرباء',quantity:11},{fuelType:'كهرباء',liters:100},
  {fuelType:'legacy unknown',liters:500}
 ];
 a.deepEqual(core.recordedEnergyPurchases(input),[
  {family:'cng',unit:'m3',quantity:8},{family:'diesel',unit:'L',quantity:5},
  {family:'electric',unit:'kWh',quantity:11},{family:'petrol',unit:'L',quantity:21}
 ]);
});
