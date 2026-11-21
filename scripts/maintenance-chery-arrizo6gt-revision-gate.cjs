'use strict';
// Research-only Chery Egypt Arrizo 6 GT cross-document ambiguity validator.
// This module makes NO network requests and changes NO application/user records.
const research = require('../data/maintenance-research/egypt-chery-arrizo6gt-document-conflict-batch30.json');
const roster = require('../data/maintenance-research/egypt-official-showroom-master-v2.json');
const index = require('../data/maintenance-research/egypt-maintenance-rule-index-v1.json');

function auditOfficialDocumentRevisions(data, cars, rules) {
  const problems=[];
  const insist=(v,code)=>{if(!v)problems.push(code);};
  insist(data.schema==='egypt-chery-arrizo6gt-document-revision-conflict/1','unknown-schema');
  insist(data.market==='EG' && data.model==='Arrizo 6 GT' && data.make==='Chery','wrong-market-model');
  insist(data.manufacturer_launch_year_not_vehicle_MY === true,'launch-not-model-year');
  insist(data.manufacturer_launch_date==='2026-02-05','manufacturer-launch-source-date');
  insist(Array.isArray(data.official_documents) && data.official_documents.length === 2,'two-documents-required');
  const car = cars.records.find(x=>x.id===data.vehicle_record_id);
  insist(Boolean(car),'missing-existing-model');
  if (car) {
    insist(car.model==='Arrizo 6 GT' && car.make==='Chery' && car.market==='EG','roster-identity-mismatch');
    insist(car.model_year===null && car.approved_for_reminders===false && car.owner_manual_exact_egypt_match===false && car.maintenance_exact_egypt_match===false,'roster-my-unapproved');
    insist(car.document_variant_research?.actual_MY2025_2026_confirmed===false,'launch-year-promoted');
  }
  const gates=data.year_and_manual_gates;
  for(const key of ['explicit_egypt_MY2025_or_MY2026_for_this_powertrain','manufacturer_owner_manual_exact_found',
    'model_family_code_cross_document_proven','engine_code_fitment_proven','gearbox_code_fitment_proven',
    'document_revision_authoritative_priority_verified','ordinary_vs_severe_conditions_verified','source_republication_rights_proven']){
    insist(gates?.[key]===false,'missing-manufacturer-block:'+key);
  }
  insist(gates?.exact_model_year===null,'unsupported-model-year');
  insist(data.official_current_powertrain?.transmission_family==='6-speed wet DCT','powertrain-wet-dct-mismatch');
  insist(data.official_current_powertrain?.transmission_exact_code===null && data.official_current_powertrain?.engine_exact_code===null,'invented-powertrain-code');
  insist(data.approval?.status==='BLOCKED_BY_MANUFACTURER_DOCUMENT_REVISION_AND_MY_FITMENT' &&
    data.approval?.approved_schedule_variants===0 && data.approval?.approved_replacement_rules===0 && data.approval?.reminders_enabled===0,'approval-not-blocked');
  insist(rules.summary.approved_for_reminders===0,'existing-rule-index-not-research-only');

  const documents = data.official_documents;
  let differences=[];
  if (Array.isArray(documents) && documents.length===2){
    const ids=new Set();
    const urls=new Set();
    const wanted=[
      ['chery-arrizo6gt-ckd-warranty-with-schedule','https://www.chery-eg.com/media/warranty_booklets/Arrizo_6_GT_-CKD.pdf'],
      ['chery-arrizo6gt-m1dfl3-standalone-maintenance','https://www.chery-eg.com/media/maintenance_schedules/PM_Table_Arrizo_GT-2_SB51ijf.pdf']
    ];
    for(let j=0;j<documents.length;j++){
      const doc=documents[j], [id,expectedUrl]=wanted[j];
      insist(doc.id===id,'unexpected-document-identity');
      insist(doc.url===expectedUrl,'unexpected-manufacturer-url:'+doc.id);
      insist(!ids.has(doc.id) && !urls.has(doc.url),'duplicate-document');
      ids.add(doc.id);urls.add(doc.url);
      let parsed=null;
      try{parsed=new URL(doc.url)}catch{problems.push('invalid-source-url')}
      if(parsed)insist(parsed.protocol==='https:' && parsed.hostname==='www.chery-eg.com' &&
       !parsed.username && !parsed.password && !parsed.hash,'untrusted-manufacturer-URL');
      insist(doc.model_year_explicit===null && doc.engine_exact_code_explicit===null && doc.transmission_exact_code_explicit===null,'document-does-not-prove-powertrain-year');
      insist(doc.includes_maintenance_schedule===true && doc.owner_handbook_not_same_as_warranty_booklet===true,'source-classification');
      insist(doc.includes_owner_warranty === (j===0),'warranty-misclassified');
      insist(doc.visually_checked_pdf_pages_zero_based?.includes(j===0?7:0),'missing-page-evidence');
      insist(Array.isArray(doc.km_visit_grid) && Array.isArray(doc.month_visit_grid) &&
        doc.km_visit_grid.length===11 && doc.month_visit_grid.length===11,'invalid-grid-shape');
      if (Array.isArray(doc.km_visit_grid) && Array.isArray(doc.month_visit_grid)) {
        insist(doc.km_visit_grid.length===doc.month_visit_grid.length,'visit-grid-dimensions');
        for(let k=0;k<doc.km_visit_grid.length;k++){
          insist(Number.isInteger(doc.km_visit_grid[k]) && doc.km_visit_grid[k]>0 &&
            Number.isInteger(doc.month_visit_grid[k]) && doc.month_visit_grid[k]>0,'invalid-service-milestone');
          if(k>0)insist(doc.km_visit_grid[k]>doc.km_visit_grid[k-1] &&
            doc.month_visit_grid[k]>doc.month_visit_grid[k-1],'non-increasing-milestone');
        }
      }
    }
    const [warranty,standalone]=documents;
    if (Array.isArray(warranty.km_visit_grid) && Array.isArray(standalone.km_visit_grid) &&
        Array.isArray(warranty.month_visit_grid) && Array.isArray(standalone.month_visit_grid)){
      insist(JSON.stringify(warranty.km_visit_grid)===JSON.stringify(standalone.km_visit_grid),'different-odometer-grids');
      differences=warranty.km_visit_grid.map((km,i)=>({
        km,booklet_month:warranty.month_visit_grid[i],standalone_month:standalone.month_visit_grid[i]
      })).filter(x=>x.booklet_month!==x.standalone_month);
    }
  }
  const cmp=data.document_grid_comparison;
  insist(differences.length===9 && cmp?.mismatch_count_expected===9,'unexpected-month-grid-variance');
  insist(differences[0]?.km===20000 && differences[0]?.booklet_month===18 && differences[0]?.standalone_month===24,'missed-primary-safety-conflict');
  insist(cmp?.first_mismatch_at_km===differences[0]?.km &&
    cmp?.first_mismatch_booklet_month===differences[0]?.booklet_month &&
    cmp?.first_mismatch_standalone_month===differences[0]?.standalone_month,'conflict-report-out-of-sync');

  const related = rules.rules.filter(x=>data.existing_research_schedule_rules.includes(x.id));
  insist(related.length===data.existing_research_schedule_rules.length && related.length===5,'missing-existing-arrizo-rule');
  for(const rule of related){
    insist(rule.approved_for_reminders===false && rule.model_year_Egypt_fitment==='NOT_APPROVED' &&
      rule.engine_transmission_fuel_condition_fitment==='NOT_APPROVED','auto-approved-dated-rule:'+rule.id);
  }
  const policy = data.safety_policy;
  insist(policy?.research_only===true && policy?.no_automatic_schedule_publication===true &&
    policy?.no_automatic_reminders===true && policy?.no_road_reports_revival===true,'invalid-research-policy');
  const json=JSON.stringify(data);
  insist(!json.includes('roadReportJournal:') && !json.includes('road-reports/'),'retired-road-feature-reintroduced');
  return {ok:problems.length===0,problems,differences,
    conclusion:'BLOCKED_UNTIL_MANUFACTURER_MY_POWERTRAIN_AND_DOCUMENT_PRIORITY_EVIDENCE',
    examined_existing_rules:related.length};
}
function auditCurrent() {return auditOfficialDocumentRevisions(research,roster,index);}
if(require.main===module){
  const result=auditCurrent();
  process.stdout.write(JSON.stringify(result,null,2)+'\n');
  if(!result.ok)process.exitCode=1;
}
module.exports={auditOfficialDocumentRevisions,auditCurrent};
