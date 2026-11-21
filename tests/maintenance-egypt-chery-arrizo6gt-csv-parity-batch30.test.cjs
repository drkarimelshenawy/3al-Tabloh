'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const source=require('../data/maintenance-research/egypt-chery-arrizo6gt-document-conflict-batch30.json');

test('11 rows of official CKD vs M1DFL3 visit-month research are identical in JSON and CSV',()=>{
 const p=path.join(__dirname,'../data/maintenance-research/egypt-chery-arrizo6gt-visit-month-comparison-batch30.csv');
 const lines=fs.readFileSync(p,'utf8').trim().split(/\r?\n/);
 assert.equal(lines.length,source.document_grid_comparison.common_odometer_grid.length+1);
 assert.equal(lines[0],'odometer_km,ckd_warranty_booklet_visit_month,m1dfl3_standalone_visit_month,month_difference,documents_match,approval_status');
 const [w,s]=source.official_documents;let mismatches=0;
 for(let i=1;i<lines.length;i++){
   const c=lines[i].split(',');
   assert.equal(c.length,6);
   const j=i-1;
   assert.equal(Number(c[0]),w.km_visit_grid[j]);
   assert.equal(Number(c[0]),s.km_visit_grid[j]);
   assert.equal(Number(c[1]),w.month_visit_grid[j]);
   assert.equal(Number(c[2]),s.month_visit_grid[j]);
   assert.equal(Number(c[3]),s.month_visit_grid[j]-w.month_visit_grid[j]);
   assert.equal(c[4],String(w.month_visit_grid[j]===s.month_visit_grid[j]));
   assert.equal(c[5],'BLOCKED_MY_AND_REVISION_FITMENT');
   if(c[4]==='false')mismatches++;
 }
 assert.equal(mismatches,9);
 assert.equal(source.approval.reminders_enabled,0);
});
