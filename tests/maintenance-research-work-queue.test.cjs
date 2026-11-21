'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {generate,buildQueue,csvForQueue,filesForQueue}=require('../scripts/maintenance-research-work-queue.cjs');
const folder=path.join(__dirname,'..','data','maintenance-research');

test('queue snapshot mirrors all model rows and stays reproducible',()=>{
 const q=generate(), files=filesForQueue(q);
 for(const [name,expected] of Object.entries(files))
  assert.equal(fs.readFileSync(path.join(folder,name),'utf8'),expected,name);
 const ids=new Set(q.rows.map(r=>r.id));
 assert.equal(ids.size,q.rows.length);
 assert.equal(q.rows.length,q.summary.total_models);
 assert.deepEqual(q.model_year_scope,[2025,2026]);
 assert.equal(q.rows.filter(r=>r.current_approved_for_reminders).length,0);
});
test('queue counts reconcile with independent Egyptian research scorecard',()=>{
 const q=generate();
 const c=JSON.parse(fs.readFileSync(path.join(folder,'egypt-market-coverage-scorecard-v1.json'),'utf8')).egypt_official_sources_survey;
 assert.equal(q.summary.total_models,c.model_names);
 assert.equal(q.summary.verified_MY2025,c.year_evidence.MY2025);
 assert.equal(q.summary.verified_MY2026,c.year_evidence.MY2026);
 assert.equal(q.summary.year_unproven_or_out_of_scope,c.year_evidence.pending);
 assert.equal(q.summary.with_both_links,c.document_link_status.both_links);
 assert.equal(q.summary.with_manual_or_portal_link,c.document_link_status.both_links+c.document_link_status.owner_manual_or_portal_only);
 assert.equal(q.summary.with_schedule_link,c.document_link_status.both_links+c.document_link_status.schedule_link_only);
});
test('no unsupported model year ever qualifies as a verified MY2025/26 vehicle',()=>{
 const q=generate();
 for(const row of q.rows) {
  assert.equal(row.in_2025_2026_proven_scope,row.model_year===2025||row.model_year===2026);
  if(row.model_year===null) assert.ok(row.priority>=5);
  if(row.priority===1) assert.ok(row.in_2025_2026_proven_scope && row.owner_manual_or_portal_link && row.schedule_link);
 }
 for(let i=1;i<q.rows.length;i++)assert.ok(q.rows[i-1].priority<=q.rows[i].priority);
});
test('approval or eligibility-gate corruption blocks queue generation',()=>{
 const r=JSON.parse(fs.readFileSync(path.join(folder,'egypt-official-showroom-master-v2.json'),'utf8'));
 const g=JSON.parse(fs.readFileSync(path.join(folder,'egypt-eligible-approval-gates-v1.json'),'utf8'));
 const original=r.records[0].approved_for_reminders;
 r.records[0].approved_for_reminders=true;
 assert.throws(()=>buildQueue(r,g),/unsafe-roster-approval/);
 r.records[0].approved_for_reminders=original;
 const old=g.rows[0].production_reminder_enabled;
 g.rows[0].production_reminder_enabled=true;
 assert.throws(()=>buildQueue(r,g),/unsafe-or-stale-approval-gate/);
 g.rows[0].production_reminder_enabled=old;
 g.rows.push({...g.rows[0]});
 assert.throws(()=>buildQueue(r,g),/invalid-or-duplicate-gate/);
});
test('CSV values cannot trigger spreadsheet formula execution',()=>{
 const raw={rows:[{priority:1,phase:'x',make:'=HYPERLINK("evil")',model:'a',model_year:2025,id:'x',next_action:'x'}]};
 assert.match(csvForQueue(raw),/'=HYPERLINK/);
});
