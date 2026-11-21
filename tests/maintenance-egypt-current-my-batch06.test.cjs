'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const coverage=require('../data/maintenance-research/egypt-market-maintenance-coverage-v1.json');
const batch=require('../data/maintenance-research/egypt-official-eligible-my2026-batch06.json');
test('four previously known eligible MY2026 records are unique and not re-counted',()=>{
 assert.equal(batch.records.length,4);assert.equal(new Set(batch.records.map(x=>x.record_id)).size,4);
 assert.equal(batch.summary.newly_eligible_years,0);
 assert.equal(coverage.records.length,68);assert.equal(coverage.summary.official_Egypt_MY2026_names,10);
 assert.equal(coverage.summary.official_Egypt_MY2025_names,1);assert.equal(coverage.summary.year_not_confirmed_names,57);
 for(const x of batch.records){
  const row=coverage.records.find(r=>r.id===x.record_id);
  assert.ok(row);assert.equal(row.model_year,2026);assert.equal(x.market,'EG');
  assert.equal(x.verified_official_market_listing,true);
  assert.equal(x.official_schedule_found,false);
  assert.equal(x.exact_variant_matched,false);
  assert.equal(x.approved_for_reminders,false);
  assert.equal(row.approved_for_reminders,false);
 }
});
test('manufacturer PDF and dashboard example never become an approved interval',()=>{
 const kardian=batch.records.find(x=>x.record_id==='eg-2026-renault-kardian');
 assert.ok(kardian.manual_pdf_url.startsWith('https://www.user-manual.renault.com/sites/renault/files/'));
 assert.equal(kardian.manual_kind,'manufacturer_owners_manual');
 assert.equal(kardian.manual_egypt_fitment,false);
 assert.equal(kardian.new_rules,0);
 assert.match(kardian.conflict,/30000km_12months/);
 assert.equal(batch.summary.new_rules,0);
 assert.equal(batch.summary.approved_for_reminders,0);
});
test('marketing brochures and owner manual selectors are never misclassified',()=>{
 const captiva=batch.records.find(x=>x.record_id==='eg-2026-chevrolet-captiva');
 const ev=batch.records.find(x=>x.record_id==='eg-2026-chevrolet-captiva-ev');
 assert.equal(captiva.manual_found,false);assert.equal(ev.manual_found,false);
 assert.match(captiva.variant_brochure_kind,/sales_brochure/);
 assert.equal(captiva.engine,'1450cc 1.5L DOHC Turbo 4-cylinder 148hp');
 assert.equal(captiva.transmission,'CVT');
 assert.equal(ev.engine,'single electric motor 201 hp');
});
test('export CSV contains one row per researched vehicle',()=>{
 const rows=fs.readFileSync(path.join(__dirname,'../data/maintenance-research/egypt-official-eligible-my2026-batch06.csv'),'utf8').trim().split(/\r?\n/);
 assert.equal(rows.length,5);
});
