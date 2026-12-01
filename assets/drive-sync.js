/* Immutable Drive sync journal: explicit three-way merge; never resolve by device clock. */
(function(root){
'use strict';
const ID=/^[A-Za-z0-9_-]{1,100}$/;
const portable=id=>typeof id==='string'&&(['fuelPrices','driverProfilesV1','reminderLeadDays'].includes(id)||id.startsWith('tripJournal:'));
function canonical(value){
 if(value===undefined)return 'undefined';
 if(value===null||typeof value!=='object')return JSON.stringify(value);
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
 return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';
}
function equivalent(name,a,b){
 if(name==='vehicles'&&a&&b){const {status:sa,...ra}=a,{status:sb,...rb}=b;return canonical(ra)===canonical(rb)}
 return canonical(a)===canonical(b);
}
function rows(snapshot,name){
 if(!Array.isArray(snapshot?.[name]))throw Error('sync-invalid-store');
 const map=new Map();
 for(const row of snapshot[name]){if(!row||typeof row.id!=='string'||!row.id||map.has(row.id))throw Error('sync-invalid-id');if(name!=='settings'||portable(row.id))map.set(row.id,row)}
 return map;
}
function plan(base,local,remote,stores){
 const merged={},conflicts=[],changes={added:0,updated:0,deleted:0};
 for(const name of stores){
  const l=rows(local,name),r=rows(remote,name),b=base?rows(base,name):null;
  const result=new Map();
  for(const id of new Set([...(b?.keys()||[]),...l.keys(),...r.keys()])){
   const lv=l.get(id),rv=r.get(id),bv=b?.get(id);let selected;
   if(equivalent(name,lv,rv))selected=lv;
   else if(b&&equivalent(name,lv,bv))selected=rv;
   else if(b&&equivalent(name,rv,bv))selected=lv;
   else if(!b&&(!lv||!rv))selected=lv||rv;
   else{conflicts.push({store:name,id,local:lv??null,remote:rv??null,base:bv??null});continue}
   if(selected)result.set(id,selected);
   if(!lv&&selected)changes.added++;
   else if(lv&&!selected)changes.deleted++;
   else if(lv&&selected&&!equivalent(name,lv,selected))changes.updated++;
  }
  merged[name]=result;
 }
 return {merged,conflicts,changes};
}
function resolve(p,choices,local,stores){
 if(!Array.isArray(choices)||choices.length!==p.conflicts.length||choices.some(c=>!['local','remote'].includes(c)))throw Error('sync-unresolved-conflict');
 const output={};
 for(const name of stores)output[name]=new Map(p.merged[name]);
 p.conflicts.forEach((c,i)=>{const row=c[choices[i]];if(row)output[c.store].set(c.id,row);else output[c.store].delete(c.id)});
 const localActive=local.settings.find(x=>x.id==='activeVehicleId')?.value;
 const active=output.vehicles.has(localActive)?localActive:output.vehicles.keys().next().value||null;
 output.vehicles=new Map([...output.vehicles].map(([id,v])=>[id,{...v,status:id===active?'active':'inactive'}]));
 const result=Object.fromEntries(stores.map(name=>[name,[...output[name].values()]]));
 if(active)result.settings.push({id:'activeVehicleId',value:active});
 return result;
}
function journal(files){
 const map=new Map(),parents=new Set();
 for(const file of files){
  const p=file.appProperties;
  if(p?.tablohSync!=='1')continue;
  const id=file.id,parent=p.tablohParent;
  if(!ID.test(id||'')||map.has(id)||!(parent==='root'||ID.test(parent||''))||id===parent)throw Error('sync-invalid-journal');
  map.set(id,{file,parent});
  if(parent!=='root')parents.add(parent);
 }
 if(map.size>2000)throw Error('sync-history-limit');
 for(const id of map.keys()){
  const seen=new Set();let n=id;
  while(n!=='root'){if(seen.has(n)||!map.has(n))throw Error('sync-incomplete-journal');seen.add(n);n=map.get(n).parent;}
 }
 const heads=[...map.keys()].filter(id=>!parents.has(id));
 if(heads.length>1)throw Error('sync-concurrent-heads');
 return {head:heads[0]||null,files:map};
}
function ancestor(j,ancestorId,headId=j.head){
 if(!ID.test(ancestorId||''))return false;
 let n=headId;while(n&&n!=='root'){if(n===ancestorId)return true;n=j.files.get(n)?.parent}return false;
}
function validateJournalBody(object,file){
 if(object?.syncMeta?.schemaVersion!==1||object.syncMeta.parent!==file.appProperties?.tablohParent)throw Error('sync-journal-metadata-mismatch');
 return object;
}
const api=Object.freeze({portable,canonical,equivalent,plan,resolve,journal,ancestor,validateJournalBody});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.TablohDriveSync=api;
})(globalThis);
