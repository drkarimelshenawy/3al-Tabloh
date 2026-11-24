'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const catalog=require('../assets/car-catalog.json');
const smart=require('../assets/smart-maintenance.js');
const read=p=>fs.readFileSync(p,'utf8');

test('car catalog preserves the canonical 88 manufacturer entries and original model labels',()=>{
 assert.equal(catalog.length,88);
 assert.ok(catalog.every(make=>make.en&&make.ar&&Array.isArray(make.models)));
 assert.ok(smart.catalogMatches('كورولا','Corolla'));
 assert.ok(smart.catalogMatches('Corolla','كورولا'));
 assert.ok(smart.catalogMatches('النترا','Elantra'));
 assert.ok(smart.catalogMatches('تيجو ٧','Tiggo 7 Pro'));
 assert.ok(smart.catalogMatches('Tiggo ۷','تيجو 7 برو'));
 assert.ok(!smart.catalogMatches('فورد','Corolla'));
});
test('both Arabic and English model searches normalize diacritics, hamza, tatweel and digits',()=>{
 assert.equal(smart.catalogNormalize('إم جـي ٢٠٢٦'),'ام جي 2026');
 assert.equal(smart.catalogNormalize('أُوكتافيا'),'اوكتافيا');
 assert.ok(smart.catalogMatches('سيراتو','Cerato'));
 assert.ok(smart.catalogMatches('أكتافيا','Octavia'));
 assert.ok(smart.catalogMatches('اكسنت','Accent'));
});
test('car make sort follows interface language and model sort uses numeric order',()=>{
 const choices=[{en:'Toyota',ar:'تويوتا'},{en:'Kia',ar:'كيا'},{en:'BMW',ar:'بي إم دبليو'}];
 assert.deepEqual(smart.sortCatalogMakes(choices,'en').map(x=>x.en),['BMW','Kia','Toyota']);
 assert.deepEqual(smart.sortCatalogMakes(choices,'ar').map(x=>x.en),['BMW','Toyota','Kia']);
 assert.deepEqual(smart.sortCatalogModels(['MG 10','MG 2','MG 5'],'en'),['MG 2','MG 5','MG 10']);
});
test('car picker applies locale sorting and bilingual aliases without altering research data',()=>{
 const js=read('assets/smart-maintenance.js');
 assert.match(js,/sortCatalogMakes\(rows,lang\)/);
 assert.match(js,/sortCatalogModels\(names\.keys\(\),lang\)/);
 assert.match(js,/catalogMatches\(query,\.\.\.fields\)/);
 assert.match(js,/sort\(\(a,b\)=>catalogSort\(a\.value,b\.value,lang\)\)/);
 const entry=read('src/app/03-access-and-vehicles.part');
 assert.match(entry,/T\("إضافة مركبتك الأولى","Add your first vehicle"\)/);
 assert.match(entry,/T\("سوق المركبة \(للمراجع فقط\)","Vehicle market \(reference only\)"\)/);
 assert.doesNotMatch(entry.slice(entry.indexOf('function addScreen(){'),entry.indexOf('async function fuelConsumptionMetrics')),/>إضافة السيارة<\/button>/);
 const bundle=['01-foundation-routing','02-alerts-and-drawer','03-access-and-vehicles','04-maintenance-ui','05-vehicle-profile','06-install-and-settings','07-backup-and-drive','08-service-workflows','09-reports-and-boot'].map(x=>read('src/app/'+x+'.part')).join('');
 assert.equal(read('assets/app.js'),bundle);
});
