'use strict';
const fs=require('node:fs');
const path=require('node:path');
function auditCandidates(doc){
 if(!doc||doc.schema!=='maintenance-link-candidates/1'||!Array.isArray(doc.records))throw Error('Invalid candidate catalog');
 const reasons={};let approved=0;
 const seenModels=new Set(),seenUrls=new Set();
 const records=doc.records.map((r,i)=>{
  const blocked=[];
  if(!r||typeof r!=='object'||Array.isArray(r))throw Error('Invalid record '+i);
  if(typeof r.make!=='string'||!r.make.trim()||typeof r.model!=='string'||!r.model.trim()||r.market!=='EG')blocked.push('missing-vehicle-identity');
  const modelKey=[r.market,r.make,r.model].map(v=>typeof v==='string'?v.trim().toLocaleLowerCase('en'):String(v)).join('|');
  if(seenModels.has(modelKey))blocked.push('duplicate-vehicle-candidate');
  seenModels.add(modelKey);
  try{
   const u=new URL(r.sourceUrl);
   if(u.protocol!=='https:'||u.hostname!=='www.chery-eg.com'||u.username||u.password||u.hash||u.search||u.port||!u.pathname.startsWith('/media/maintenance_schedules/')||!u.pathname.toLowerCase().endsWith('.pdf'))blocked.push('unverified-source-domain');
   const urlKey=u.href;
   if(seenUrls.has(urlKey))blocked.push('duplicate-source-url');
   seenUrls.add(urlKey);
  }catch{blocked.push('invalid-url');}
  if(r.modelYear2025or2026Proven!==true)blocked.push('model-year-unproven');
  if(r.exactFitmentProven!==true)blocked.push('exact-fitment-unproven');
  blocked.push('source-pages-and-intervals-not-reviewed');
  blocked.push('rights-not-reviewed');
  if(r.approvedForReminders===true)throw Error('Unverified research record claims approval: '+i);
  blocked.forEach(k=>reasons[k]=(reasons[k]||0)+1);
  if(blocked.length===0)approved++;
  return {model:r.model,approved:false,reasons:blocked};
 });
 return {total:records.length,approved,blocked:records.length-approved,reasons,records};
}
if(require.main===module){
 const doc=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/maintenance-link-candidates.json'),'utf8'));
 process.stdout.write(JSON.stringify(auditCandidates(doc),null,2)+'\n');
}
module.exports={auditCandidates};
