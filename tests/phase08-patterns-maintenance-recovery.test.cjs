'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {drivingPatternEvidence}=require('../cockpit/obd-transports.js');
const {createNetworkRecoveryGate}=require('../cockpit/gps-speed.js');
require('../assets/core-services.js');
const {maintenanceUsageEstimate,maintenanceScheduleOutlook}=globalThis.TablohCore;
test('saved OBD patterns classify only covered distinct speed intervals, not driver behavior',()=>{
 const p=(at,value)=>({pid:'0D',unit:'km/h',at,value});
 const rows=[p(10000,0),p(11000,0),p(12000,18),p(13000,36),p(14000,18),p(21000,0),p(22000,0)];
 const result=drivingPatternEvidence(rows);
 assert.equal(result.coveredMs,5000);assert.equal(result.stationaryMs,2000);
 assert.equal(result.movingMs,2000);assert.equal(result.transitionMs,1000);
 assert.equal(result.uncoveredMs,7000);assert.equal(result.accelerationIntervals,2);assert.equal(result.decelerationIntervals,1);
 assert.equal(drivingPatternEvidence([p(10000,0),p(10000,40),p(11000,20)]),null);
 assert.equal(drivingPatternEvidence([p(10000,0),p(10000,0)]),null);
 assert.equal(drivingPatternEvidence([p(10000,0),p(20000,20)]),null);
});
test('maintenance outlook combines recorded date and distance without changing schedules',()=>{
 const car={id:'car',currentOdometer:2000},now=Date.UTC(2026,11,13,12),day=n=>new Date(now+n*86400000).toISOString();
 const odos=[{vehicleId:'car',reading:1000,recordedAt:day(-40)},{vehicleId:'car',reading:1500,recordedAt:day(-20)},{vehicleId:'car',reading:2000,recordedAt:day(-1)}];
 const plans=[{id:'a',vehicleId:'car',status:'planned',nextDueOdometer:1900},{id:'b',vehicleId:'car',status:'planned',nextDueOdometer:2500,nextDueDate:'2027-02-01'},{id:'c',vehicleId:'car',status:'planned',nextDueDate:'2026-12-20'},{id:'d',vehicleId:'car',status:'planned',nextDueOdometer:5000},{id:'e',vehicleId:'car',status:'planned'},{id:'other',vehicleId:'other',status:'planned',nextDueOdometer:2000}];
 const before=JSON.stringify(plans),usage=maintenanceUsageEstimate(car,odos,plans,now);
 assert.deepEqual(maintenanceScheduleOutlook(car,plans,usage,'2026-12-13'),{planned:5,due:1,within30:2,unknown:1,unestimatedDistance:0,nearestDays:0});
 assert.equal(maintenanceUsageEstimate(car,[odos[0],odos[0],odos[2]],plans,now),null);
 assert.equal(maintenanceUsageEstimate(car,[...odos,{...odos[1],reading:1600}],plans,now),null);
 assert.equal(maintenanceScheduleOutlook({...car,currentOdometer:null},plans,null,'2026-12-13').unestimatedDistance,3);
 assert.equal(maintenanceScheduleOutlook(car,plans,usage,'2026-02-30'),null);
 assert.equal(JSON.stringify(plans),before);
});
test('network events can trigger only one GPS retry per outage and never override manual stop',()=>{
 const gate=createNetworkRecoveryGate(),state={phase:'error-active',wanted:true,navigationWanted:false,hidden:false,explicitStopped:false,retrying:false,pending:false};
 for(const patch of [{hidden:true},{explicitStopped:true},{retrying:true},{pending:true},{wanted:false},{phase:'tracking'}])assert.equal(gate.claim({...state,...patch}),false);
 assert.equal(gate.claim(state),true);assert.equal(gate.claim(state),false);
 gate.reset();assert.equal(gate.claim(state),true);
});
test('new analytics are connected to existing owners',()=>{
 const fs=require('node:fs'),path=require('node:path'),read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
 assert.ok(read('cockpit/obd-transports.js').includes('patterns:drivingPatternEvidence(validated.rows)'));
 assert.ok(read('assets/app.js').includes('TablohCore.maintenanceScheduleOutlook(v,allData.maint,usage,localDay(nowD))'));
 assert.ok(read('src/app/05-vehicle-profile.part').includes('TablohCore.maintenanceScheduleOutlook(v,allData.maint,usage,localDay(nowD))'));
 assert.ok(read('cockpit/gps-speed.js').includes('if(networkRecovery.claim('));
});
