'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const bridge=require('../assets/egypt-vehicle-bridge.js');
const smart=require('../assets/smart-maintenance.js');
const smartUI=require('../assets/smart-maintenance-ui.js');
const raw=require('../assets/egypt-market-research-v1.json');
const root=path.join(__dirname,'..');
const file=p=>fs.readFileSync(path.join(root,p),'utf8');

test('complete 300-model Egypt source is directly selectable but never an approved manufacturer service schedule',()=>{
 const d=bridge.validate(raw);
 assert.equal(d.models.length,300);assert.equal(d.summary.makes,55);
 assert.equal(d.summary.year_2025,9);assert.equal(d.summary.year_2026,33);
 assert.equal(d.summary.year_pending_or_out_of_scope,258);
 assert.equal(d.summary.approved_oem_maintenance_schedules,0);
 assert.equal(d.summary.automated_oem_reminders,0);
 assert.ok(d.models.every(x=>x.approved_for_reminders===false));
});

test('selection requires real EG market + correct make/model and proven year; cannot claim engine/gearbox fitment',()=>{
 const d=bridge.validate(raw);
 const r=d.models.find(x=>x.make==='Renault'&&x.model==='Duster'&&x.model_year===2026);
 assert.ok(r);
 const v={id:'user-car-1',make:r.make,model:r.model,market:'EG',year:2026,egyptResearchId:r.id};
 assert.equal(bridge.selectedFor(d,v)?.id,r.id);
 assert.equal(bridge.selectedFor(d,{...v,year:2025}),null);
 assert.equal(bridge.selectedFor(d,{...v,market:'other'}),null);
 assert.equal(bridge.selectedFor(d,{...v,model:'Kardian'}),null);
 assert.equal(bridge.selectedFor(d,{...v,egyptResearchId:'eg-nonexistent'}),null);
 assert.equal(bridge.selectedFor(d,{...v,egyptResearchId:''},{allowUnselected:true})?.id,r.id);
 assert.equal(bridge.selectedFor(d,{...v,egyptResearchId:''}),null);
 assert.match(bridge.statusText(r,'ar',true),/غير معتمد/);
 assert.match(bridge.statusText(r,'en',true),/No exact manufacturer service schedule approved/);
 assert.ok(bridge.sourceLink(r)?.startsWith('https://'));
});

test('unproven model year records cannot silently be used as dated engine-specific schedules',()=>{
 const d=bridge.validate(raw);
 const r=d.models.find(x=>x.model_year===null);
 assert.ok(r);
 const v={make:r.make,model:r.model,year:2022,market:'EG',egyptResearchId:r.id};
 assert.equal(bridge.selectedFor(d,v)?.id,r.id);
 assert.match(bridge.statusText(r,'ar',true),/سنة الموديل غير مثبتة/);
 assert.equal(r.exact_owner_manual_variant_fitment,false);
 assert.equal(r.exact_maintenance_schedule_variant_fitment,false);
 assert.equal(r.approved_for_reminders,false);
});

test('malformed source, fake approval, forged URLs or counts are rejected before form integration',()=>{
 for(const change of [
  d=>{d.models[0].approved_for_reminders=true;},
  d=>{d.models[0].exact_owner_manual_variant_fitment=true;},
  d=>{d.models[0].official_market_source='javascript:alert(1)';},
  d=>{d.models[0].owner_manual_or_portal_candidate='https://user:pass@hyundai-egypt.net/file.pdf';},
  d=>{d.models[0].id=d.models[1].id;},
  d=>{d.summary.model_names=301;},
  d=>{d.summary.automated_oem_reminders=1;}
 ]){const d=structuredClone(raw);change(d);assert.throws(()=>bridge.validate(d));}
 assert.equal(bridge.safeUrl('http://example.com'),false);
 assert.equal(bridge.safeUrl('https://a.example/#private'),false);
 assert.equal(bridge.safeUrl(null),true);
});

test('first onboarding, additional car and edit sheet all bind research source id into vehicles (not separate page only)',()=>{
 const onboarding=file('src/app/03-access-and-vehicles.part');
 const sheet=file('src/app/04-maintenance-ui.part');
 const persistence=file('src/app/02-alerts-and-drawer.part');
 const profile=file('src/app/05-vehicle-profile.part');
 assert.match(onboarding,/TablohEgyptBridge\.bindForm\(document\.getElementById\('f'\),currentLang\)/);
 assert.match(onboarding,/egyptResearchId:f\.get\('egyptResearchId'\)/);
 assert.match(sheet,/TablohEgyptBridge\.bindForm\(form,currentLang,v\?\.egyptResearchId\|\|''\)/);
 assert.match(sheet,/'egyptResearchId'/);
 assert.match(persistence,/egyptResearchId:\/\^eg-/);
 assert.match(profile,/TablohEgyptBridge\.status\(v,currentLang\)/);
 assert.match(file('assets/core-services.js'),/'egyptResearchId'/);
});

test('smart maintenance is a per-car opt-in: estimates never convert to verified manufacturer service reminders',()=>{
 const car={id:'v1',make:'Renault',model:'Duster',market:'EG',year:2026,
   egyptResearchId:'eg-2026-renault-duster',currentOdometer:50000};
 const off=smart.buildPlans(car,{enabled:false,overrides:{}},[],'2026-11-22');
 assert.equal(off.length,0);
 const enabled=smart.initial(car,'2026-11-22');
 const plans=smart.buildPlans(car,enabled,[],'2026-11-22');
 assert.equal(plans.length,smart.RULES.length);
 assert.ok(plans.every(x=>x.estimated===true&&x.officiallyApprovedForVehicle===false&&
  x.scheduleClassification==='GENERAL_ESTIMATE_UNAPPROVED'));
 assert.ok(plans.every(x=>x.needsCalibration&&x.nextDueOdometer===null&&x.nextDueDate===null));
 assert.match(smartUI.panel({enabled:false},0,true,car),/id="smartToggle"/);
 assert.match(smartUI.panel({enabled:false},0,true,car),/تقديري عام/);
 assert.match(smartUI.panel({enabled:true},10,false,car),/checked/);
 assert.match(smartUI.panel({enabled:true},10,false,car),/NOT approved/);
 assert.match(file('src/app/04-maintenance-ui.part'),/smartMaintenance:\+?/); // exact setting key verified below
 assert.ok(file('src/app/04-maintenance-ui.part').includes("'smartMaintenance:'+v.id"));
});

test('partial manufacturer or dealer references never show a certified OEM schedule for selected vehicle',()=>{
 const sample={id:'v2',make:'Hyundai',model:'Elantra',generation:'CN7',market:'EG',year:2022,currentOdometer:0};
 const profile=smart.profileFor(sample,{conditions:'normal'});
 assert.equal(profile.kind,'verified-partial');
 const plans=smart.buildPlans(sample,smart.initial(sample,'2026-11-22'),[],'2026-11-22');
 assert.ok(plans.every(x=>x.officiallyApprovedForVehicle===false&&x.estimated===true));
 assert.match(smartUI.panel({enabled:true},1,true,sample),/غير معتمد رسميًا/);
 assert.match(smartUI.panel({enabled:true},1,false,sample),/NOT approved/);
});

test('offline PWA and Android initial pages load Egypt bridge before app logic; no source PDF shipped',()=>{
 const index=file('index.html'),sw=file('sw.js'),build=file('scripts/build-pages.cjs');
 assert.ok(index.includes('assets/egypt-vehicle-bridge.js?v=0.9.10.1'));
 assert.ok(index.indexOf('assets/egypt-vehicle-bridge.js')<index.indexOf('assets/app.js'));
 assert.ok(sw.includes("'./assets/egypt-vehicle-bridge.js?v=0.9.10.1-bilingual'"));
 assert.ok(build.includes("'assets'"));
 assert.ok(!index.includes('data/maintenance-research/'));
 assert.ok(!JSON.stringify(raw).includes('road-reports/'));
 assert.ok(!JSON.stringify(raw).includes('roadReportJournal:'));
});
