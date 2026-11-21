'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const domain=require('../road-reports/report-core.js'),store=require('../road-reports/report-store.js');
const original={id:'note-1',vehicleId:'car-1',date:'2026-11-21',area:'شارع رئيسي قرب ميدان عام',kind:'pothole',severity:'medium',note:'تمت الملاحظة بعد التوقف',source:'manual',verified:false};
const root=path.resolve(__dirname,'..');
const file=p=>fs.readFileSync(path.join(root,p),'utf8');
test('road journal validates manual-only subjective observations',()=>{
 const row=domain.validate(original);assert.equal(row.verified,false);assert.equal(row.source,'manual');assert.ok(Object.isFrozen(row));
 for(const change of [{kind:'detected'},{severity:'critical'},{area:'x'},{date:'2026-02-30'},{area:'x'.repeat(121)}]){
  assert.throws(()=>domain.validate({...original,...change}));
 }
});
test('road journal preserves old rows across optimistic edits and deletes',()=>{
 const a=domain.change(null,{type:'upsert',row:original},'car-1');assert.equal(a.revision,1);
 const b=domain.change(a,{type:'upsert',row:{...original,area:'مكان آخر',createdAt:'fake'}},'car-1');assert.equal(b.revision,2);
 assert.equal(b.entries[0].area,'مكان آخر');assert.equal(b.entries[0].source,'manual');
 const c=domain.change(b,{type:'delete',id:original.id},'car-1');assert.equal(c.revision,3);assert.deepEqual(c.entries,[]);
 assert.throws(()=>domain.change(c,{type:'delete',id:'none'},'car-1'),/report-missing/);
});
test('restored data corruption is quarantined, never discarded before writing',()=>{
 for(const bad of [{revision:1,entries:[]},{version:1,revision:-1,entries:[]},{version:1,revision:1,entries:[{...original,vehicleId:'other'}]},{version:1,revision:1,entries:[{...original,verified:true}]}]){
  assert.ok(domain.journal(bad,'car-1').invalidCount>0);
  assert.throws(()=>domain.change(bad,{type:'upsert',row:original},'car-1'),/journal-corrupt/);
 }
 assert.throws(()=>domain.change({version:1,revision:Number.MAX_SAFE_INTEGER,entries:[]},{type:'upsert',row:original},'car-1'),/journal-revision-exhausted/);
 assert.throws(()=>domain.change(null,{type:'upsert',row:{...original,vehicleId:'other'}},'car-1'),/vehicle-mismatch/);
});
test('CSV export guards against spreadsheet formula injection',()=>{
 const row=domain.validate({...original,area:'=HYPERLINK("x")'});
 const csv=domain.toCSV([row]);assert.match(csv,/"'=HYPERLINK\(""x""\)"/);assert.match(csv,/2026-11-21/);
 assert.equal(domain.summary([row]).potholes,1);
});
test('road module uses existing settings store and is removed with vehicle',()=>{
 assert.equal(store.KEY,'roadReportJournal:');assert.match(file('assets/data-services.js'),/'roadReportJournal:'/);
 assert.match(file('scripts/build-pages.cjs'),/'road-reports'/);
 const sw=file('sw.js');assert.match(sw,/road-reports\/index\.html/);assert.match(sw,/road-reports\/report-core\.js/);
 const html=file('road-reports/index.html');assert.match(html,/Content-Security-Policy/);assert.match(html,/غير متحقق/);
 assert.doesNotMatch(file('road-reports/report.js'),/navigator\.geolocation|bluetooth|deviceorientation|devicemotion|fetch\s*\(/i);
 assert.match(file('trips/index.html'),/href="\.\.\/road-reports\//);
});
test('bounded report journal cannot exceed 500 reports per vehicle',()=>{
 const old={version:1,revision:1,entries:Array.from({length:domain.MAX_REPORTS},(_,i)=>domain.validate({...original,id:'n-'+i}))};
 assert.throws(()=>domain.change(old,{type:'upsert',row:{...original,id:'overflow'}},'car-1'),/report-limit/);
});