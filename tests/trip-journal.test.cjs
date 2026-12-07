'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const trips=require('../trips/trip-core.js');
const basis=Object.freeze({id:'trip-a',vehicleId:'car-a',date:'2026-11-21',from:'المنصورة',to:'القاهرة',purpose:'work',notes:'',startOdo:50000,endOdo:50115,manualDistanceKm:null,parkingCost:12.75,tollCost:10,source:'manual',createdAt:'2026-11-21T04:00:00Z',updatedAt:'2026-11-21T04:00:00Z'});
test('manual trip creates reliable odometer distance and expenses only from user inputs',()=>{
 const row=trips.validate(basis),d=trips.distance(row),summary=trips.summary([row]);
 assert.deepEqual(d,{km:115,quality:'odometer'});assert.equal(summary.confirmedKm,115);assert.equal(summary.estimatedKm,0);
 assert.equal(summary.parkingCost,12.75);assert.equal(summary.tollCost,10);assert.equal(summary.count,1);
 assert.equal(row.source,'manual');assert.equal(Object.isFrozen(row),true);
});
test('trip journal never manufactures a distance when readings are incomplete',()=>{
 assert.throws(()=>trips.validate({...basis,endOdo:null}),/partial-odometer/);
 assert.throws(()=>trips.validate({...basis,endOdo:49999}),/invalid-odometer/);
 assert.throws(()=>trips.validate({...basis,startOdo:50001.4}),/invalid-odometer/);
 const unknown=trips.validate({...basis,startOdo:null,endOdo:null});
 assert.deepEqual(trips.distance(unknown),{km:null,quality:'unknown'});
});
test('user estimates remain explicitly separate from confirmed odometer distances',()=>{
 const guess=trips.validate({...basis,id:'est',startOdo:null,endOdo:null,manualDistanceKm:12.5});
 assert.deepEqual(trips.distance(guess),{km:12.5,quality:'estimated'});
 assert.deepEqual({...trips.summary([trips.validate(basis),guess, trips.validate({...basis,id:'unk',startOdo:null,endOdo:null})])},
 {count:3,confirmedKm:115,estimatedKm:12.5,unknownCount:1,parkingCost:38.25,tollCost:30});
 assert.throws(()=>trips.validate({...basis,manualDistanceKm:12.5}),/conflicting-distance/);
});
test('bad dates, forged costs, form injection, foreign cars, duplicate ids are rejected',()=>{
 for(const bad of ['2026-02-30','2026-13-01','2026-2-3','not-date'])assert.throws(()=>trips.validate({...basis,date:bad}),/invalid-date/);
 for(const bad of [-1,Infinity,100000001])assert.throws(()=>trips.validate({...basis,parkingCost:bad}),/invalid-cost/);
 assert.throws(()=>trips.validate({...basis,purpose:'fleet'}),/invalid-purpose/);
 assert.throws(()=>trips.validate({...basis,from:'x'.repeat(102)}),/invalid-place/);
 assert.throws(()=>trips.nextJournal(null,{type:'upsert',row:{...basis,vehicleId:'other'}},basis.vehicleId),/vehicle-mismatch/);
 assert.throws(()=>trips.nextJournal(null,{type:'delete',id:'missing'},basis.vehicleId),/trip-not-found/);
 const corrupt={version:1,revision:3,entries:[basis,{...basis,from:'duplicate id'},{...basis,id:'foreign',vehicleId:'other'}, {...basis,id:'bad',endOdo:-4}]};
 assert.equal(trips.validateJournal(corrupt,basis.vehicleId).entries.length,1);
 assert.equal(trips.validateJournal(corrupt,basis.vehicleId).invalidCount,3);
 assert.equal(trips.validateJournal({revision:3,entries:[basis]},basis.vehicleId).invalidCount,1);
 assert.throws(()=>trips.nextJournal({revision:3,entries:[basis]},{type:'upsert',row:basis},basis.vehicleId),/journal-corrupt/);
 assert.throws(()=>trips.nextJournal(corrupt,{type:'upsert',row:basis},basis.vehicleId),/journal-corrupt/);
});
test('editing preserves original creation date, deleting only selected row, revision increments',()=>{
 const a=trips.nextJournal(null,{type:'upsert',row:basis},basis.vehicleId);
 assert.equal(a.revision,1);assert.equal(a.entries.length,1);
 const b=trips.nextJournal(a,{type:'upsert',row:{...basis,to:'الإسكندرية',createdAt:'fake date',updatedAt:'new date'}},basis.vehicleId);
 assert.equal(b.revision,2);assert.equal(b.entries[0].to,'الإسكندرية');assert.equal(b.entries[0].createdAt,basis.createdAt);
 const c=trips.nextJournal(b,{type:'delete',id:basis.id},basis.vehicleId);
 assert.equal(c.revision,3);assert.equal(c.entries.length,0);
});
test('CSV export resists formula injection and escapes unicode, quotes, commas',()=>{
 const csv=trips.toCSV([trips.validate({...basis,from:'=HYPERLINK("x","y")',to:'القاهرة, "وسط"'})]);
 assert.match(csv,/"'=HYPERLINK\(""x"",""y""\)"/);
 assert.match(csv,/"القاهرة, ""وسط"""/);assert.match(csv,/\r\n/);
});
test('one thousand entry bound prevents oversized settings payload',()=>{
 const existing={version:1,revision:1,entries:Array.from({length:trips.MAX_TRIPS},(_,i)=>trips.validate({...basis,id:'t-'+i}))};
 assert.throws(()=>trips.nextJournal(existing,{type:'upsert',row:{...basis,id:'overflow'}},basis.vehicleId),/trip-limit/);
});
test('public trips module is shipped safely and backed up via settings store',()=>{
 const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
 assert.match(read('assets/data-services.js'),/'tripJournal:'/);
 const profile=read('src/app/05-vehicle-profile.part');
 assert.ok(profile.includes('href="#/module/trips"'));
 assert.match(profile,/الرحلات والتكاليف/);
 assert.match(read('src/app/06-install-and-settings.part'),/snapshot\.settings/);
 assert.match(read('scripts/build-pages.cjs'),/'trips'/);
 assert.match(read('sw.js'),/trips\/index\.html/);
 const html=read('trips/index.html');assert.match(html,/Content-Security-Policy/);assert.doesNotMatch(html,/geolocation|bluetooth|googleapis\.com/);
 assert.match(html,/href="parking\.html"/);
 const parking=read('trips/parking.html');assert.match(parking,/id="parkingEntries"/);assert.match(parking,/connect-src 'self' https:\/\/www\.googleapis\.com https:\/\/openidconnect\.googleapis\.com;/);
});

test('offline install paths match exact nested-page requests without stale query versions',()=>{
 const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
 const sw=read('sw.js');
 for(const relative of ['diagnostics/catalog-core.js','diagnostics/diagnostics.js','diagnostics/diagnostics.css','diagnostics/codes.json','roadside/roadside.css','roadside/roadside.js']){
  const file=relative.startsWith('diagnostics/')?'diagnostics/index.html':'roadside/index.html';
  const name=relative.split('/').at(-1);
  const assets=[...read(file).matchAll(/(?:src|href)="([^"]+)"/g)].map(x=>x[1]);
  const served=assets.find(asset=>asset.split('?')[0]===name);
  if(!relative.endsWith('.json'))assert.ok(served,'missing page asset '+relative);
  const cachePath=relative.slice(0,relative.lastIndexOf('/')+1)+(served||name);
  assert.ok(sw.includes("'./"+cachePath+"'"),'missing exact offline resource '+cachePath);
 }
 assert.match(read('diagnostics/diagnostics.js'),/fetch\('codes\.json'/);
});