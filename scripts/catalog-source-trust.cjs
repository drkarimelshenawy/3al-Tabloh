'use strict';
// Research-only evidence gate. Never approves vehicle fitment or schedules reminders.
function assessCatalogEvidence(record) {
 const reasons=[];
 if(!record||typeof record!=='object'||Array.isArray(record))return {status:'BLOCKED_BY_EVIDENCE',reasons:['invalid-record']};
 const text=(v)=>typeof v==='string'&&v.trim().length>0;
 for(const key of ['make','model','generation','engine','transmission','market','sourceTitle','sourceVersion','sourcePage','reviewer','licenseEvidence'])if(!text(record[key]))reasons.push('missing-'+key);
 if(!Number.isSafeInteger(record.modelYear)||record.modelYear<1900||record.modelYear>2100)reasons.push('invalid-model-year');
 if(!text(record.sourceUrl))reasons.push('missing-sourceUrl');
 else {
  try {
   const u=new URL(record.sourceUrl);
   if(u.protocol!=='https:'||u.username||u.password||u.hash||u.search||!u.hostname.includes('.'))reasons.push('unsafe-source-url');
  }catch{reasons.push('unsafe-source-url');}
 }
 if(!text(record.fitmentEvidenceUrl)||record.fitmentEvidenceUrl===record.sourceUrl)reasons.push('missing-independent-fitment-evidence');
 if(!text(record.rightsEvidenceUrl)||record.rightsEvidenceUrl===record.sourceUrl||record.rightsEvidenceUrl===record.fitmentEvidenceUrl)reasons.push('missing-independent-rights-evidence');
 if(record.manuallyReviewed!==true)reasons.push('not-manually-reviewed');
 // Structural completeness alone never proves the source is authentic or legally reusable.
 return {status:'BLOCKED_BY_EVIDENCE',reasons,requiresHumanVerification:true,reminderFitmentApproved:false};
}
module.exports={assessCatalogEvidence};
