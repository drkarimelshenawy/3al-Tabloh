'use strict';
// U05 research-only gate. Never calculates due dates or writes user records.
function validDay(s) {
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
 const t=Date.parse(s);return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s&&t<=Date.now();
}
function inspectSchedule(x) {
 const reasons=[];
 if(!x||typeof x!=='object'||Array.isArray(x))return {approved:false,reasons:['invalid-record']};
 for(const key of ['make','model','generation','engine','transmission','market','sourceUrl','sourceDocumentVersion','sourcePage','operation','serviceItem'])
  if(typeof x[key]!=='string'||!x[key].trim())reasons.push('missing-'+key);
 if(x.market!=='EG')reasons.push('market-not-eg');
 if(!Number.isInteger(x.modelYear)||x.modelYear<1950||x.modelYear>2100)reasons.push('invalid-model-year');
 if(!['inspect','replace'].includes(x.operation))reasons.push('invalid-operation');
 if(!['first','recurring'].includes(x.intervalKind))reasons.push('invalid-interval-kind');
 if(!Number.isSafeInteger(x.intervalKm)||x.intervalKm<=0)reasons.push('invalid-interval-km');
 if(!validDay(x.sourceCheckedOn))reasons.push('invalid-source-date');
 try {const u=new URL(x.sourceUrl);if(u.protocol!=='https:'||u.username||u.password||u.hash)reasons.push('unsafe-source-url');}
 catch {reasons.push('unsafe-source-url');}
 // A provenance gate alone cannot attest PDF contents, rights, or real vehicle fitment.
 if(x.fitmentReviewed!==true)reasons.push('fitment-not-reviewed');
 if(x.scheduleReviewed!==true)reasons.push('schedule-not-reviewed');
 if(x.rightsReviewed!==true)reasons.push('rights-not-reviewed');
 if(typeof x.reviewRecordId!=='string'||!x.reviewRecordId.trim())reasons.push('missing-review-record');
 return {approved:reasons.length===0,reasons};
}
function auditSchedules(rows) {
 if(!Array.isArray(rows))throw TypeError('Expected schedule records');
 const out={total:rows.length,approved:0,blocked:0,reasons:{}};
 for(const row of rows){const v=inspectSchedule(row);if(v.approved)out.approved++;else out.blocked++;
  for(const reason of v.reasons)out.reasons[reason]=(out.reasons[reason]||0)+1;}
 return out;
}
module.exports={inspectSchedule,auditSchedules,validDay};
