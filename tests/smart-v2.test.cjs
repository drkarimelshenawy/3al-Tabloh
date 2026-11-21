'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const smart=require('../assets/smart-maintenance.js');
require('../assets/brand-logos.js');
const catalog=JSON.parse(fs.readFileSync(path.join(root,'assets/car-catalog.json'),'utf8'));
const v={id:'1',make:'Hyundai',model:'Elantra',generation:'CN7',market:'EG',year:2023,currentOdometer:52000};
const now='2026-11-21';
const cfg=smart.initial(v,now);
const byKey=(v,c,key)=>smart.buildPlans(v,c,[],now).find(x=>x.smartKey===key);
test('makes, models, 79 recovered logos and fallback for nine missing assets',()=>{
 assert.equal(catalog.length,88);assert.equal(catalog.reduce((n,b)=>n+b.models.length,0),1713);
 assert.equal(globalThis.TablohBrand.hasLogo('Hyundai'),true);
 assert.equal(globalThis.TablohBrand.hasLogo('هيونداي'),true);
 assert.equal(globalThis.TablohBrand.hasLogo('Toyota'),true);
 assert.equal(globalThis.TablohBrand.hasLogo('Zeekr'),false);
 assert.equal(catalog.filter(b=>globalThis.TablohBrand.hasLogo(b.en)).length,79);
 const webp=fs.readFileSync(path.join(root,'assets/brand-atlas.webp'));
 assert.equal(webp.toString('ascii',0,4),'RIFF');assert.equal(webp.toString('ascii',8,12),'WEBP');
});
test('Egypt Hyundai Elantra CN7 recognized for supported year and normal conditions',()=>{
 const profile=smart.profileFor(v,cfg);
 assert.equal(profile.kind,'verified-partial');
 assert.ok(profile.source.startsWith('https://hyundai-egypt.net/'));
 const oil=byKey(v,cfg,'engineOil'),air=byKey(v,cfg,'airFilter'),trans=byKey(v,cfg,'transmission');
 assert.equal(oil.nextDueOdometer,null);assert.equal(oil.nextDueDate,null);assert.equal(oil.needsCalibration,true);
 assert.equal(oil.sourceKind,'reference');
 assert.equal(air.nextDueOdometer,null);assert.equal(air.needsCalibration,true);
 assert.equal(trans.sourceKind,'estimated');
});
test('no claim of manufacturer specificity without matching country, generation and year',()=>{
 for(const x of [{market:''},{market:'other'},{generation:'AD'},{year:2026},{make:'Toyota'},{model:'Tucson'}]){
  const car={...v,...x};assert.equal(smart.profileFor(car,cfg).kind,'estimated');
  assert.equal(byKey(car,cfg,'engineOil').sourceKind,'estimated');
 }
});
test('severe conditions are clearly unverified and do not pretend to give official numbers',()=>{
 const c={...cfg,conditions:'severe'};assert.equal(smart.profileFor(v,c).kind,'severe-unverified');
 assert.equal(byKey(v,c,'engineOil').sourceKind,'estimated');
 assert.equal(byKey(v,c,'engineOil').nextDueDate,null);
});
test('manual edits take precedence and manufacturer label is removed',()=>{
 const c={...cfg,overrides:{engineOil:{intervalKm:7000,intervalMonths:4,nextKm:59000}}};
 const row=byKey(v,c,'engineOil');
 assert.equal(row.sourceKind,'manual');assert.equal(row.nextDueOdometer,59000);assert.equal(row.nextDueDate,null);assert.equal(row.needsCalibration,false);
 assert.equal(smart.buildPlans(v,{...cfg,enabled:false},[],now).length,0);
});
test('planned and completed manual maintenance suppress matching synthetic proposal',()=>{
 const manual=[{type:'زيت المحرك وفلتر الزيت',status:'planned',nextDueOdometer:58000}];
 const rows=smart.buildPlans(v,cfg,manual,now);
 assert.equal(rows.some(x=>x.smartKey==='engineOil'||x.smartKey==='oilFilter'),false);
 const done=[{type:'زيت المحرك',status:'completed',odometer:50000,recordedAt:'2026-10-01T12:00:00Z'}];
 const oil=smart.buildPlans(v,cfg,done,now).find(x=>x.smartKey==='engineOil');
 assert.equal(oil.nextDueOdometer,60000);assert.equal(oil.nextDueDate,'2027-10-01');
});
test('BMW CBS does not generate fictitious fixed manufacturer schedule',()=>{
 const b={...v,make:'BMW',model:'Series 3',generation:'',year:2024};
 assert.equal(smart.profileFor(b,cfg).kind,'condition-based');
 assert.equal(smart.buildPlans(b,cfg,[],now).length,0);
 const customized={...cfg,overrides:{engineOil:{nextKm:60000}}};
 const plans=smart.buildPlans(b,customized,[],now);
 assert.equal(plans.length,1);assert.equal(plans[0].nextDueOdometer,60000);assert.equal(plans[0].sourceKind,'manual');
});
test('smart controls and new assets are precached, without migrating existing DB',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const app=fs.readFileSync(path.join(root,'assets/app.js'),'utf8');
 const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
 const ui=require('../assets/smart-maintenance-ui.js');
 for(const name of ['brand-logos.js','brand-logos.css','brand-atlas.webp']){assert.match(html+sw,new RegExp(name.replace('.','\\.')))}
 assert.match(ui.panel(cfg,7,true,v),/Hyundai|مرجع|المصنع|جدول مصنع/);
 assert.match(ui.panel({...cfg,conditions:'severe'},7,true,v),/شاق/);
 assert.match(app,/market:f\.get\('market'\)/);
 assert.match(app,/let fields=\['make','model','trim','generation','market','engineCode'/);
 assert.match(app,/VER=6/);
 assert.ok(sw.includes(require('../package.json').version));
});
test('Sonata 2024 Egypt official engine-specific profile requires matching engine code',()=>{
 const sonata={...v,model:'Sonata',generation:'',year:2024,engineCode:'Smartstream G2.5 GDi'};
 assert.equal(smart.profileFor(sonata,cfg).kind,'verified-partial');
 assert.equal(smart.recommendedRule(sonata,cfg,'engineOil').months,12);
 assert.equal(smart.recommendedRule(sonata,cfg,'transmission').sourceKind,'estimated');
 assert.equal(smart.profileFor({...sonata,engineCode:'1.6'},cfg).kind,'estimated');
});