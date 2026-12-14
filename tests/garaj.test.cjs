const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');require('../assets/garaj/data.js');const C=require('../assets/garaj-core.js'),D=globalThis.TablohGarajData;const root=path.resolve(__dirname,'..');
const modelCount=rows=>rows.reduce((n,r)=>n+r.models.length,0);
test('source counts and complete referenced local logos',()=>{assert.equal(D.brands.length,347);assert.equal(modelCount(D.brands),610);assert.equal(D.brands.filter(x=>x.logo).length,164);for(const b of D.brands)if(b.logo)assert.ok(fs.existsSync(path.join(root,'assets/garaj',b.logo)),b.logo)});
test('all eight shapes times 12 colors have local preview assets',()=>{const shapes=new Set(Object.values(C.shapes).flat());assert.equal(shapes.size,8);assert.equal(C.palette.length,12);for(const s of shapes)for(const col of C.palette)assert.ok(fs.existsSync(path.join(root,'assets/garaj/previews',s+'-'+col.slice(1)+'.webp')))});
test('preserves existing car generation references and unions models without mutating input',()=>{const old=[{id:'hyundai',ar:'هيونداي',en:'Hyundai',models:[{n:'Elantra',g:'HD',f:2007},{n:'Elantra',g:'CN7',f:2021},{n:'Test legacy model',g:'T'}]}];const snap=JSON.stringify(old);const r=C.merge(D,old).rows.find(b=>b.id==='hyundai'&&b.kind==='car');assert.equal(JSON.stringify(old),snap);assert.equal(r.english,'Hyundai');assert.ok(r.models.some(m=>m.name==='Test legacy model'));assert.equal(r.models.find(m=>m.name==='Elantra').refs.filter(x=>x.source==='existing-car').length,2);assert.equal(r.models.filter(m=>C.norm(m.name)==='elantra').length,1)});
test('same brand in motorcycle and car remains separate',()=>{const r=C.merge(D).rows;assert.ok(r.some(b=>b.id==='honda'&&b.kind==='car'));assert.ok(r.some(b=>b.id==='honda'&&b.kind==='motorcycle'))});
test('Arabic and English aliases find same brand',()=>{const r=C.merge(D);for(const q of ['Toyota','تويتا','تويوتا'])assert.ok(C.available(r.rows,'car',{query:q,aliases:r.aliases}).some(b=>b.id==='toyota'),q)});
test('all list sorted and popular is a strict subset',()=>{const r=C.merge(D);const all=C.available(r.rows,'car',{all:true,lang:'en'}),pop=C.available(r.rows,'car');assert.ok(all.length>pop.length);assert.ok(pop.every(x=>x.kind==='car'));assert.ok(all.every((x,i)=>i===0||new Intl.Collator('en',{numeric:true,sensitivity:'base'}).compare(all[i-1].english,x.english)<=0))});
test('unmatched brand and no models supported',()=>{const r=C.merge(D);assert.equal(C.available(r.rows,'car',{query:'no-such-brand-xyz'}).length,0);assert.ok(r.rows.some(x=>!x.models.length))});
test('appearance cannot escape the local path and uses only compatible shapes',()=>{assert.equal(C.imageFor({vehicleKind:'car',garajShape:'../x',garajColor:'#f2f2f0'}),null);assert.equal(C.imageFor({vehicleKind:'car',garajShape:'scooter',garajColor:'#f2f2f0'}),null);assert.equal(C.imageFor({vehicleKind:'scooter_petrol',garajShape:'scooter',garajColor:'#f2f2f0'}),'assets/garaj/previews/scooter-f2f2f0.webp');assert.equal(C.imageFor({id:'old'}),null)});
test('legacy motorcycle ID selected only when model and type match',()=>{const moto={brands:[{id:'honda',name_en:'Honda',name_ar:'هوندا'}],models:[{id:'honda--pcx',brand_id:'honda',name_en:'PCX 160',category:'scooter_petrol',engine_cc:160},{id:'honda--wave',brand_id:'honda',name_en:'Wave 110',category:'commuter'}]};const b=C.merge(D,[],moto).rows.find(x=>x.kind==='motorcycle'&&x.id==='honda');assert.equal(C.motorcycleRef(b,'PCX 160','scooter_petrol','').id,'honda--pcx');assert.equal(C.motorcycleRef(b,'PCX 160','motorcycle',''),null);assert.equal(C.motorcycleRef(b,'Wave 110','motorcycle','').id,'honda--wave');assert.equal(C.motorcycleRef(b,'not a model','motorcycle',''),null)});
test('Egypt research reference retained as research only',()=>{const r=C.merge(D,[],{},[{id:'eg-1',make:'Toyota',model:'Test research',model_year:2025}]);const model=r.rows.find(b=>b.id==='toyota'&&b.kind==='car').models.find(m=>m.name==='Test research');assert.deepEqual(model.refs,[{source:'egypt-research',n:'Test research',egyptResearchId:'eg-1',year:2025}]);assert.ok(!('approved_for_reminders' in model.refs[0]))});
test('logos resolve formatted aliases consistently but never guess an ambiguous manufacturer',()=>{
 const lookup=(make,vehicleKind)=>C.brandFor(D.brands,{make,vehicleKind},D.aliases);
 for(const make of ['K G Mobility','كي جي إم','سانغ يونغ'])
  assert.equal(C.brandLogoFile(lookup(make,'car')),'assets/garaj/Brand-Logos/ssangyong.png');
 assert.equal(lookup('Honda','car').kind,'car');
 assert.equal(lookup('Honda','scooter_petrol').kind,'motorcycle');
 assert.equal(lookup('K G Mobility','motorcycle'),null);
 assert.equal(lookup('Unlisted Brand','car'),null);
 const a={kind:'car',id:'a',english:'Alpha'}, b={kind:'car',id:'b',english:'Beta'};
 assert.equal(C.brandFor([a,b],{make:'A L T'},{'a-l-t':'Alpha',alt:'Beta'}),null);
 assert.equal(C.brandFor([a,b],{make:'Alpha'},{alpha:'Beta'}),a);
 assert.equal(C.brandFor([a,{...b,aliases:['Alpha']}],{make:'Alpha'}),null);
 assert.equal(C.brandLogoFile({logo:'Brand-Logos/../../unused.png'}),null);
});
