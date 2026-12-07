'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const {dayValue,findNext}=require('../assets/autohome-maintenance-card.js');
const car={id:'current',currentOdometer:14000},today='2026-12-07';
const row=(id,status,extra={})=>({id,status,vehicleId:car.id,...extra});
test('uses only active-vehicle plans and valid next due values',()=>{
 const next=findNext(car,[row('other','planned',{vehicleId:'other',nextDueDate:'2026-01-01'}),row('complete','completed'),row('bad','planned',{nextDueDate:'2026-02-31'}),row('planned','planned',{nextDueOdometer:14450,nextDueDate:'2026-12-15'})],[],today);
 assert.equal(next.row.id,'planned');assert.equal(next.km,450);assert.equal(next.days,8);assert.equal(next.overdue,false);
 assert.equal(dayValue('2026-02-29'),null);
});
test('uses scheduled next point from completed periodic service and prioritizes overdue',()=>{
 const next=findNext(car,[row('future','planned',{nextDueDate:'2026-12-10'}),row('next','completed',{nextDueDate:'2026-12-06',maintenanceKind:'periodic'})],[],today);
 assert.equal(next.row.id,'next');assert.equal(next.days,-1);assert.equal(next.overdue,true);
});
test('empty, unknown odometer and uncalibrated smart plans are never misrepresented',()=>{
 const smart=[row('no-data','smart',{needsCalibration:true,nextDueOdometer:1}),row('estimate','smart',{estimated:true,nextDueDate:'2026-12-15'})];
 assert.equal(findNext({...car,currentOdometer:0},[row('km','planned',{nextDueOdometer:18000})],smart,today).row.id,'estimate');
 assert.equal(findNext({...car,currentOdometer:0},[row('km','planned',{nextDueOdometer:18000})],[],today).km,null);
 assert.equal(findNext(car,[],[smart[0]],today),null);
 assert.equal(findNext(null,[],[],today),null);
});
test('a due point exactly at the odometer is not overdue',()=>{
 const next=findNext(car,[row('now','planned',{nextDueOdometer:14000})],[],today);
 assert.equal(next.km,0);assert.equal(next.overdue,false);
});
