/* Read-only, deterministic audit. Catalog metadata is not proof of manufacturer fitment. */
'use strict';
function auditCatalog(catalog) {
 if(!Array.isArray(catalog))throw Error('invalid-catalog');
 const ids=new Set(),issues=[],stats={brands:catalog.length,models:0,missingGeneration:0,missingEndYear:0,missingStartYear:0,invalidYearRange:0,missingFitmentEvidence:0,duplicateKeys:0,overlappingModelRanges:0,missingBrandLabel:0};
 const seen=new Set(),ranges=new Map();
 catalog.forEach((brand,bi)=>{
  if(!brand||typeof brand!=='object'||!Array.isArray(brand.models))throw Error('invalid-brand-'+bi);
  if(typeof brand.id!=='string'||!brand.id.trim()||ids.has(brand.id))throw Error('invalid-brand-id-'+bi);
  ids.add(brand.id);
  if(!brand.ar?.trim()||!brand.en?.trim())stats.missingBrandLabel++;
  brand.models.forEach((model,mi)=>{
   stats.models++;
   if(!model||typeof model.n!=='string'||!model.n.trim())throw Error('invalid-model-'+bi+'-'+mi);
   if(typeof model.g!=='string'||!model.g.trim())stats.missingGeneration++;
   if(!Number.isSafeInteger(model.f))stats.missingStartYear++;
   if(!Number.isSafeInteger(model.t))stats.missingEndYear++;
   if(Number.isSafeInteger(model.f)&&Number.isSafeInteger(model.t)&&model.f>model.t){stats.invalidYearRange++;issues.push({brand:brand.id,index:mi,reason:'inverted-years'});}
   // Source, market, engine and transmission must be explicit per model, not inferred from its name.
   if(!model.sourceUrl||!model.market||!model.engine||!model.transmission)stats.missingFitmentEvidence++;
   const key=JSON.stringify([brand.id,model.n.trim().toLowerCase(),String(model.g||'').trim().toLowerCase(),model.f??null,model.t??null]);
   if(seen.has(key)){stats.duplicateKeys++;issues.push({brand:brand.id,index:mi,reason:'duplicate-key'});}seen.add(key);
   // Same model/generation with overlapping years is a REVIEW flag, never an automatic merge.
   // Open-ended years are excluded because their overlap cannot be established.
   if(Number.isSafeInteger(model.f)&&Number.isSafeInteger(model.t)&&model.f<=model.t){
    const family=JSON.stringify([brand.id,model.n.trim().toLowerCase(),String(model.g||'').trim().toLowerCase()]);
    const previous=ranges.get(family)||[];
    if(previous.some(p=>model.f<=p.to&&p.from<=model.t)){
     stats.overlappingModelRanges++;issues.push({brand:brand.id,index:mi,reason:'overlapping-model-years'});
    }
    previous.push({from:model.f,to:model.t});ranges.set(family,previous);
   }
  });
 });
 return {stats,issues,reminderFitmentApproved:0,disclaimer:'Archive model labels are not verified manufacturer service fitment.'};
}
module.exports={auditCatalog};
