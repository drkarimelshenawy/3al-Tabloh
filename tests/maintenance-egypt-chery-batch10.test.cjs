'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const batch=require('../data/maintenance-research/egypt-chery-visual-matching-batch10.json');
const legacy=require('../data/maintenance-research/rules-batch01.json');
const roster=require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
test('6 Chery Egypt documents linked to existing model records without model-year guess',()=>{
 assert.equal(batch.model_documents.length,6);
 assert.equal(batch.summary.official_dealer_PDFs_visually_checked,6);
 assert.equal(batch.summary.verified_new_MY2025_2026,0);
 assert.equal(batch.summary.approved_2025_2026_schedules,0);
 assert.ok(roster.records.length>=109,'future batches must not delete existing model names');
 const ids=new Set();
 for(const doc of batch.model_documents){
  assert.ok(!ids.has(doc.record_id));ids.add(doc.record_id);
  const row=roster.records.find(x=>x.id===doc.record_id);
  assert.ok(row);assert.equal(row.model_year,null);
  assert.equal(row.maintenance_schedule_url,doc.official_schedule_pdf);
  assert.equal(row.approved_for_reminders,false);
  assert.equal(doc.actual_PDF_page_checked_1_based,1);
  assert.equal(doc.exact_year_engine_transmission_VIN_fitment_verified,false);
  assert.equal(doc.owner_manual_PDF_checked,false);
  assert.ok(doc.official_schedule_pdf.startsWith('https://www.chery-eg.com/media/maintenance_schedules/'));
 }
});
test('18 research rules do not duplicate existing source, item and action',()=>{
 assert.equal(batch.research_rules.length,18);
 const old=new Set(legacy.rules.map(r=>r.source_url+'|'+r.service_item+'|'+r.operation));
 const seen=new Set();
 for(const r of batch.research_rules){
   assert.ok(!seen.has(r.id));seen.add(r.id);
   assert.equal(old.has(r.source_pdf_url+'|'+r.service_item+'|'+r.operation),false);
   assert.equal(r.approved_for_reminders,false);
   assert.equal(r.auto_reminder_enabled,false);
   assert.equal(r.model_year,null);
   assert.equal(r.source_pdf_page_1_based,1);
   assert.ok(['replace','clean','inspect'].includes(r.operation));
   for(const v of Object.values(r.interval)){
    if(v===null||typeof v==='boolean'||typeof v==='string'||Array.isArray(v))continue;
    assert.ok(Number.isSafeInteger(v)&&v>0);
   }
 }
});
test('Chery transmission and PHEV conflicts remain safely segregated',()=>{
 const t=(model)=>batch.model_documents.find(x=>x.model===model);
 assert.equal(t('Tiggo 7 Pro').egypt_powertrain.gearbox,'CVT');
 assert.equal(t('Tiggo 7 Pro Max').egypt_powertrain.gearbox,'6-speed Wet DCT');
 assert.equal(t('Arrizo 8').egypt_powertrain.gearbox,'7-speed Wet DCT');
 assert.equal(t('Tiggo 9').egypt_powertrain.gearbox,'3-speed DHT');
 assert.equal(t('Tiggo 9').official_dealer_document_title_code,'T28 PHEV');
 assert.ok(batch.research_rules.find(r=>r.model==='Tiggo 9'&&r.service_item==='external_fuel_filter').interval.months===null);
 assert.ok(!batch.model_documents.some(d=>d.exact_year_engine_transmission_VIN_fitment_verified));
});
test('CSV has one row per distinct research rule',()=>{
 const p=path.join(__dirname,'../data/maintenance-research/egypt-chery-visual-matching-batch10.csv');
 assert.equal(fs.readFileSync(p,'utf8').trim().split(/\r?\n/).length,19);
});
