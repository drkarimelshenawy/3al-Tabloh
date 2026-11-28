'use strict';
// Explicit research-only operation; never modifies runtime data or claims Egypt stock.
const fs=require('node:fs'),path=require('node:path');
require('../assets/garaj/data.js');
const core=require('../assets/garaj-core.js'),raw=require('../assets/garaj/Catalog-Database/brands.json');
const merged=core.merge(globalThis.TablohGarajData,require('../assets/car-catalog.json'),require('../assets/motorcycle-catalog.js'),require('../assets/egypt-market-research-v1.json').models);
const candidates=merged.rows.filter(b=>b.kind==='car'&&!b.models.length).map(b=>{
 const matches=raw.filter(r=>r.kind==='car'&&Number.isSafeInteger(r.vpicId)&&r.vpicId>0&&[b.id,...b.aliases].some(a=>core.norm(a)===core.norm(r.id)));
 return {brandId:b.id,brand:b.english,makeIds:[...new Set(matches.map(r=>r.vpicId))]};
});
const out=path.resolve(process.argv[2]||'catalog-qa/vpic-candidates.json');
if(process.argv.includes('--plan')){console.log(JSON.stringify(candidates,null,2));process.exit(0)}
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function get(endpoint,id){
 const url='https://vpic.nhtsa.dot.gov/api/vehicles/'+endpoint+'/'+id+'?format=json';
 const response=await fetch(url,{signal:AbortSignal.timeout(30000),redirect:'error',headers:{'Accept':'application/json','User-Agent':'AlTabloh-Catalog-Research/1.0'}});
 if(!response.ok)throw Error('HTTP '+response.status);
 const data=await response.json();
 if(!Array.isArray(data.Results)||data.Results.length>10000)throw Error('invalid source response');
 return {url,rows:data.Results};
}
async function main(){
 const results=[];fs.mkdirSync(path.dirname(out),{recursive:true});
 for(const b of candidates){
  let entry={...b,status:'unresolved',marketVerified:false,maintenanceApproved:false,models:[]};
  try{
   if(b.makeIds.length!==1)throw Error('missing or ambiguous archive vPIC ID');
   const id=b.makeIds[0],types=await get('GetVehicleTypesForMakeId',id);await delay(1200);
   const names=[...new Set(types.rows.map(x=>String(x.VehicleTypeName||'').trim().toLowerCase()).filter(Boolean))];
   if(!names.length||names.some(x=>!['passenger car','multipurpose passenger vehicle (mpv)'].includes(x)))throw Error('commercial, mixed or unsupported vehicle types: '+names.join(', '));
   const models=await get('GetModelsForMakeId',id);await delay(1200);
   entry.source=models.url;entry.vehicleTypesSource=types.url;entry.vehicleTypes=names;
   entry.models=[...new Set(models.rows.filter(x=>Number(x.Make_ID)===id&&Number.isSafeInteger(Number(x.Model_ID))&&typeof x.Model_Name==='string'&&x.Model_Name.trim()&&x.Model_Name.length<=160).map(x=>x.Model_Name.trim()))].sort();
   entry.status=entry.models.length?'research-only-review-required':'no-models-returned';
  }catch(e){entry.reason=String(e.message||e);await delay(1200)}
  results.push(entry);console.log(b.brandId+': '+entry.status+' ('+entry.models.length+')');
  fs.writeFileSync(out+'.tmp',JSON.stringify({schema:1,source:'https://vpic.nhtsa.dot.gov/api/',notice:'US-oriented manufacturer records. Not Egyptian availability, exact fitment, model years, or OEM service approval. Manual review required.',results},null,2)+'\n');
  fs.renameSync(out+'.tmp',out);
 }
 console.log('Candidate report: '+out);
}
main().catch(e=>{console.error(e);process.exitCode=1});
