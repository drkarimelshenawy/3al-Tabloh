'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const batch=require('../data/maintenance-research/egypt-additional-official-brands-batch12.json');
const market=require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
const approval=require('../data/maintenance-research/egypt-eligible-approval-gates-v1.json');
const score=require('../data/maintenance-research/egypt-market-coverage-scorecard-v1.json');
test('batch12 adds unique Egyptian model names with strictly separated year proof',()=>{
 assert.equal(batch.summary.official_brand_sources,23);
 assert.equal(batch.summary.new_egypt_brands,22);
 assert.equal(batch.summary.new_model_names,114);
 assert.equal(batch.new_rows.length,114);
 assert.equal(batch.summary.newly_MY2025_proven,1);
 assert.equal(batch.summary.newly_MY2026_proven,4);
 assert.equal(batch.summary.year_pending,109);
 assert.equal(batch.skipped.length,1);
 assert.equal(batch.skipped[0],'Jetour|T2');
 assert.ok(market.records.length>=142+batch.new_rows.length);
 assert.ok(score.egypt_official_sources_survey.distinct_brand_names>=45);
 assert.equal(market.summary.year_verified_2025,market.records.filter(x=>x.model_year===2025).length);
 assert.equal(market.summary.year_verified_2026,market.records.filter(x=>x.model_year===2026).length);
 assert.equal(market.summary.year_still_pending,market.records.filter(x=>x.model_year===null).length);
 assert.equal(approval.rows.length,market.records.filter(x=>[2025,2026].includes(x.model_year)).length);
 assert.equal(new Set(market.records.map(r=>r.id)).size,market.records.length);
 assert.equal(new Set(market.records.map(r=>r.make+'|'+r.model)).size,market.records.length);
 for(const item of batch.new_rows){
  const r=market.records.find(x=>x.id===item.id);
  assert.ok(r,item.id);
  assert.equal(r.model_year,item.MY);
  assert.equal(r.approved_for_reminders,false);
  assert.equal(r.owner_manual_url,null);
  if(r.make==='Haval'&&r.maintenance_schedule_url){
   assert.match(r.maintenance_schedule_url,/^https:\/\/(?:www\.)?greatwall\.eg\/media\/maintenance_schedules\/.+\.pdf$/);
   assert.equal(r.maintenance_exact_egypt_match,false);
  } else {
   assert.equal(r.maintenance_schedule_url,null);
  }
  assert.equal(r.owner_manual_exact_egypt_match,false);
  assert.equal(r.maintenance_exact_egypt_match,false);
  assert.ok(item.official_url.startsWith('https://'));
 }
});
test('EX30 EX90 XC60 XC90 MY2026 + Hongqi MY2025 have no auto fitment',()=>{
 const ids=batch.explicit_MY_proof.map(x=>x.make+'|'+x.model);
 assert.deepEqual(ids.sort(),['Hongqi|New HS5','Volvo|EX30','Volvo|EX90','Volvo|XC60','Volvo|XC90']);
 const xc90=market.records.find(x=>x.make==='Volvo'&&x.model==='XC90');
 assert.equal(xc90.model_year,2026);
 assert.ok(market.warnings.some(s=>s.includes('XC90')&&s.includes('2027')));
 for(const p of batch.explicit_MY_proof){
  const r=market.records.find(x=>x.make===p.make&&x.model===p.model);
  assert.equal(r.model_year,p.MY);
  assert.equal(r.approved_for_reminders,false);
  assert.ok(approval.rows.find(x=>x.record_id===r.id&&x.production_reminder_enabled===false));
 }
 assert.equal(batch.summary.exact_approved_schedules,0);
 assert.equal(batch.summary.reminders_enabled,0);
});
test('P7+ and P7 remain different models; portals cannot be full approved manuals',()=>{
 assert.ok(market.records.find(x=>x.make==='XPENG'&&x.model==='P7'));
 assert.ok(market.records.find(x=>x.make==='XPENG'&&x.model==='P7+'));
 assert.equal(new Set(market.records.filter(x=>x.make==='XPENG').map(x=>x.id)).size,6);
 for(const make of ['Volvo','Skoda']){
   const x=market.records.filter(x=>x.make===make);
   assert.ok(x.length>0);
   assert.ok(x.every(r=>r.owner_manual_url===null&&r.owner_manual_portal_url?.startsWith('https://')));
 }
 assert.equal(market.summary.official_2025_2026_exact_vehicle_schedules_approved,0);
 const csv=fs.readFileSync(path.join(__dirname,'../data/maintenance-research/egypt-official-showroom-master-v2.csv'),'utf8');
 assert.equal(csv.trim().split(/\r?\n/).length,market.records.length+1);
});
