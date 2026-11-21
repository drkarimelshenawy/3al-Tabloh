'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const merged=require('../data/maintenance-research/egypt-market-maintenance-coverage-v1.json');
const batch=require('../data/maintenance-research/egypt-official-current-my-batch04.json');
const megane=require('../data/maintenance-research/egypt-renault-megane-2026-trims.json');
test('Current-scope four-batch coverage totals and provenance',()=>{
 assert.deepEqual(merged.scope_years,[2025,2026]);
 assert.equal(merged.records.length,68);
 assert.equal(merged.summary.model_names_recorded,68);
 assert.equal(merged.summary.official_Egypt_MY2026_names,10);
 assert.equal(merged.summary.official_Egypt_MY2025_names,1);
 assert.equal(merged.summary.year_not_confirmed_names,57);
 assert.equal(batch.summary.new_models,8);
 assert.equal(batch.year_confirmed.length,2);
 assert.equal(batch.year_pending.length,6);
 assert.equal(batch.summary.new_maintenance_rules,0);
 assert.equal(merged.summary.approved_for_reminders,0);
 const ids=new Set(),names=new Set();
 for(const row of merged.records){
  assert.ok(row.id&&row.make&&row.model&&row.source_file);
  assert.equal(ids.has(row.id),false,'duplicate id: '+row.id);ids.add(row.id);
  const k=(row.make+row.model).toLowerCase().replace(/[^a-z0-9]/g,'');
  assert.equal(names.has(k),false,'duplicate model: '+k);names.add(k);
  assert.ok(row.model_year===null||[2025,2026].includes(row.model_year));
  assert.ok(row.year_evidence_url?.startsWith('https://'));
  assert.equal(row.approved_for_reminders,false);
  assert.equal(row.owner_manual_exact_egypt_match,false);
  assert.equal(row.maintenance_exact_egypt_match,false);
 }
});
test('Electric Spark and Captiva must be distinct from combustion Captiva',()=>{
 const spark=batch.year_confirmed.find(x=>x.model==='Spark EUV');
 const captivaEv=batch.year_confirmed.find(x=>x.model==='Captiva EV');
 assert.ok(spark&&captivaEv);
 assert.equal(spark.model_year,2026);assert.equal(captivaEv.model_year,2026);
 assert.equal(spark.vehicle_type,'BEV');assert.equal(captivaEv.vehicle_type,'BEV');
 assert.match(spark.year_proof_url,/MY26-Spark-Catalogue/);
 assert.match(captivaEv.year_proof_url,/2026-captiva-ev/);
 assert.ok(merged.records.some(x=>x.make==='Chevrolet'&&x.model==='Captiva'&&x.model_year===2026));
 assert.equal(spark.maintenance_schedule.intervals_verified.length,0);
 assert.equal(captivaEv.maintenance_schedule.intervals_verified.length,0);
});
test('Regional manuals and new MG entries stay unapproved',()=>{
 const ids=new Set();
 for(const row of batch.year_pending){
  assert.equal(row.model_year,null);
  assert.equal(row.approved_for_reminders,false);
  assert.equal(row.exact_variant_matched,false);
  assert.equal(row.owner_manual.fitment_matched,false);
  assert.equal(row.maintenance_schedule.intervals_verified.length,0);
  assert.equal(ids.has(row.id),false);ids.add(row.id);
 }
 assert.equal(batch.year_pending.filter(x=>!!x.owner_manual.url).length,3);
});
test('2026 Megane variants preserve engine differences without inflating model count',()=>{
 assert.equal(megane.variants.length,3);
 assert.equal(megane.variants.find(x=>x.trim==='Dynamic').engine_cc,null);
 assert.equal(megane.variants.find(x=>x.trim==='Signature').engine_cc,1600);
 assert.equal(megane.variants.find(x=>x.trim==='Signature Turbo').engine_cc,1300);
 assert.equal(megane.variants.find(x=>x.trim==='Signature Turbo').transmission,'7-speed automatic');
 assert.ok(megane.variants.every(x=>x.approved_for_reminders===false));
 assert.equal(merged.records.filter(x=>x.make==='Renault'&&x.model==='Megane').length,1);
});
test('One row per surveyed model in CSV',()=>{
 const fs=require('node:fs');const path=require('node:path');
 const csv=fs.readFileSync(path.join(__dirname,'../data/maintenance-research/egypt-market-maintenance-coverage-v1.csv'),'utf8');
 assert.equal(csv.trim().split(/\r?\n/).length,69);
});
