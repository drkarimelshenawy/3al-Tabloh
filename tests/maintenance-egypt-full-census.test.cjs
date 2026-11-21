'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const raw=require('../assets/car-catalog.json');
const audit=require('../data/maintenance-research/egypt-full-catalog-1713-audit.json');
const official=require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
const s=require('../data/maintenance-research/egypt-market-coverage-scorecard-v1.json');
test('all 88 maker catalogs and 1713 legacy generations independently enumerated',()=>{
 assert.equal(raw.length,88);
 assert.equal(audit.counts.brands,88);
 assert.equal(audit.records.length,1713);
 assert.equal(raw.reduce((n,b)=>n+b.models.length,0),1713);
 assert.equal(audit.counts.ended_before_2025,879);
 assert.equal(audit.counts.possible_year_overlap_not_egypt_proof,834);
 assert.ok(audit.records.every(x=>!x.egypt_new_market_2025_2026_proven && !x.approved_for_reminders));
});
test('survey status classes partition every model; unknown year never auto-approved',()=>{
 assert.equal(official.records.length,official.summary.market_names_recorded);
 const cats={both_links:0,owner_manual_or_portal_only:0,schedule_link_only:0,no_document_links:0};
 let yrs={MY2025:0,MY2026:0,pending:0};
 const ids=new Set(),models=new Set();
 for(const r of official.records){
  assert.ok(!ids.has(r.id));ids.add(r.id);
  const key=(r.make+'|'+r.model).toLowerCase();
  assert.ok(!models.has(key));models.add(key);
  assert.equal(r.approved_for_reminders,false);
  assert.equal(r.maintenance_exact_egypt_match,false);
  const m=!!r.owner_manual_url,d=!!r.maintenance_schedule_url;
  cats[m&&d?'both_links':m?'owner_manual_or_portal_only':d?'schedule_link_only':'no_document_links']++;
  yrs[r.model_year===2025?'MY2025':r.model_year===2026?'MY2026':'pending']++;
 }
 assert.deepEqual(cats,s.egypt_official_sources_survey.document_link_status);
 assert.deepEqual(yrs,s.egypt_official_sources_survey.year_evidence);
 assert.equal(s.egypt_official_sources_survey.exact_owner_manual_engine_year_schedule_matched,0);
 assert.equal(s.egypt_official_sources_survey.reminders_enabled,0);
});
test('brand rollup and export CSV have accurate record counts',()=>{
 const sum=s.brand_breakdown.reduce((n,b)=>n+b.model_names,0);
 assert.equal(sum,official.records.length);
 assert.equal(s.egypt_official_sources_survey.distinct_brand_names,s.brand_breakdown.length);
 const base=path.join(__dirname,'../data/maintenance-research');
 const n=p=>fs.readFileSync(path.join(base,p),'utf8').trim().split(/\r?\n/).length;
 assert.equal(n('egypt-full-catalog-1713-audit.csv'),1714);
 assert.equal(n('egypt-official-showroom-master-v2.csv'),official.records.length+1);
 assert.equal(n('egypt-market-coverage-scorecard-v1.csv'),s.brand_breakdown.length+1);
});
