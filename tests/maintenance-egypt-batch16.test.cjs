'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path');
const m=require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
const g=require('../data/maintenance-research/egypt-eligible-approval-gates-v1.json');
const a=require('../data/maintenance-research/egypt-gap-closures-batch16.json');
const idx=require('../data/maintenance-research/egypt-maintenance-rule-index-v1.json');
const sc=require('../data/maintenance-research/egypt-market-coverage-scorecard-v1.json');
const find=(make,model)=>m.records.find(v=>v.make===make&&v.model===model);
test('288 record baseline preserved, two MY2025 additions, seven other models year unknown',()=>{
 assert.ok(m.records.length>=296,'later research batches may only expand the roster');
 assert.equal(m.summary.year_verified_2025,m.records.filter(x=>x.model_year===2025).length);
 assert.equal(m.summary.year_verified_2026,m.records.filter(x=>x.model_year===2026).length);
 assert.equal(m.summary.year_still_pending,m.records.filter(x=>x.model_year===null).length);
 assert.equal(m.summary.unresolved_MY_2025_2026,m.summary.year_still_pending-m.summary.explicit_out_of_scope_model_year_records);
 assert.equal(m.summary.explicit_out_of_scope_model_year_records,1);
 assert.equal(sc.egypt_official_sources_survey.distinct_brand_names,55);
 assert.equal(new Set(m.records.map(x=>x.make+'|'+x.model)).size,m.records.length,'do not duplicate make/model pairs');
 assert.equal(g.rows.length,m.records.filter(x=>[2025,2026].includes(x.model_year)).length);
 assert.equal(sc.egypt_official_sources_survey.model_names,m.records.length);
 for(const r of m.records){assert.equal(r.approved_for_reminders,false);assert.equal(r.maintenance_exact_egypt_match,false);}
});
test('BYD F3 official MY2025 and manual/automatic shared source remain unapproved',()=>{
 const f=find('BYD','F3'),l=find('BYD','L3');
 assert.equal(f.model_year,2025);
 assert.equal(f.year_evidence_url,'https://bydegypt.com/en/byd-f3/');
 assert.ok(f.maintenance_schedule_url.endsWith('/maintenance/'));
 assert.equal(f.owner_manual_url,null);
 assert.equal(f.sales_brochure_not_owner_manual,true);
 assert.equal(l.model_year,null);assert.equal(l.official_documented_year,2023);
 assert.equal(l.eligibility_status,'excluded_outside_2025_2026');
 assert.equal(g.rows.filter(x=>x.record_id===f.id).length,1);
 assert.ok(!g.rows.some(x=>x.record_id===l.id));
});
test('Jolion Facelift 7DCT must not silently share Jolion Pro MY2025 or AT fluid schedule',()=>{
 const fl=find('Haval','Jolion Facelift'),pro=find('Haval','Jolion Pro');
 assert.equal(fl.model_year,null);assert.equal(pro.model_year,2025);
 assert.equal(fl.egypt_powertrain_from_product_page.transmission,'7DCT');
 assert.ok(fl.maintenance_schedule_url.includes('HAVAL-JOLION-CKD'));
 assert.equal(fl.owner_manual_url,null);
 assert.ok(fl.warranty_booklet_url.includes('Warranty-Booklet'));
 assert.equal(pro.maintenance_schedule_url,null);
 const conflict=a.candidate_maintenance_rules.find(x=>x.id.endsWith('transmission-oil-conflict'));
 assert.ok(conflict.notes.includes('7DCT'));assert.equal(conflict.approved_for_reminders,false);
});
test('New Mazda and AVATR and MG names stay unproven and Ford is excluded from new-car survey',()=>{
 assert.deepEqual(['Mazda3','CX-3'].map(x=>find('Mazda',x).model_year),[null,null]);
 assert.deepEqual(['07','11','12'].map(x=>find('AVATR',x).model_year),[null,null,null]);
 assert.ok(find('MG','MG3'));assert.ok(find('MG','MG Whale'));
 assert.ok(!m.records.some(x=>x.make==='Ford'));
 assert.ok(a.market_exclusions.some(x=>x.make==='Ford'));
});
test('21 new publisher-backed rules indexed without any active reminder or invented months',()=>{
 assert.equal(a.candidate_maintenance_rules.length,21);
 assert.ok(idx.rules.length>=165);
 assert.equal(idx.summary.approved_for_reminders,0);
 const rules=idx.rules.filter(x=>x.source_data_path==='data/maintenance-research/egypt-gap-closures-batch16.json');
 assert.equal(rules.length,21);
 for(const x of a.candidate_maintenance_rules){
  const inx=rules.find(r=>r.id===x.id);
  assert.ok(inx,x.id);
  assert.deepEqual(inx.interval,x.interval);
  assert.equal(inx.approved_for_reminders,false);
  assert.match(inx.official_publisher_url,/^https:\/\//);
  assert.equal(inx.model_year_Egypt_fitment,'NOT_APPROVED');
 }
 const manual=a.candidate_maintenance_rules.find(x=>x.id==='eg-b16-byd-f3-manual-transmission-oil');
 const auto=a.candidate_maintenance_rules.find(x=>x.id==='eg-b16-byd-f3-automatic-transmission-oil');
 assert.deepEqual(manual.interval.events_km,[40000,80000,120000]);
 assert.deepEqual(auto.interval.events_km,[50000]);
 assert.equal(auto.interval.months,null);
});
test('CSV outputs match changed records',()=>{
 const root=path.join(__dirname,'../data/maintenance-research');
 for(const [name,n] of [['egypt-official-showroom-master-v2.csv',m.records.length+1],['egypt-eligible-approval-gates-v1.csv',g.rows.length+1],['egypt-maintenance-rule-index-v1.csv',idx.rules.length+1]]){
  assert.equal(fs.readFileSync(path.join(root,name),'utf8').trim().split(/\r?\n/).length,n);
 }
});
