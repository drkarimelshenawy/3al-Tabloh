/* Policies over the existing trip and retained OBD owners. No sensor or ledger writes. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TablohTripIntelligence=api;})(globalThis,function(){
 'use strict';
 const fresh=(at,now,ttl)=>Number.isSafeInteger(at)&&at>=0&&at<=now&&now-at<=ttl;
 function canAutoFinish({trip,vehicleId,optIn,foreground,stationary,rpm,now=Date.now()}={}){
  return optIn===true&&foreground===true&&stationary===true&&trip?.phase==='running'&&!trip.error&&
   typeof trip.id==='string'&&!!trip.id&&trip.vehicleId===vehicleId&&
   rpm?.connected===true&&rpm.value===0&&rpm.vehicleId===vehicleId&&fresh(rpm.at,now,5000);
 }
 function csv(trip,now=Date.now()){
  if(trip?.phase!=='finished'||trip.error||trip.unavailable||!Number.isSafeInteger(trip.startedAt)||!Number.isSafeInteger(trip.endedAt)||trip.startedAt<=0||trip.endedAt<=trip.startedAt||trip.endedAt>now)throw Error('invalid-finished-trip');
  const cell=value=>'"'+String(value??'').replace(/^[\s\uFEFF]*[=+@-]/,"'$&").replaceAll('"','""')+'"';
  const metric=(x)=>typeof x==='number'&&Number.isFinite(x)&&x>=0?x:'';
  return '\uFEFF'+['start_utc,end_utc,distance_m,recorded_duration_ms,purpose,category,notes',
   [new Date(trip.startedAt).toISOString(),new Date(trip.endedAt).toISOString(),trip.statistics===false?'':metric(trip.distanceM),trip.statistics===false?'':metric(trip.durationMs),trip.purpose,trip.categoryLabel,trip.notes].map(cell).join(',')].join('\r\n')+'\r\n';
 }
 function fuel(trip,captures,estimator,{vehicleId,pricePerLitre=null}={}){
  if(trip?.phase!=='finished'||trip.error||trip.unavailable||trip.vehicleId!==vehicleId||!Number.isSafeInteger(trip.startedAt)||!Number.isSafeInteger(trip.endedAt)||trip.endedAt<=trip.startedAt||!Array.isArray(captures)||captures.length>20||typeof estimator!=='function')return null;
  const points=new Map();
  for(const capture of captures){
   if(capture?.vehicleId!==vehicleId||!Array.isArray(capture.rows))continue;
   for(const row of capture.rows){
    if(!['0D','5E'].includes(row?.pid)||!Number.isSafeInteger(row.at)||row.at<trip.startedAt||row.at>trip.endedAt)continue;
    const key=row.pid+':'+row.at,previous=points.get(key);
    if(previous&&(previous.value!==row.value||previous.unit!==row.unit))points.set(key,{pid:row.pid,at:row.at,value:null,unit:''});
    else if(!previous)points.set(key,row);
    if(points.size>1000)return null;
   }
  }
  const estimate=estimator([...points.values()]);if(!estimate||estimate.coveredMs<=0||estimate.coveredMs>trip.endedAt-trip.startedAt||!Number.isFinite(estimate.litres)||estimate.litres<0)return null;
  const price=typeof pricePerLitre==='number'&&Number.isFinite(pricePerLitre)&&pricePerLitre>0&&pricePerLitre<=10000?pricePerLitre:null;
  return Object.freeze({...estimate,coverage:estimate.coveredMs/(trip.endedAt-trip.startedAt),source:'retained-obd-interval-estimate',estimatedCost:price===null?null:estimate.litres*price,priceSource:price===null?null:'user-entered-estimate'});
 }
 return Object.freeze({canAutoFinish,csv,fuel});
});
