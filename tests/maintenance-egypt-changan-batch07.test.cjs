'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const d=require('../data/maintenance-research/egypt-changan-official-service-batch07.json');
const m=require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
test('Six official Changan PDFs, 16 page-linked rules and zero approvals',()=>{
 assert.equal(d.documents.length,6);
 assert.equal(d.rules.length,16);
 assert.equal(d.summary.document_to_showroom_model_linked,5);
 assert.equal(d.summary.automatic_reminders_approved,0);
 assert.equal(m.summary.maintenance_document_links_model_name_level,m.records.filter(x=>!!x.maintenance_schedule_url).length);
 const ids=new Set(),byDoc=new Set(d.documents.map(x=>x.id));
 for(const x of d.documents){
  assert.equal(x.Pdf_embedded,false);assert.equal(x.model_year_2025_2026_verified,false);
  assert.equal(x.approved_for_reminders,false);
  assert.ok(x.source_url.startsWith('https://changan.com.eg/'));
  assert.ok(x.PDF_pages_checked_1based.length>0);
 }
 for(const r of d.rules){
  assert.ok(!ids.has(r.id));ids.add(r.id);
  assert.ok(byDoc.has(r.document_id));
  assert.ok(['clean','inspect','replace','rotate'].includes(r.operation));
  assert.equal(r.approved_for_reminders,false);
  assert.equal(r.model_year_fitment,'pending');
  assert.ok(r.source_page_pdf_1based>=1);
 }
});
test('EADO DT document must not silently become generic showroom EADO manual',()=>{
 const e=m.records.find(x=>x.make==='Changan'&&x.model==='EADO');
 assert.ok(e);assert.equal(e.maintenance_schedule_url,null);
 assert.ok(e.maintenance_schedule_status.includes('NOT_matched'));
 const c=d.rules.filter(x=>x.document_model==='EADO PLUS');
 assert.ok(c.some(x=>x.operation==='clean'));assert.ok(c.some(x=>x.operation==='replace'));
 const u=d.rules.filter(x=>x.document_model==='UNI-V');
 assert.ok(u.some(x=>x.service_item==='AT_transmission_oil'));
 assert.ok(u.some(x=>x.service_item==='DCT_transmission_oil_and_pressure_filter'));
});
test('Changan CSV and official Egyptian roster stay synchronized',()=>{
 const base=path.join(__dirname,'../data/maintenance-research/');
 const count=p=>fs.readFileSync(path.join(base,p),'utf8').trim().split(/\r?\n/).length;
 assert.equal(count('egypt-changan-official-service-batch07.csv'),17);
 assert.equal(count('egypt-official-showroom-master-v2.csv'),m.records.length+1);
 assert.equal(m.summary.official_2025_2026_exact_vehicle_schedules_approved,0);
});
