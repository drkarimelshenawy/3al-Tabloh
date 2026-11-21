'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const smart=require('../assets/smart-maintenance.js');
const car={id:'v1',make:'Hyundai',model:'Elantra',generation:'CN7',market:'EG',year:2023,currentOdometer:80000};
const day='2026-11-21';
const config=smart.initial(car,day);
const plans=(v=car,c=config,h=[])=>smart.buildPlans(v,c,h,day);
test('safety: enabling on an 80,000-km car does NOT assert last oil change or issue a due point',()=>{
  const oil=plans().find(x=>x.smartKey==='engineOil');
  assert.equal(oil.nextDueOdometer,null);assert.equal(oil.nextDueDate,null);
  assert.equal(oil.needsCalibration,true);assert.equal(oil.sourceKind,'reference');
  assert.equal(oil.serviceAction,'replace');
  const inspection=plans().find(x=>x.smartKey==='brakeInspection');assert.equal(inspection.serviceAction,'inspect');
});
test('safety: actual last maintenance anchors a meaningful reminder and retains source provenance',()=>{
  const oil=plans(car,config,[{id:'s1',type:'زيت المحرك وفلتر الزيت',status:'completed',odometer:76000,recordedAt:'2026-10-10T12:00:00Z'}]);
  assert.equal(oil.filter(x=>x.smartKey==='engineOil').length,1);
  assert.equal(oil.filter(x=>x.smartKey==='oilFilter').length,1);
  assert.equal(oil[0].needsCalibration,false);
  assert.equal(oil[0].nextDueOdometer,86000);
  assert.equal(oil[0].nextDueDate,'2027-10-10');
});
test('safety: user confirmed date does not fabricate odometer, and vice versa',()=>{
 const justKm=plans(car,{...config,overrides:{engineOil:{nextKm:87500}}}).find(x=>x.smartKey==='engineOil');
 assert.equal(justKm.needsCalibration,false);assert.equal(justKm.nextDueOdometer,87500);assert.equal(justKm.nextDueDate,null);
 const justDate=plans(car,{...config,overrides:{engineOil:{nextDay:'2027-01-20'}}}).find(x=>x.smartKey==='engineOil');
 assert.equal(justDate.needsCalibration,false);assert.equal(justDate.nextDueDate,'2027-01-20');assert.equal(justDate.nextDueOdometer,null);
});
test('safety: partial service records never invent a missing odometer or date',()=>{
 const older={type:'زيت المحرك',status:'completed',odometer:72000,recordedAt:'2026-08-01T08:00:00Z'};
 const newest={type:'زيت المحرك',status:'completed',odometer:null,recordedAt:'2026-10-10T12:00:00Z'};
 const dateOnly=plans(car,config,[older,newest]).find(x=>x.smartKey==='engineOil');
 assert.equal(dateOnly.needsCalibration,false);
 assert.equal(dateOnly.nextDueDate,'2027-10-10');
 assert.equal(dateOnly.nextDueOdometer,null);
 const kmOnly=plans(car,config,[{type:'زيت المحرك',status:'completed',odometer:76500,recordedAt:''}]).find(x=>x.smartKey==='engineOil');
 assert.equal(kmOnly.needsCalibration,false);
 assert.equal(kmOnly.nextDueOdometer,86500);
 assert.equal(kmOnly.nextDueDate,null);
});
test('safety: blank confirmed odometer is not a zero-km reminder',()=>{
 const blank=plans(car,{...config,overrides:{engineOil:{nextKm:''}}}).find(x=>x.smartKey==='engineOil');
 assert.equal(blank.needsCalibration,true);
 assert.equal(blank.nextDueOdometer,null);
 assert.equal(blank.nextDueDate,null);
 const actualZero=plans(car,{...config,overrides:{engineOil:{nextKm:0}}}).find(x=>x.smartKey==='engineOil');
 assert.equal(actualZero.needsCalibration,false);
 assert.equal(actualZero.nextDueOdometer,0);
});
test('safety: severe usage and wrong model are never relabeled certified',()=>{
 assert.equal(smart.recommendedRule(car,{...config,conditions:'severe'},'engineOil').sourceKind,'estimated');
 assert.equal(smart.profileFor({...car,model:'Accent'},config).kind,'estimated');
});
test('safety: BMW CBS remains condition-based, never a fictitious normal fixed schedule',()=>{
 const b={...car,make:'BMW',model:'Series 3'};
 assert.equal(smart.profileFor(b,config).kind,'condition-based');
 assert.equal(plans(b,config).length,0);
 assert.equal(plans(b,{...config,overrides:{engineOil:{nextKm:92500}}}).length,1);
});
test('OBDex: complete offline reference is well-formed, unique, CC0, and not a diagnostic service',()=>{
 const json=JSON.parse(fs.readFileSync(path.join(root,'diagnostics/codes.json'),'utf8'));
 assert.equal(json.license,'CC0-1.0');assert.equal(json.codes.length,9533);
 assert.equal(new Set(json.codes.map(x=>x[0])).size,9533);
 assert.equal(json.verified_individually,false);
 for(const [code,description] of json.codes){assert.match(code,/^[PBCU][0-3][0-9A-F]{3}$/);assert.ok(description&&description.length<201)}
 assert.ok(json.codes.some(x=>x[0]==='P0420'));
});
test('phase2 is read-only; no Bluetooth links, remote API calls, or manufacturer DTC claims',()=>{
 const js=fs.readFileSync(path.join(root,'diagnostics/diagnostics.js'),'utf8');
 assert.doesNotMatch(js,/navigator\.bluetooth|WebSocket|localStorage|indexedDB|\.innerHTML\s*=|https:\/\//);
 assert.match(js,/textContent/);assert.match(js,/codes\.json\?v=0\.9\.9\.7/);
 const doc=fs.readFileSync(path.join(root,'diagnostics/index.html'),'utf8');
 assert.match(doc,/OBDex/);assert.match(doc,/تجريبية|تجريبي/);assert.match(doc,/لا يثبت|لا يشخّص|مش/);
});
test('PWA precache and version are consistent without changing IndexedDB v6',()=>{
 const app=fs.readFileSync(path.join(root,'assets/app.js'),'utf8');
 const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
 assert.match(app,/VER=6/);assert.match(app,/APP_VERSION='0\.9\.9\.7'/);
 assert.match(sw,/diagnostics\/codes\.json/);assert.match(sw,/0\.9\.9\.7/);
 const sources=['01-foundation-routing','02-alerts-and-drawer','03-access-and-vehicles','04-maintenance-ui','05-vehicle-profile','06-install-and-settings','07-backup-and-drive','08-service-workflows','09-reports-and-boot'].map(x=>fs.readFileSync(path.join(root,'src/app',x+'.part'))).reduce((a,b)=>Buffer.concat([a,b]),Buffer.alloc(0));
 assert.ok(Buffer.from(app).equals(sources));
});