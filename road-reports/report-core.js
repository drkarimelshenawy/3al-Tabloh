/* Independent, manual-only reports inspired by the archived RoadReport/RoadHit concepts.
 * No hardware sensing, navigation, geolocation, public sharing or manufacturer claims. */
(function(root){
 'use strict';
 const MAX_REPORTS=500;
 const KINDS=Object.freeze(['pothole','speedBump','uneven','flooded','other']);
 const SEVERITIES=Object.freeze(['low','medium','high']);
 const text=(v,max)=>String(v??'').trim().slice(0,max);
 const dateValid=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
 function validate(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('invalid-report');
  const id=text(raw.id,96),vehicleId=text(raw.vehicleId,96),area=text(raw.area,120),note=text(raw.note,400);
  if(!id||!vehicleId||String(raw.id??'').length>96||String(raw.vehicleId??'').length>96)throw Error('invalid-id');
  if(!dateValid(raw.date))throw Error('invalid-date');
  if(!KINDS.includes(raw.kind)||!SEVERITIES.includes(raw.severity))throw Error('invalid-category');
  if(area.length<3||String(raw.area??'').length>120||String(raw.note??'').length>400)throw Error('invalid-area');
  return Object.freeze({id,vehicleId,date:raw.date,area,kind:raw.kind,severity:raw.severity,note,
   source:'manual',verified:false,createdAt:text(raw.createdAt,36),updatedAt:text(raw.updatedAt,36)});
 }
 function journal(value,vehicleId){
  if(value==null)return{revision:0,entries:[],invalidCount:0};
  if(!value||typeof value!=='object'||Array.isArray(value)||value.version!==1||!Array.isArray(value.entries)||!Number.isSafeInteger(value.revision)||value.revision<0)
   return{revision:0,entries:[],invalidCount:1};
  const ids=new Set(),entries=[];let invalidCount=Math.max(0,value.entries.length-MAX_REPORTS);
  for(const item of value.entries.slice(0,MAX_REPORTS))try{
   const row=validate(item);
   if(row.vehicleId!==vehicleId||ids.has(row.id)||item.source!=='manual'||item.verified!==false){invalidCount++;continue}
   ids.add(row.id);entries.push(row);
  }catch{invalidCount++}
  return{revision:value.revision,entries,invalidCount};
 }
 function change(old,action,vehicleId){
  const j=journal(old,vehicleId);if(j.invalidCount)throw Error('journal-corrupt');
  if(j.revision>=Number.MAX_SAFE_INTEGER)throw Error('journal-revision-exhausted');
  const entries=[...j.entries];
  if(action?.type==='delete'){
   const i=entries.findIndex(x=>x.id===action.id);if(i===-1)throw Error('report-missing');entries.splice(i,1);
  }else if(action?.type==='upsert'){
   const x=validate(action.row);if(x.vehicleId!==vehicleId)throw Error('vehicle-mismatch');
   const i=entries.findIndex(row=>row.id===x.id);
   if(i===-1){if(entries.length>=MAX_REPORTS)throw Error('report-limit');entries.push(x)}
   else entries[i]=Object.freeze({...x,createdAt:entries[i].createdAt||x.createdAt});
  }else throw Error('invalid-action');
  return{version:1,revision:j.revision+1,entries};
 }
 function summary(entries){return{count:entries.length,high:entries.filter(x=>x.severity==='high').length,
  potholes:entries.filter(x=>x.kind==='pothole').length};}
 const cell=value=>{let s=String(value??'');if(/^\s*[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
 function toCSV(entries){return [
  ['Date','Area (user entry)','Condition (subjective)','Severity (subjective)','User notes','Verified'].map(cell).join(','),
  ...entries.map(x=>[x.date,x.area,x.kind,x.severity,x.note,'No'].map(cell).join(','))
 ].join('\r\n')+'\r\n'}
 const api=Object.freeze({MAX_REPORTS,KINDS,SEVERITIES,validate,journal,change,summary,toCSV});
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.TablohRoadCore=api;
})(typeof globalThis!=='undefined'?globalThis:this);