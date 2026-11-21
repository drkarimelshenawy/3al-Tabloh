/* U06: document-link candidates only. No downloads, writes, or automatic fitment. */
'use strict';
function secureHttps(url){try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&u.hostname.toLowerCase()==='www.chery-eg.com';}catch{return false}}
function inspect(entry){
 const reasons=[];
 if(!entry||typeof entry!=='object'||Array.isArray(entry))return {approved:false,linkSafe:false,reasons:['invalid-entry']};
 for(const field of ['make','model','market'])if(typeof entry[field]!=='string'||!entry[field].trim())reasons.push('missing-'+field);
 if(entry.market!=='EG')reasons.push('market-unverified');
 const linkSafe=secureHttps(entry.url);
 if(!linkSafe)reasons.push('unsafe-or-unverified-host');
 if(entry.modelYearProven!==true)reasons.push('model-year-unverified');
 if(entry.exactFitmentProven!==true)reasons.push('exact-fitment-unverified');
 if(entry.rightsVerified!==true)reasons.push('rights-unverified');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(entry.reviewedOn||'')||!Number.isFinite(Date.parse(entry.reviewedOn)))reasons.push('review-date-invalid');
 return {approved:reasons.length===0,linkSafe,reasons};
}
function audit(entries){
 if(!Array.isArray(entries))throw TypeError('Expected document entries');
 const result={total:entries.length,safeCandidateLinks:0,approved:0,blocked:0,reasons:{}};
 for(const entry of entries){const x=inspect(entry);if(x.linkSafe)result.safeCandidateLinks++;if(x.approved)result.approved++;else result.blocked++;for(const reason of x.reasons)result.reasons[reason]=(result.reasons[reason]||0)+1}
 return result;
}
module.exports={inspect,audit};
