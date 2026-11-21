'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const m=require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
const b=require('../data/maintenance-research/egypt-peugeot-haval-batch17.json');
const g=require('../data/maintenance-research/egypt-eligible-approval-gates-v1.json');
const idx=require('../data/maintenance-research/egypt-maintenance-rule-index-v1.json');
test('4 official MY proofs do not create fictitious maintenance approval',()=>{
 assert.ok(m.records.length>=296,'later research batches must retain surveyed models');
 assert.equal(m.summary.year_verified_2025,m.records.filter(x=>x.model_year===2025).length);assert.equal(m.summary.year_verified_2026,m.records.filter(x=>x.model_year===2026).length);
 assert.equal(m.summary.year_still_pending,m.records.filter(x=>x.model_year===null).length);assert.equal(b.Peugeot_MY_evidence.length,4);
 assert.deepEqual(b.Peugeot_MY_evidence.map(x=>x.MY),[2026,2026,2025,2026]);
 for(const x of b.Peugeot_MY_evidence){
  const r=m.records.find(v=>v.id===x.record_id);assert.ok(r);
  assert.equal(r.model_year,x.MY);assert.equal(r.manufacturer_sales_brochure_not_owner_manual,true);
  assert.equal(r.maintenance_schedule_url,null);assert.equal(r.approved_for_reminders,false);
 }
 const x=m.records.find(r=>r.make==='Peugeot'&&r.model==='408');
 assert.equal(x.newer_My_408_brochure_conflict.newer_MY,2027);
 assert.equal(g.rows.length,m.records.filter(x=>[2025,2026].includes(x.model_year)).length);
 assert.equal(g.summary.confirmed_MY_names,g.rows.length);
 assert.equal(g.summary.reminders_enabled,0);
});
test('5 dealer PDFs inspected: 4 newly linked; EV and gearbox variations fail closed',()=>{
 assert.equal(b.Haval_PDF_matching.length,5);
 assert.equal(b.summary.new_Haval_dealer_PDF_links,4);
 for(const x of b.Haval_PDF_matching){
  const r=m.records.find(v=>v.id===x.record_id);assert.ok(r);
  assert.equal(r.model_year,null);
  assert.equal(r.maintenance_schedule_url,x.direct_Egypt_maintenance_pdf);
  assert.equal(r.maintenance_exact_egypt_match,false);
  assert.deepEqual(x.pdf_pages_visually_checked,[1]);
  assert.equal(x.automatic_reminders_approved,false);
 }
 const v=b.Haval_PDF_matching.find(x=>x.model==='V7');
 assert.ok(v.printed_PDF_model_or_variant.includes('HEV'));
 assert.ok(v.powertrain_or_document_scope.includes('not_PHEV'));
 const n=b.Haval_PDF_matching.find(x=>x.model==='New H6');
 assert.ok(n.powertrain_or_document_scope.includes('AT_PDF'));
});
test('24 safe research rules preserve Haval HEV powertrain-specific fluid intervals',()=>{
 assert.equal(b.candidate_maintenance_rules.length,24);
 const r=(model,item,operation)=>b.candidate_maintenance_rules.find(x=>x.model===model&&x.service_item===item&&x.operation===operation);
 assert.equal(r('H6 HEV','DHT_transmission_fluid','replace').interval.distance_km,60000);
 assert.equal(r('H7 HEV','DHT_transmission_fluid','replace').interval.distance_km,80000);
 assert.equal(r('H7 HEV','engine_coolant','replace').interval.first_distance_km,80000);
 assert.equal(r('H7 HEV','engine_coolant','replace').interval.subsequent_distance_km,40000);
 assert.equal(r('V7','rear_reducer_oil','replace').interval.mode,'distance_only_AWD_equipped');
 assert.ok(r('New H6','transmission_fluid_AT_wording','replace').flags.some(x=>x.includes('BLOCK')));
 assert.ok(b.candidate_maintenance_rules.every(x=>x.approved_for_reminders===false));
 assert.ok(idx.rules.length>=189);assert.equal(idx.summary.research_instructions,idx.rules.length);
 assert.ok(idx.rules.every(x=>!x.approved_for_reminders));
});
test('CSV exports are in sync',()=>{
 const dir=path.join(__dirname,'../data/maintenance-research/');
 for(const [name,expected] of [['egypt-official-showroom-master-v2.csv',m.records.length+1],['egypt-maintenance-rule-index-v1.csv',idx.rules.length+1],['egypt-eligible-approval-gates-v1.csv',g.rows.length+1]]){
  const n=fs.readFileSync(path.join(dir,name),'utf8').trim().split(/\r?\n/).length;
  assert.equal(n,expected,name);
 }
});
