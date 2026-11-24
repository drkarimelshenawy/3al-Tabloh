'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const context={document:{addEventListener(){}},globalThis:{}};
vm.runInNewContext(read('assets/motorcycle-ui.js'),context,{filename:'motorcycle-ui.js'});
const ui=context.globalThis.TablohMotorcycleUI;

test('brand and model pickers expose searchable Arabic/English fields',()=>{
 const ar=ui.pickerHtml({vehicleKind:'motorcycle'},'ar');
 const en=ui.pickerHtml({vehicleKind:'motorcycle'},'en');
 for(const html of [ar,en]){
  assert.match(html,/data-moto-brand-search/);
  assert.match(html,/data-moto-model-search/);
  assert.match(html,/data-moto-brand/);
  assert.match(html,/data-moto-model/);
 }
 assert.match(ar,/بحث عن الموديل بالعربية أو الإنجليزية/);
 assert.match(en,/Search model in Arabic or English/);
});
test('Arabic orthography and both digit systems normalize for search',()=>{
 assert.equal(ui.normalizeSearch('إبْتِكار ٢٠٢٦'),'ابتكار 2026');
 assert.equal(ui.normalizeSearch('آر تي آر'),'ار تي ار');
 assert.equal(ui.normalizeSearch('RTR ۲۰۰'),'rtr 200');
 assert.equal(ui.normalizeSearch('الـمـوتـوسـيـكـل ٢٠٠'),'الموتوسيكل 200');
 assert.equal(ui.matchesSearch('موتوسيكل','مـوتـوسـيـكـل'),true);
 assert.equal(ui.normalizeSearch('رؤية رئيسية'),'رويه رييسيه');
 assert.equal(ui.matchesSearch('رؤيه','رؤية'),true);
 assert.equal(ui.matchesSearch('رييسي','رئيسي'),true);
});
test('motorcycle brands and models can match either language regardless of selected UI language',()=>{
 assert.equal(ui.matchesSearch('تي في إس','TVS'),true);
 assert.equal(ui.matchesSearch('TVS','تي في إس'),true);
 assert.equal(ui.matchesSearch('اباتشي','Apache RTR 200 4V'),true);
 assert.equal(ui.matchesSearch('Apache','أباتشي'),true);
 assert.equal(ui.matchesSearch('٢٠٠','Apache RTR 200 4V'),true);
 assert.equal(ui.matchesSearch('TVS RTR','TVS','Apache RTR 200 4V'),true);
 assert.equal(ui.matchesSearch('موتوسيكل وهمي','Apache RTR 200 4V'),false);
});
test('numeric model ordering and Arabic manufacturer collation are deterministic',()=>{
 assert.deepEqual(['RTR 200','RTR 40','RTR 160'].sort((a,b)=>ui.sortChoices(a,b,'en')),['RTR 40','RTR 160','RTR 200']);
 const names=['ياماها','تي في إس','بجاج'].sort((a,b)=>ui.sortChoices(a,b,'ar'));
 assert.deepEqual(names,['بجاج','تي في إس','ياماها']);
});
test('first motorcycle form hides only duplicate fields and keeps catalog selection mandatory',()=>{
 const uiCode=read('assets/motorcycle-ui.js'),css=read('assets/motorcycle.css');
 assert.match(uiCode,/compactFirstEntry=form.id==='f'/);
 assert.match(uiCode,/make.required=!moto;modelInput.required=!moto;brand.required=moto;model.required=moto/);
 assert.match(css,/vehicle-create-form\.moto-compact-entry \.vehicle-core-fields>label:nth-child\(-n\+2\)/);
 assert.match(css,/motorcycle-placeholder\.svg/);
});
test('vehicle wording, responsive garage and sheet touch scroll are integrated',()=>{
 const src=read('assets/app.js'),css=read('assets/app.css');
 assert.match(src,/function vehicleKindCopy\(v\)/);
 assert.match(src,/vehicleGoodCopy\(v\)/);
 assert.match(src,/vehicleStatusCopy\(v\)/);
 assert.match(src,/vehicle-card-actions/);
 assert.match(css,/\.sheet-shade\.open:has\(\.vehicle-full-form\)\{touch-action:auto!important/);
 assert.match(css,/\.vehicle-card \.vehicle-name-row h3\{/);
 assert.match(css,/\.vehicle-card \.motorcycle-photo \.moto-photo-disclaimer\{display:none\}/);
});

test('vehicle edit save action stays in normal flow so it cannot cover delete or inputs',()=>{
 const css=read('assets/app.css');
 assert.match(css,/\.vehicle-full-form \.sticky-submit\{position:static;/);
 assert.match(css,/\.vehicle-full-form \.danger-button\{display:block;position:relative;/);
});
