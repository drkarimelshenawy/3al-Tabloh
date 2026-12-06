'use strict';
const fs=require('node:fs'),vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict');
const src=fs.readFileSync('src/app/05-vehicle-profile.part','utf8');
const catalog=fs.readFileSync('src/app/04-maintenance-ui.part','utf8');
const norm=catalog.slice(catalog.indexOf('function maintenanceSearchKey('),catalog.indexOf('function maintenanceCatalogRows('));
const part=src.slice(src.indexOf('function findWorkshopMaintenance('),src.indexOf('async function openWorkshopAssistant('));
const filter='فلتر الزيت',housing='بيت فلتر الزيت',combined='زيت المحرك وفلتر الزيت';
const lookup=vm.runInNewContext(norm+part+'\nfindWorkshopMaintenance',{
 currentLang:'ar',MAINTENANCE_CATALOG:[[filter,'Oil Filter','فلتر زيت'],[housing,'Oil Filter Housing'],[combined,'Engine Oil and Oil Filter'],['فلتر الهواء','Air Filter']],
 maintenanceRecordName:r=>r.type,maintDisplayName:s=>s,
});
const vehicle={id:'active'};
const record=(id,attrs={})=>({id,vehicleId:vehicle.id,type:filter,status:'completed',recordedAt:'2026-11-03',odometer:50000,...attrs});
test('latest oil filter replacement and next date or odometer come only from the active vehicle',()=>{
 const result=lookup('امتى آخر مرة تم تغيير فلتر الزيت؟',vehicle,[
  record('old',{recordedAt:'2026-10-10',nextDueOdometer:51000}),
  record('last',{nextDueOdometer:60000,nextDueDate:'2027-03-03'}),
  record('different-vehicle',{vehicleId:'other',recordedAt:'2026-11-22'}),
  record('housing',{type:housing,recordedAt:'2026-11-14'}),
  record('closed-plan',{status:'fulfilled',recordedAt:'2026-11-15',nextDueDate:'2026-12-15'}),
 ]);
 assert.equal(result.last.id,'last');
 assert.equal(result.upcoming.id,'last');
 assert.equal(result.upcoming.nextDueDate,'2027-03-03');
});
test('saved plan works in English and does not get replaced by a smart estimate',()=>{
 const result=lookup('When is my next oil filter service?',vehicle,[
  record('combined',{type:combined}),
  record('plan',{status:'planned',recordedAt:'2026-11-11',nextDueOdometer:75000}),
 ],[record('smart',{status:'planned',nextDueOdometer:68000})]);
 assert.equal(result.last.id,'combined'); assert.equal(result.upcoming.id,'plan');
});
test('missing records are not filled with catalogs, unrelated rows or uncalibrated plans',()=>{
 const result=lookup('فلتر الزيت',vehicle,[record('housing',{type:housing})],
  [record('uncalibrated',{needsCalibration:true,nextDueOdometer:90000})]);
 assert.equal(result.last,null);assert.equal(result.upcoming,null);
 assert.equal(lookup('موعد فلتر الهواء القادم',vehicle,[record('unrelated')]).upcoming,null);
});
test('trial uses only the trusted AppCore route and is off by default',async()=>{
 const api=await import('../assets/workshop-models.mjs');
 assert.equal(api.workshopTrialEndpoint({flag:key=>key==='workshop_ai_trial'}),'https://appcore-poc.dr-karimelshenawy.workers.dev/v1/workshop/ask');
 assert.equal(api.workshopTrialEndpoint({flag:()=>false}),null);
 assert.equal(api.workshopTrialEndpoint(),null);
});
