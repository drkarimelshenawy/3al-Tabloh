/** Conservative local-only comparison. Never grants authorization or writes records. */
const types=new Set(['vehicle','maintenance','expense','fuel','document','note','odometer','incident']);
const scopeId=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(v);
const valid=row=>row&&typeof row==='object'&&!Array.isArray(row)&&typeof row.id==='string'&&row.id.length>0&&row.id.length<=200&&!/[\u0000-\u001f]/.test(row.id)&&types.has(row.type)&&Number.isSafeInteger(row.version)&&row.version>0&&typeof row.digest==='string'&&/^[a-f0-9]{64}$/.test(row.digest)&&typeof row.deleted==='boolean'&&scopeId(row.accountId);
export function planMerge(local,remote,{accountId,appId}={}){
 if(!scopeId(accountId)||!['exmore','altabloh'].includes(appId))throw Error('Invalid scope');
 if(!Array.isArray(local)||!Array.isArray(remote)||local.length>10000||remote.length>10000)throw Error('Invalid batch');
 const index=rows=>{const map=new Map();for(const row of rows){if(!valid(row)||row.accountId!==accountId||row.appId!==appId||map.has(row.type+':'+row.id))throw Error('Invalid or duplicate scoped record');map.set(row.type+':'+row.id,row)}return map};
 const a=index(local),b=index(remote),apply=[],upload=[],conflicts=[],unchanged=[];
 for(const key of new Set([...a.keys(),...b.keys()])){
  const l=a.get(key),r=b.get(key);
  if(!l){if(r.deleted)conflicts.push({key,reason:'remote_tombstone_without_base'});else apply.push(r);continue}
  if(!r){if(l.deleted)conflicts.push({key,reason:'local_tombstone_without_base'});else upload.push(l);continue}
  if(l.digest===r.digest&&l.deleted===r.deleted){unchanged.push(key);continue}
  conflicts.push({key,reason:l.deleted||r.deleted?'delete_edit':'divergent',localVersion:l.version,remoteVersion:r.version});
 }
 return {apply,upload,conflicts,unchanged};
}
// Stable encoding for JSON-compatible records. Local backup snapshots lack authenticated
// account binding and revision history: use a per-comparison namespace, not a cloud identity.
function canonical(value,depth=0){
 if(depth>64)throw Error('Record nesting too deep');
 if(value===null||typeof value==='string'||typeof value==='boolean')return JSON.stringify(value);
 if(typeof value==='number'&&Number.isFinite(value))return JSON.stringify(value);
 if(Array.isArray(value))return '['+value.map(v=>canonical(v,depth+1)).join(',')+']';
 if(value&&typeof value==='object'&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null)){
  return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k],depth+1)).join(',')+'}';
 }
 throw Error('Non-JSON record');
}
const stores=Object.freeze({vehicles:'vehicle',maintenanceEntries:'maintenance',expenseEntries:'expense',fuelEntries:'fuel',documents:'document',odometerReadings:'odometer',incidents:'incident'});
export async function compareVehicleSnapshots(current,backup,{digest=globalThis.crypto?.subtle}={}){
 if(!digest?.digest)throw Error('SHA-256 unavailable');
 async function summarize(snapshot){
  const rows=[];let total=0;
  for(const [store,type] of Object.entries(stores)){
   if(!Array.isArray(snapshot?.[store]))throw Error('Invalid snapshot store');
   if((total+=snapshot[store].length)>10000)throw Error('Snapshot too large');
   for(const row of snapshot[store]){
    if(typeof row?.id!=='string'||!row.id.length)throw Error('Record ID required');
    const raw=new TextEncoder().encode(canonical(row));
    if(raw.length>16*1024*1024)throw Error('Record too large');
    const sha=Array.from(new Uint8Array(await digest.digest('SHA-256',raw)),b=>b.toString(16).padStart(2,'0')).join('');
    rows.push({id:row.id,type,version:1,digest:sha,deleted:false,accountId:'local-preview',appId:'altabloh'});
   }
  }
  return rows;
 }
 const [a,b]=await Promise.all([summarize(current),summarize(backup)]);
 const p=planMerge(a,b,{accountId:'local-preview',appId:'altabloh'});
 // No records, digests, or identifiers need to leave the device or enter telemetry.
 return {currentCount:a.length,backupCount:b.length,unchanged:p.unchanged.length,onlyCurrent:p.upload.length,onlyBackup:p.apply.length,conflicts:p.conflicts.map(({key,reason})=>({type:key.split(':')[0],id:key.slice(key.indexOf(':')+1),reason}))};
}
