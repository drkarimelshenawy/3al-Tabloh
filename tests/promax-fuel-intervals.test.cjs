'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const s=fs.readFileSync('src/app/03-access-and-vehicles.part','utf8');
const extract=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const f=vm.runInNewContext(extract('const FUEL_CNG=','function maintenanceChoice')+extract('async function fuelConsumptionMetrics','async function data(v)')+';fuelConsumptionMetrics',{T:(ar,en)=>en,num:String});
const car={id:'car'},row=(odometer,liters,total,extra={})=>({vehicleId:'car',fuelType:'بنزين 92',odometer,liters,total,...extra});
const readings=(...values)=>values.map(reading=>({vehicleId:'car',reading}));
test('estimated intervals are disjoint; same-stop purchases are grouped',async()=>{
 const result=await f(car,[row(100,10,100),row(100,5,50),row(150,5,50)],readings(200));
 a.equal(result.l100,20);a.equal(result.cost100,200);
 a.equal(result.cycles.length,2);a.equal(result.cycles[0].endOdo,150);a.equal(result.cycles[1].endOdo,200);
});
test('full cycles use only purchases and actual costs inside their own boundaries',async()=>{
 const result=await f(car,[row(0,30,999),row(100,20,200,{isFull:true}),row(200,10,80),row(400,20,240,{isFull:true}),row(500,30,1000)],readings(700));
 a.equal(result.quality,'full');a.equal(result.l100,10);a.ok(Math.abs(result.cost100-320/3)<1e-10);a.equal(result.cycles.length,1);
});
test('real zero cost is preserved; unknown cost never turns into zero',async()=>{
 const ev={vehicleId:'car',fuelType:'كهرباء',odometer:100,quantity:20,total:0};
 a.equal((await f(car,[ev],readings(200))).cost100,0);
 a.equal((await f(car,[{...ev,total:null}],readings(200))).cost100,null);
});
test('separate vehicles and incompatible fuels cannot contaminate one consumption metric',async()=>{
 const r=await f(car,[row(100,10,100),row(100,999,999,{vehicleId:'other'})],[...readings(200),{vehicleId:'other',reading:120}]);
 a.equal(r.l100,10);
 a.equal((await f(car,[row(100,10,100),row(150,10,100,{fuelType:'سولار'})],readings(200))).quality,'mixed');
 a.equal((await f(car,[row(null,10,100)],readings(200))).l100,null);
});
test('unclosed purchases and ambiguous full boundaries cannot certify consumption',async()=>{
 a.equal((await f(car,[row(100,10,100)],[])).l100,null);
 const r=await f(car,[row(100,10,100,{isFull:true}),row(100,5,50),row(200,10,100,{isFull:true})],readings(300));
 a.equal(r.quality,'estimated');
});
test('reports display genuine zero cost and label estimated intervals honestly',()=>{
 const report=fs.readFileSync('src/app/05-vehicle-profile.part','utf8');
 a.ok(report.includes("cost100!==null?num(cost100)"));
 a.ok(report.includes("refuelling and odometer intervals"));
});
