'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),m=require('../assets/motorcycle-catalog.js');
test('Egypt motorcycle catalog retains all 181 unique model IDs and 30 brands',()=>{
 assert.equal(m.models.length,181);assert.equal(m.brands.length,30);
 assert.equal(new Set(m.models.map(x=>x.id)).size,181);
 for(const x of m.models)assert.ok(m.brands.some(b=>b.id===x.brand_id));
 for(const x of m.models)assert.ok(/^[a-z0-9-]+--[a-z0-9-]+$/.test(x.id));
});
test('Differentiates three similarly spelled manufacturers and electric Glide',()=>{
 assert.ok(m.brands.find(x=>x.id==='haojin'));assert.ok(m.brands.find(x=>x.id==='haojiang'));assert.ok(m.brands.find(x=>x.id==='haojue'));
 const glide=m.byId('glide--g1');assert.equal(glide.powertrain,'electric');assert.equal(glide.motor_power_w,800);assert.equal(glide.engine_cc,null);
 assert.ok(m.ofKind('scooter_electric').every(x=>x.powertrain==='electric'));
 assert.ok(m.ofKind('scooter_petrol').every(x=>x.powertrain==='petrol'));
 assert.ok(!m.ofKind('motorcycle').some(x=>x.category==='electric_three_wheeler'));
});
test('Photos are provenance-linked and incomplete coverage is explicitly reported',()=>{
 assert.equal(m.image_coverage.verified_source_pages,5);assert.equal(m.image_coverage.fully_bundled,1);
 for(const [id,p] of Object.entries(m.photos)){assert.ok(m.byId(id));assert.match(p.page,/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);assert.match(p.license,/^CC /);assert.ok(p.author);const photo=m.photoFor(id);assert.equal(photo.local,id==='ktm--rc-390');assert.equal(photo.needs_offline_asset,id!=='ktm--rc-390')}
 assert.equal(m.photoFor('glide--g1'),null);
});
test('Saved cars stay backward-compatible and main motorcycle image prioritizes user photo',()=>{
 const src=fs.readFileSync(path.join(root,'src/app/02-alerts-and-drawer.part'),'utf8');
 assert.match(src,/photoData:v\.photoData\|\|null/);assert.match(src,/vehicleKind:\['car','motorcycle'/);
 assert.match(src,/let image=safeMedia\(v\?\.photoData\);if\(image\)return/);
 assert.match(src,/assets\/motorcycle-placeholder\.svg/);
 assert.match(src,/mot(o|orcycle).*photo/i);
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 assert.match(html,/assets\/motorcycle-catalog\.js/);assert.match(html,/assets\/motorcycle-ui\.js/);assert.match(html,/assets\/motorcycle\.css/);
 const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');assert.match(sw,/motorcycle-placeholder\.svg/);
 const app=fs.readFileSync(path.join(root,'assets/app.js'),'utf8');
 const parts=['01-foundation-routing','02-alerts-and-drawer','03-access-and-vehicles','04-maintenance-ui','05-vehicle-profile','06-install-and-settings','07-backup-and-drive','08-service-workflows','09-reports-and-boot'].map(n=>fs.readFileSync(path.join(root,'src/app',n+'.part'),'utf8')).join('');
 assert.equal(app,parts);
});

test('Changing an electric scooter to a petrol model clears stale electric fuel',()=>{
 const ui=fs.readFileSync(path.join(root,'assets/motorcycle-ui.js'),'utf8');
 assert.match(ui,/row\.powertrain==='electric'/);
 assert.match(ui,/else if\(fuel&&fuel\.value==='كهرباء'\)\{fuel\.value=''\}/);
});

test('Switching vehicle kind clears electric-only fuel before any model is selected',()=>{
 const ui=fs.readFileSync(path.join(root,'assets/motorcycle-ui.js'),'utf8');
 assert.match(ui,/function updateKind\(\)\{const moto=kind\.value!=='car';const fuel=form\.querySelector/);
 assert.match(ui,/kind\.value!=='scooter_electric'&&fuel\.value==='كهرباء'\)fuel\.value=''/);
});


test('Changing vehicle kind clears stale motorcycle engine capacity',()=>{
 const ui=fs.readFileSync(path.join(root,'assets/motorcycle-ui.js'),'utf8');
 assert.match(ui,/if\(previousKind!==kind\.value\)\{form\.dataset\.motorcycleModelId='';model\.value='';const capacity=form\.querySelector\('\[name="engineCapacity"\]'\)/);
 assert.match(ui,/if\(capacity\)capacity\.value=''/);
});

test('Unapproved remote photos are not rendered and fallback is explicit',()=>{
 const ui=fs.readFileSync(path.join(root,'assets/motorcycle-ui.js'),'utf8');
 assert.ok(ui.includes('No exact model/year photo approved yet'));
 assert.ok(ui.includes('external reference is for review only'));
 assert.ok(ui.includes('يمكنك إضافة صورتك'));
 assert.ok(!ui.includes("i.src=photo.url"));
});

test('Clearing motorcycle model also clears stale engine capacity and electric fuel',()=>{
 const ui=fs.readFileSync(path.join(root,'assets/motorcycle-ui.js'),'utf8');
 assert.ok(ui.includes("else{make.value='';modelInput.value='';spec.textContent='';preview.replaceChildren();const capacity="));
 assert.ok(ui.includes("if(capacity)capacity.value='';const fuel="));
 assert.ok(ui.includes("if(fuel&&fuel.value==='كهرباء')fuel.value=''"));
});

test('Switching a saved motorcycle to car does not reuse motorcycle make/model as car identity',()=>{
 const ui=fs.readFileSync(path.join(root,'assets/motorcycle-ui.js'),'utf8');
 assert.match(ui,/const initial=\{kind:kind\.value,make:make\.value,model:modelInput\.value/);
 assert.ok(ui.includes("make.value=initial.kind==='car'?initial.make:''"));
 assert.ok(ui.includes("modelInput.value=initial.kind==='car'?initial.model:''"));
});

test('Changing vehicle type invalidates the previous motorcycle catalog selection',()=>{
 const ui=fs.readFileSync(path.join(root,'assets/motorcycle-ui.js'),'utf8');
 assert.ok(ui.includes("if(previousKind!==kind.value){form.dataset.motorcycleModelId='';model.value='';"));
});


test('Attributed motorcycle preview exposes a safe, explicit Commons licence source link',()=>{
 const ui=fs.readFileSync(path.join(root,'assets/motorcycle-ui.js'),'utf8');
 assert.ok(ui.includes("photo.page||''"));
 assert.ok(ui.includes("source.href=photo.page"));
 assert.ok(ui.includes("source.target='_blank'"));
 assert.ok(ui.includes("source.rel='noopener noreferrer'"));
 assert.ok(ui.includes("راجع مصدر الصورة"));
 assert.ok(ui.includes("Review photo source"));
});


test('Photo preview links to allowlisted licence terms without unsafe external link attributes',()=>{
 const ui=fs.readFileSync(path.join(root,'assets/motorcycle-ui.js'),'utf8');
 assert.ok(ui.includes('creativecommons\\.org\\/licenses'));
 assert.ok(ui.includes("licence.href=photo.license_url"));
 assert.ok(ui.includes("licence.rel='noopener noreferrer'"));
 assert.ok(ui.includes("Review licence terms"));
 assert.ok(ui.includes('راجع شروط الترخيص'));
 for(const p of Object.values(m.photos))assert.match(p.license_url,/^https:\/\/creativecommons\.org\/licenses\/(by|by-sa)\/[0-9.]+\/$/);
});


test('Failed motorcycle hero reference is explicitly relabelled as generic illustration',()=>{
 const ui=fs.readFileSync(path.join(root,'assets/motorcycle-ui.js'),'utf8');
 assert.match(ui,/img\[data-moto-hero\]/);
 assert.match(ui,/\.closest\('\.motorcycle-photo'\)/);
 assert.match(ui,/\.moto-photo-disclaimer/);
 assert.match(ui,/Model photo unavailable offline; generic illustration only/);
 assert.match(ui,/صورة الموديل غير متاحة؛ المعروض رسم توضيحي عام فقط/);
});
