'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const core=require('../trips/trip-core.js');
const raw={id:'r1',vehicleId:'v1',date:'2026-11-20',from:'الإسكندرية',to:'القاهرة',purpose:'work',notes:'=bad <b>text</b>',startOdo:1230,endOdo:1280,manualDistanceKm:null,parkingCost:12,tollCost:8,createdAt:'2026-11-20T12:00:00Z',updatedAt:'2026-11-20T12:00:00Z'};
test('report projects private trips without mutating records or merging estimated km',()=>{
 const rows=[raw,{...raw,id:'r2',date:'2026-11-21',purpose:'personal',startOdo:null,endOdo:null,manualDistanceKm:14.5,tollCost:3},{...raw,id:'r3',purpose:'work',startOdo:null,endOdo:null,manualDistanceKm:null}];
 const original=JSON.stringify(rows),all=core.reportData(rows,'all','v1'),work=core.reportData(rows,'work','v1');
 assert.equal(all.stats.count,3);assert.equal(all.stats.confirmedKm,50);assert.equal(all.stats.estimatedKm,14.5);assert.equal(all.stats.unknownCount,1);
 assert.equal(all.stats.tollCost,19);assert.equal(all.stats.parkingCost,36);
 assert.equal(work.stats.count,2);assert.equal(work.stats.confirmedKm,50);assert.equal(work.stats.estimatedKm,0);assert.equal(work.stats.unknownCount,1);
 assert.ok(work.rows.every(r=>r.purpose==='work'));assert.equal(JSON.stringify(rows),original);
 assert.ok(Object.isFrozen(all)&&Object.isFrozen(work.rows));
});
test('report rejects invalid inputs and mixing different cars',()=>{
 assert.throws(()=>core.reportData({},'all','v1'),/invalid-report-rows/);
 assert.throws(()=>core.reportData([raw],'unknown','v1'),/invalid-report-filter/);
 assert.throws(()=>core.reportData([raw],'all','v2'),/vehicle-mismatch/);
 assert.throws(()=>core.reportData([{...raw,date:'2026-02-30'}],'all','v1'),/invalid-date/);
});
test('print UI is explicit, localized, safe and uses matching offline asset versions',()=>{
 const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
 const html=read('trips/index.html'),js=read('trips/trips.js'),css=read('trips/trips.css'),sw=read('sw.js');
 assert.match(html,/id="print"/);assert.match(html,/id="printReport"/);assert.match(html,/data-ar="طباعة \/ حفظ PDF"/);
 assert.match(js,/core\.reportData\(state\.rows,\$\('filter'\)\.value,state\.vehicleId\)/);
 assert.match(js,/window\.print\(\)/);assert.match(js,/root\.replaceChildren\(\)/);
 assert.match(js,/tr\.append\(el\('td','',value\)\)/);
 assert.doesNotMatch(js,/document\.write\(/);assert.doesNotMatch(js,/innerHTML\s*=/);
 assert.match(css,/@media print/);assert.match(css,/display:table-header-group/);
 assert.match(sw,/3al-tabloh-v0\.9\.10\.1-r10/);
 assert.match(html,/trips\.js\?v=0\.9\.10\.1/);
 assert.match(sw,/trips\/trips\.js\?v=0\.9\.10\.1/);
});
