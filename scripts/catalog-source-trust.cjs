'use strict';
// Research-only evidence gate. Never approves vehicle fitment or schedules reminders.
function assessCatalogEvidence(record) {
 const reasons=[];
 if(!record||typeof record!=='object'||Array.isArray(record))return {status:'BLOCKED_BY_EVIDENCE',reasons:['invalid-record']};
 const text=(v)=>typeof v==='string'&&v.trim().length>0;
 for(const key of ['make','model','generation','engine','transmission','market','sourceTitle','sourceVersion','sourcePage','reviewer','licenseEvidence'])if(!text(record[key]))reasons.push('missing-'+key);
 if(!Number.isSafeInteger(record.modelYear)||record.modelYear<1900||record.modelYear>2100)reasons.push('invalid-model-year');
 const safeUrl=(value)=>{
  if(!text(value)||/[\u0000-\u0020\u007f\u202a-\u202e\u2066-\u2069]/.test(value)||value.includes('\\'))return false;
  try {
   const u=new URL(value);
   return u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&!u.search&&!u.port&&u.hostname.includes('.')&&!u.hostname.endsWith('.')&&!u.hostname.startsWith('.')&&!/^\d+\.\d+\.\d+\.\d+$/.test(u.hostname)&&!u.hostname.endsWith('.localhost')&&!u.hostname.endsWith('.local')&&!u.hostname.endsWith('.internal')&&!u.hostname.endsWith('.test')&&!u.hostname.endsWith('.invalid')&&!u.hostname.endsWith('.example')&&!/[^\S\r\n\u0000-\u001f\u007f\u00a0\u1680\u2000-\u200f\u2028\u2029\u202f\u205f\u3000\ufeff]/u.test(value);
  }catch{return false;}
 };
 const normalized=(value)=>{try{return new URL(value).href;}catch{return null;}};
 if(!text(record.sourceUrl))reasons.push('missing-sourceUrl');
 else if(!safeUrl(record.sourceUrl))reasons.push('unsafe-source-url');
 if(!safeUrl(record.fitmentEvidenceUrl)||normalized(record.fitmentEvidenceUrl)===normalized(record.sourceUrl))reasons.push('missing-independent-fitment-evidence');
 if(!safeUrl(record.rightsEvidenceUrl)||normalized(record.rightsEvidenceUrl)===normalized(record.sourceUrl)||normalized(record.rightsEvidenceUrl)===normalized(record.fitmentEvidenceUrl))reasons.push('missing-independent-rights-evidence');
 if(record.manuallyReviewed!==true)reasons.push('not-manually-reviewed');
 // Structural completeness alone never proves the source is authentic or legally reusable.
 return {status:'BLOCKED_BY_EVIDENCE',reasons,requiresHumanVerification:true,reminderFitmentApproved:false};
}
module.exports={assessCatalogEvidence};
