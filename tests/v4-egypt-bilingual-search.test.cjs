'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const dir=require('../egypt-market/catalog.js');
const data=require('../assets/egypt-market-research-v1.json');
const cars=require('../assets/car-catalog.json');
const aliases=dir.aliasIndex(cars);
const read=file=>fs.readFileSync(file,'utf8');

test('Egypt directory reuses canonical bilingual brand labels without changing the 300 research claims',()=>{
 assert.equal(Object.keys(aliases).length,88);
 assert.equal(aliases.hyundai,'هيونداي');
 assert.equal(aliases.renault,'رينو');
 const results=dir.filter(data,{search:'هيونداي النترا',brandAliases:aliases});
 assert.ok(results.some(m=>m.make==='Hyundai'&&m.model.startsWith('Elantra')));
 assert.ok(results.every(m=>!m.approved_for_reminders));
 assert.equal(dir.filter(data,{brandAliases:aliases}).length,300);
 assert.equal(dir.filter(data,{year:'2026',brandAliases:aliases}).length,33);
});
test('Arabic words, digits, hamza, tatweel, and popular English model equivalents match research rows',()=>{
 assert.equal(dir.normal('إلَـنترا ٢٠٢٦'),'النترا 2026');
 assert.equal(dir.normal('تِيجُو ۷ برو'),'تيجو 7 برو');
 for(const [q,make,model] of [
  ['رينو داستر','Renault','Duster'],
  ['كورولا','Toyota','Corolla'],
  ['تيجو ٧ برو','Chery','Tiggo 7 Pro'],
  ['هيونداي النترا','Hyundai','Elantra'],
  ['تويوتا ٢٠٢٦','Toyota','Corolla']
 ]){
  assert.ok(dir.filter(data,{search:q,brandAliases:aliases}).some(x=>x.make===make&&x.model.startsWith(model)),q);
 }
 assert.equal(dir.filter(data,{search:'مركبة وهمية تماما',brandAliases:aliases}).length,0);
});
test('English search remains available and natural sorting does not mutate the source snapshot',()=>{
 const before=data.models.map(x=>x.id);
 const results=dir.filter(data,{search:'Tiggo',brandAliases:aliases});
 assert.ok(results.length>=5);
 const nums=results.filter(x=>/^Tiggo \d/.test(x.model)).map(x=>x.model);
 assert.ok(nums.indexOf('Tiggo 4 Pro')<nums.indexOf('Tiggo 7 Pro'));
 assert.deepEqual(data.models.map(x=>x.id),before);
});
test('Android add-vehicle research picker uses bilingual aliases only for searching, not fitment',()=>{
 const js=read('assets/egypt-vehicle-bridge.js');
 assert.match(js,/root\.TablohSmart\?\.catalog\?\.\(\)/);
 assert.match(js,/root\.TablohSmart\.catalogMatches\(q,\.\.\.fields\)/);
 assert.match(js,/rowSearch\(row,q\)/);
 assert.match(js,/collator=new Intl\.Collator\('ar'/);
 assert.match(js,/field\.value=row\.id;message\(\);close\(\)/);
 assert.match(js,/exact_maintenance_schedule_variant_fitment!==false/);
 const html=read('egypt-market/index.html');
 assert.match(html,/ليس قائمة بيع حديثة/);
 assert.match(html,/لن يولّد هذا الدليل أي تنبيه صيانة تلقائي/);
});
