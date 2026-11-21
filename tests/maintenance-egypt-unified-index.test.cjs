'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const merged=require('../data/maintenance-research/egypt-maintenance-rule-index-v1.json');
const specs=[
 ['rules-batch01.json','rules'],['egypt-official-batch02.json','candidate_rules'],['egypt-official-current-my-batch03.json','candidate_maintenance_rules'],
 ['egypt-hyundai-elantra-ad-fl-2025-evidence.json','schedule_rules'],['egypt-hyundai-official-batch05.json','rules'],
 ['egypt-changan-official-service-batch07.json','rules'],['egypt-chery-visual-matching-batch10.json','research_rules'],['egypt-gap-closures-batch16.json','candidate_maintenance_rules'],['egypt-peugeot-haval-batch17.json','candidate_maintenance_rules']
];
test('every original research rule is present once, with exact source JSON interval',()=>{
 const ids=new Set();
 let count=0;
 for(const [name,key] of specs){
   const data=require('../data/maintenance-research/'+name);
   const source=data[key];
   const subset=merged.rules.filter(x=>x.source_data_path==='data/maintenance-research/'+name);
   assert.equal(source.length,subset.length);
   const map=new Map(subset.map(x=>[x.id,x]));
   for(const r of source){
    assert.ok(!ids.has(r.id));ids.add(r.id);count++;
    const x=map.get(r.id);
    assert.ok(x,'missing '+r.id);
    assert.deepEqual(x.interval,r.schedule??r.interval??r.service_interval);
    assert.equal(x.service_item,r.service_item??r.item);
    assert.equal(x.operation,r.operation??r.action);
    assert.equal(x.approved_for_reminders,false);
    assert.equal(x.release_channel,'research_only_no_user_notifications');
    assert.match(x.official_publisher_url,/^https:\/\//);
   }
 }
 assert.equal(count,189);
 assert.equal(merged.summary.research_instructions,count);
 assert.equal(merged.summary.unique_research_ids,count);
 assert.equal(merged.summary.approved_for_reminders,0);
});
test('record export exactly matches index row count without PDF data',()=>{
 const csv=fs.readFileSync(path.join(__dirname,'../data/maintenance-research/egypt-maintenance-rule-index-v1.csv'),'utf8');
 assert.equal(csv.trim().split(/\r?\n/).length,merged.rules.length+1);
 assert.equal(merged.policy.do_not_redistribute_PDF,true);
 assert.ok(merged.rules.every(r=>r.model_year_Egypt_fitment==='NOT_APPROVED'));
});
