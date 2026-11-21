'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const coverage=require('../data/maintenance-research/egypt-market-maintenance-coverage-v1.json');
const batch=require('../data/maintenance-research/egypt-hyundai-official-batch05.json');
const optra=require('../data/maintenance-research/egypt-chevrolet-optra-official-2026-2027-conflict.json');
const prior=require('../data/maintenance-research/egypt-official-batch02.json');

test('8 Hyundai model-level PDFs added without inventing model years',()=>{
 assert.equal(coverage.records.length,68);
 assert.equal(coverage.summary.official_Egypt_MY2026_names,10);
 assert.equal(coverage.summary.official_Egypt_MY2025_names,1);
 assert.equal(coverage.summary.year_not_confirmed_names,57);
 assert.equal(coverage.summary.official_Egypt_schedule_model_name_links_only,18);
 assert.equal(batch.links.length,8);
 assert.equal(batch.summary.visually_inspected_PDFs,6);
 assert.equal(batch.summary.not_inspected_PDFs,2);
 assert.equal(batch.summary.approved_rules,0);
 const ids=new Set();
 for(const d of batch.links){
  assert.ok(!ids.has(d.record_id)); ids.add(d.record_id);
  const r=coverage.records.find(x=>x.id===d.record_id);
  assert.ok(r); assert.equal(r.model_year,null);
  assert.equal(r.approved_for_reminders,false);
  assert.equal(r.maintenance_exact_egypt_match,false);
  assert.equal(r.maintenance_schedule_url,d.pdf);
  assert.match(d.pdf,/^https:\/\/hyundai-egypt\.net\/.+\.pdf$/);
 }
});
test('18 source-linked, unapproved service instructions and no repeated old rules',()=>{
 assert.equal(batch.rules.length,18);
 const ids=new Set();
 const prev=new Set(prior.candidate_rules.map(x=>x.document_id+'|'+x.item+'|'+x.usage));
 const ops={};
 for(const r of batch.rules){
  assert.ok(!ids.has(r.id));ids.add(r.id);
  assert.equal(r.approved_for_reminders,false);
  assert.equal(r.exact_egypt_variant_matched,false);
  assert.equal(r.model_year_verified,false);
  assert.ok([1,2,3].includes(r.pdf_page_1_based));
  assert.ok(['replace','inspect','clean','rotate'].includes(r.operation));
  assert.equal(prev.has(r.document_id+'|'+r.service_item+'|'+r.conditions),false);
  ops[r.operation]=(ops[r.operation]||0)+1;
  for(const [k,v] of Object.entries(r.service_interval)){
   if(k==='mode'){assert.equal(typeof v,'string');continue;}
   assert.ok(v===null||(Number.isSafeInteger(v)&&v>0));
  }
 }
 assert.deepEqual(ops,{replace:14,inspect:2,clean:1,rotate:1});
});
test('IONIQ 5 N has dedicated two coolants; Venue month conflicts stay flagged',()=>{
 const find=id=>batch.rules.find(x=>x.id==='hyundai-eg-b05-'+id);
 assert.equal(find('ioniq5n-low-cool').service_interval.km,60000);
 assert.equal(find('ioniq5n-low-cool').service_interval.months,36);
 assert.equal(find('ioniq5n-std-cool').service_interval.km,120000);
 assert.equal(find('ioniq5n-std-cool').service_interval.subsequent_km,30000);
 assert.equal(find('ioniq5n-std-cool').service_interval.subsequent_months,24);
 assert.ok(!batch.rules.some(x=>x.document_id==='hy-current-ioniq6'&&x.service_item==='low_conductivity_coolant'));
 assert.ok(find('venue-cabin').flags.some(x=>x.includes('conflicts')));
 assert.ok(find('venue-belt-r').flags.some(x=>x.includes('conflicts')));
 assert.equal(find('venue-atf').service_interval.months,null);
 assert.equal(find('ioniq5n-tire').operation,'rotate');
});
test('Optra 2026 brochure + 2027 new product page cannot activate fitment',()=>{
 const row=coverage.records.find(x=>x.id===optra.record_id);
 assert.ok(row);assert.equal(row.model_year,null);
 assert.equal(optra.documented_year_2026,true);
 assert.equal(optra.current_new_sale_of_2026_confirmed,false);
 assert.equal(optra.live_product_page_label_year,2027);
 assert.equal(optra.approved_for_reminders,false);
 assert.equal(optra.manufacturer_owner_manual_2026,null);
 assert.equal(optra.manufacturer_service_schedule_2026,null);
});
test('CSVs match serialized model and candidate rule counts',()=>{
 const root=path.join(__dirname,'../data/maintenance-research');
 const a=fs.readFileSync(path.join(root,'egypt-market-maintenance-coverage-v1.csv'),'utf8').trim().split(/\r?\n/);
 const b=fs.readFileSync(path.join(root,'egypt-hyundai-official-batch05-rules.csv'),'utf8').trim().split(/\r?\n/);
 assert.equal(a.length,69);assert.equal(b.length,19);
});
