'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),data=require('../assets/egypt-market-research-v1.json');
const dir=require('../egypt-market/catalog.js');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');

test('public Egypt market research snapshot is exactly 300 nonapproved models with 42 year claims',()=>{
 const valid=dir.validate(data);
 assert.equal(valid.models.length,300);
 assert.equal(data.summary.makes,55);
 assert.equal(data.summary.year_2025,9);
 assert.equal(data.summary.year_2026,33);
 assert.equal(data.summary.year_pending_or_out_of_scope,258);
 assert.equal(data.summary.approved_oem_maintenance_schedules,0);
 assert.equal(data.summary.automated_oem_reminders,0);
 assert.equal(new Set(data.models.map(x=>x.id)).size,300);
 assert.ok(data.models.every(x=>x.market==='EG'&&!x.approved_for_reminders&&!x.exact_owner_manual_variant_fitment&&!x.exact_maintenance_schedule_variant_fitment));
 assert.equal(data.notes.year_claim_does_not_confirm_current_sale,true);
 assert.equal(data.notes.owner_manual_link_may_be_a_selector_or_unmatched_regional_guide,true);
});

test('catalog search works in Arabic/English and MY filters without inventing years',()=>{
 assert.equal(dir.filter(data,{}).length,300);
 assert.equal(dir.filter(data,{year:'2025'}).length,9);
 assert.equal(dir.filter(data,{year:'2026'}).length,33);
 assert.equal(dir.filter(data,{year:'unproven'}).length,258);
 assert.ok(dir.filter(data,{search:'Elantra'}).some(x=>x.make==='Hyundai'));
 assert.ok(dir.filter(data,{make:'Renault',year:'2026'}).length>=5);
 assert.equal(dir.filter(data,{make:'Renault',year:'2025'}).length,0);
 assert.equal(dir.filter(data,{search:'a model that definitely does not exist'}).length,0);
});

test('app keeps original 88-make, 1713-model comprehensive catalog intact',()=>{
 const full=JSON.parse(read('assets/car-catalog.json'));
 assert.equal(full.length,88);
 assert.equal(full.reduce((n,x)=>n+x.models.length,0),1713);
 assert.equal(data.models.length,300);
});

test('no unknown model or link can forge official fitment or unsafe navigation',()=>{
 const bad=structuredClone(data);bad.models[0].approved_for_reminders=true;
 assert.throws(()=>dir.validate(bad),/unsafe-research-row/);
 bad.models[0].approved_for_reminders=false;
 bad.models[0].official_market_source='javascript:alert(1)';
 assert.throws(()=>dir.validate(bad),/unsafe-research-row/);
 assert.equal(dir.isSafeUrl('https://user:pass@hyundai-egypt.net/file.pdf'),false);
 assert.equal(dir.isSafeUrl('http://bydegypt.com/maintenance/'),false);
 assert.equal(dir.isSafeUrl('https://bydegypt.com/#unsafe'),false);
 assert.equal(dir.isSafeUrl('https://bydegypt.com/maintenance/'),true);
 const tampered=structuredClone(data);tampered.summary.year_2026=34;
 assert.throws(()=>dir.validate(tampered),/invalid-research-snapshot/);
});

test('new public directory renders no source snippets via innerHTML and never writes local user state',()=>{
 const js=read('egypt-market/catalog.js'),html=read('egypt-market/index.html');
 assert.ok(!js.includes('innerHTML'));
 assert.doesNotMatch(js,/indexedDB|localStorage|sessionStorage|\.put\(|\.post\(|\.delete\(/);
 assert.match(js,/textContent/);
 assert.match(html,/لن يولّد هذا الدليل أي تنبيه صيانة تلقائي/);
 assert.match(html,/دليل السيارات في مصر/);
 assert.doesNotMatch(html,/<script[^>]*src="https?:/);
 const raw=read('assets/egypt-market-research-v1.json');
 for(const forbidden of ['road-reports/','roadReportJournal:','"vehicleId":','"VIN":','"password":','"interval":','"approved_for_reminders": true']){
  assert.ok(!raw.includes(forbidden),forbidden);
 }
});

test('new directory is linked from original car onboarding and compiled app bundle',()=>{
 const source=read('src/app/03-access-and-vehicles.part');
 const compiled=read('assets/app.js');
 assert.match(source,/href="#\/module\/egypt-market"/);
 assert.match(compiled,/href="#\/module\/egypt-market"/);
 const pkg=JSON.parse(read('package.json'));
 assert.ok(pkg.scripts.check.includes('egypt-market/catalog.js'));
});

test('PWA offline cache and Pages output include only published Egypt directory data',()=>{
 const sw=read('sw.js'),build=read('scripts/build-pages.cjs');
 for(const link of ["'./egypt-market/index.html'","'./egypt-market/catalog.css?v=2'","'./egypt-market/catalog.js?v=2'","'./assets/egypt-market-research-v1.json?v=1'"])assert.ok(sw.includes(link),link);
 assert.match(sw,/isEgyptMarket/);
 assert.match(build,/'egypt-market'/);
 assert.doesNotMatch(build,/'data\/maintenance-research'/);
 const version=JSON.parse(read('package.json')).version;
 assert.ok(require('../scripts/release-version.cjs').releaseCode(version)>0);
 assert.match(sw,new RegExp("const CACHE='3al-tabloh-v"+version.replaceAll('.','\\.')+"-r([4-9]|[1-9][0-9]+)'"));
});
