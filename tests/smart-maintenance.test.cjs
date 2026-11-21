'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const smart=require('../assets/smart-maintenance.js');
const car={id:'car-1',currentOdometer:50000};
const date='2026-11-21';
test('catalog has full extracted makes/models, and no private vehicle data',()=>{
 const catalog=JSON.parse(fs.readFileSync(path.join(__dirname,'../assets/car-catalog.json'),'utf8'));
 assert.equal(catalog.length,88);
 assert.equal(catalog.reduce((sum,b)=>sum+b.models.length,0),1713);
 assert.ok(catalog.some(x=>x.en==='Toyota'));
 for(const b of catalog)for(const m of b.models){assert.equal(typeof m.n,'string');assert.ok(m.n.length>0);assert.equal(Object.hasOwn(m,'spec'),false)}
});
test('smart maintenance is opt-in and per car',()=>{
 assert.equal(smart.buildPlans(car,null,[],date).length,0);
 assert.equal(smart.buildPlans(car,{enabled:false},[],date).length,0);
 const cfg=smart.initial(car,date);
 assert.equal(cfg.enabled,true);assert.equal(cfg.baseKm,50000);assert.equal(cfg.baseDay,date);
 assert.equal(smart.buildPlans(car,cfg,[],date).length,smart.RULES.length);
});
test('default plans are advisory and never claim a due date from activation alone',()=>{
 const x=smart.buildPlans(car,smart.initial(car,date),[],date);
 assert.equal(x.find(y=>y.smartKey==='engineOil').nextDueOdometer,null);
 assert.equal(x.find(y=>y.smartKey==='engineOil').needsCalibration,true);
 assert.equal(x.find(y=>y.smartKey==='engineOil').nextDueDate,null);
 assert.equal(x.find(y=>y.smartKey==='brakeFluid').nextDueDate,null);
 assert.ok(x.every(y=>y.status==='smart'&&y.estimated===true&&y.id.startsWith('smart:')));
 assert.equal(smart.buildPlans({...car,currentOdometer:9999995},smart.initial({...car,currentOdometer:9999995},date),[],date)[0].nextDueOdometer,null);
});
test('per-item overrides persist logically and do not mutate source',()=>{
 const cfg=smart.initial(car,date);cfg.overrides.engineOil={intervalKm:5000,intervalMonths:3,nextKm:59000,nextDay:'2027-01-30'};
 cfg.overrides.airFilter={disabled:true};
 const before=JSON.stringify(cfg);
 const rows=smart.buildPlans(car,cfg,[],date);
 assert.equal(rows.length,smart.RULES.length-1);
 assert.equal(rows.find(y=>y.smartKey==='engineOil').nextDueOdometer,59000);
 assert.equal(rows.find(y=>y.smartKey==='engineOil').nextDueDate,'2027-01-30');
 assert.equal(rows.find(y=>y.smartKey==='engineOil').nextKm,5000);
 assert.equal(JSON.stringify(cfg),before);
});
test('normal maintenance plans always take precedence over smart estimates',()=>{
 const cfg=smart.initial(car,date);
 const manual=[{id:'manual-1',type:'زيت المحرك',status:'planned',nextDueOdometer:52100},{id:'manual-2',type:'فلتر الزيت',status:'completed',nextDueOdometer:64000}];
 const plans=smart.buildPlans(car,cfg,manual,date);
 assert.equal(plans.some(x=>x.smartKey==='engineOil'),false);
 assert.equal(plans.some(x=>x.smartKey==='oilFilter'),false);
 assert.equal(manual.length,2);
});
test('latest recorded service moves suggested due point, without copying user notes',()=>{
 const cfg=smart.initial(car,date);
 const history=[{type:'زيت المحرك',status:'completed',odometer:51000,recordedAt:'2026-07-05T12:00:00Z',notes:'private'},{type:'زيت المحرك',status:'completed',odometer:53000,recordedAt:'2026-10-10T12:00:00Z'}];
 const plan=smart.buildPlans(car,cfg,history,date).find(x=>x.smartKey==='engineOil');
 assert.equal(plan.nextDueOdometer,63000);assert.equal(plan.nextDueDate,'2027-04-10');
 assert.equal(plan.notes.includes('private'),false);
});
test('date math handles month-end and leap days',()=>{
 assert.equal(smart.plusMonths('2024-01-31',1),'2024-02-29');
 assert.equal(smart.plusMonths('2025-01-31',1),'2025-02-28');
 assert.equal(smart.plusMonths('2026-02-30',1),null);
 assert.equal(smart.plusMonths('2024-02-29',12),'2025-02-28');
});
test('unsupported or corrupted config fails to safe defaults',()=>{
 const c=smart.initial(car,date);c.overrides.engineOil={intervalKm:-3,intervalMonths:999,nextKm:-1,nextDay:'2026-02-30'};
 const row=smart.buildPlans(car,c,[],date).find(x=>x.smartKey==='engineOil');
 assert.equal(row.nextDueOdometer,null);
 assert.equal(row.needsCalibration,true);
 assert.equal(row.nextDueDate,null);
 assert.equal(smart.buildPlans(car,{enabled:'true'},[],date).length,0);
});
test('combined manual plan suppresses duplicate oil + filter suggestions',()=>{
 const cfg=smart.initial(car,date);
 const rows=smart.buildPlans(car,cfg,[{type:'زيت المحرك وفلتر الزيت',status:'planned',nextDueOdometer:61000}],date);
 assert.equal(rows.some(x=>x.smartKey==='engineOil'),false);
 assert.equal(rows.some(x=>x.smartKey==='oilFilter'),false);
});
test('smart UI toggles show state and accessible item editor',()=>{
 const ui=require('../assets/smart-maintenance-ui.js');
 const off=ui.panel({enabled:false},0,true),on=ui.panel({enabled:true},10,false);
 assert.match(off,/id="smartToggle"/);assert.doesNotMatch(off,/checked/);
 assert.match(on,/checked/);assert.match(on,/Edit schedules/);
 assert.match(ui.cardEditButton({smartKey:'engineOil',type:'زيت المحرك'},true),/data-smart-edit="engineOil"/);
 assert.equal(ui.cardEditButton({type:'زيت المحرك'},true),'');
});

test('catalog suggestions include generation without overriding free-text make/model',async()=>{
 const previousDocument=globalThis.document,previousFetch=globalThis.fetch;
 const fake=(value='')=>({value,isConnected:true,attributes:{},listeners:{},closest(){return null},setAttribute(k,v){this.attributes[k]=v},addEventListener(k,fn){this.listeners[k]=fn}});
 const mk=fake('هيونداي'),md=fake('Elantra'),yr=fake('2021'),gen=fake('');
 const fields={make:mk,model:md,year:yr,generation:gen},lists={};
 const form={id:'catalogTest',querySelector(q){if(q.startsWith('[name='))return fields[q.slice(7,-2)]||null;return lists[q.slice(1)]||null},prepend(el){this.catalogButton=el},append(...els){for(const el of els)lists[el.id]=el}};
 globalThis.document={createElement(tag){return {tag,id:'',isConnected:true,children:[],appendChild(o){this.children.push(o)},append(...els){this.children.push(...els)},setAttribute(){},addEventListener(k,fn){this['on'+k]=fn},replaceChildren(){this.children=[]},remove(){}}}};
 globalThis.fetch=async()=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(path.join(__dirname,'../assets/car-catalog.json'),'utf8'))});
 try{
   assert.equal(await smart.bindCatalog(form,'ar'),true);
   assert.ok(lists['catalogTest-catalog-makes'].children.length>=88);
   assert.ok(lists['catalogTest-catalog-models'].children.some(x=>x.value==='Elantra'));
   assert.ok(lists['catalogTest-catalog-generations'].children.some(x=>x.value==='CN7'));
   assert.equal(md.value,'Elantra');
   assert.match(form.catalogButton.children[0].textContent,/كتالوج/);
   assert.match(form.catalogButton.children[1].textContent,/88 ماركة/);
   assert.equal(typeof form.catalogButton.onclick,'function');
   
   
   
 }finally{globalThis.document=previousDocument;globalThis.fetch=previousFetch;}
});
