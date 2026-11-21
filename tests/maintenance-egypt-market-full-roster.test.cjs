'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const old=require('../data/maintenance-research/egypt-market-maintenance-coverage-v1.json');
const j=require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
test('full market survey additions never reassign previously validated model years',()=>{
 assert.equal(j.records.length,old.records.length+j.summary.new_model_names);
 assert.equal(j.summary.old_market_records_unchanged,old.records.length);
 assert.equal(j.summary.year_verified_2025,j.records.filter(x=>x.model_year===2025).length);
 assert.equal(j.summary.year_verified_2026,j.records.filter(x=>x.model_year===2026).length);
 assert.equal(j.summary.year_still_pending,j.records.filter(x=>x.model_year===null).length);
 const ids=new Set(),names=new Set();
 for(const r of j.records){
 assert.ok(!ids.has(r.id));ids.add(r.id);
 const k=(r.make+'|'+r.model).trim().toLowerCase(); // Preserve +: XPENG P7+ is distinct from P7.
 assert.ok(!names.has(k));names.add(k);
 assert.ok(r.model_year===null||[2025,2026].includes(r.model_year));
 assert.equal(r.approved_for_reminders,false);
 assert.equal(r.maintenance_exact_egypt_match,false);
 }
 assert.equal(j.summary.official_2025_2026_exact_vehicle_schedules_approved,0);
});
test('new brand catalog-only models are not falsely marked in scope',()=>{
 for(const r of j.records.slice(old.records.length).filter(x=>x.model_year===null)){
 assert.equal(r.model_year,null);
 assert.equal(r.owner_manual_exact_egypt_match,false);
 assert.equal(r.maintenance_exact_egypt_match,false);
 assert.equal(r.approved_for_reminders,false);
 assert.ok(r.official_market_listing_url.startsWith('https://'));
 }
 const byd=j.records.filter(x=>x.make==='BYD');
 assert.equal(byd.length,2);
 assert.ok(byd.every(x=>x.listing_source_kind.includes('not_proven_current_sale')));
});
test('published CSV covers every model-name row',()=>{
 const f=fs.readFileSync(path.join(__dirname,'../data/maintenance-research/egypt-official-showroom-master-v2.csv'),'utf8');
 assert.equal(f.trim().split(/\r?\n/).length,j.records.length+1);
});
