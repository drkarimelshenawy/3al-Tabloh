'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFix,canSaveFix,parkingMotion,sameVehicle}=require('../assets/parking-ui.js');
const fix=(timestamp,accuracy=20)=>readFix({timestamp,coords:{latitude:30.06,longitude:31.22,accuracy,speed:0}},timestamp);
test('ordinary parking evidence rejects reordered, repeated and excessively separated fixes',()=>{
 assert.equal(canSaveFix(fix(20000),fix(19000)),false);
 assert.equal(canSaveFix(fix(20000),fix(20000)),false);
 assert.equal(canSaveFix(fix(20000),fix(35001)),false);
 assert.equal(canSaveFix(fix(20000),fix(23000)),true);
});
test('parking consumes acquisition time, not the speed UI repaint time',()=>{
 const sample={source:'obd',kmh:40,timestamp:20000};
 assert.deepEqual(parkingMotion(sample,23000),{at:20000,kmh:40});
 assert.equal(parkingMotion(sample,25001),null);
 assert.equal(parkingMotion({...sample,source:'gps'},35001),null);
 for(const invalid of [null,{kmh:40},{...sample,timestamp:25000},{...sample,kmh:Infinity},{...sample,source:'unknown'}])assert.equal(parkingMotion(invalid,23000),null);
});
test('parking selection must remain the same known vehicle through capture',()=>{
 const a={vehicleId:'car-a',vehicleLabel:'Car A'};
 assert.equal(sameVehicle(a,{vehicleId:'car-a',vehicleLabel:'Renamed'}),true);
 assert.equal(sameVehicle(a,{vehicleId:'car-b'}),false);
 assert.equal(sameVehicle(a,null),false);
 assert.equal(sameVehicle({},{}),false);
 const fs=require('node:fs'),path=require('node:path');
 const source=fs.readFileSync(path.join(__dirname,'../assets/parking-ui.js'),'utf8');
 assert.ok(source.indexOf('const car=selected?selected():await vehicle()')<source.indexOf('const place=await locate'));
 assert.ok(source.includes("if(!sameVehicle(car,verified))throw Error('vehicle-changed')"));
 assert.ok(source.includes('accuracyText(row)'));
});
