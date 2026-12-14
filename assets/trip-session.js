/* Native trip session adapter shared by app, cockpit and journal. */
(function(root){'use strict';
 const NAV_BOOKMARK='3al-tabloh:trip-navigation:v1';
 let registered,current={},busy=false,navigation=null,liveRevision=null;
 function navigationBookmark(value,now=Date.now()){
  if(!Number.isSafeInteger(now)||!Number.isSafeInteger(value?.at)||value.at<=0||value.at>now||now-value.at>=300000||
     !Number.isFinite(value.destinationLat)||Math.abs(value.destinationLat)>90||
     !Number.isFinite(value.destinationLon)||Math.abs(value.destinationLon)>180)return null;
  return {destinationLat:value.destinationLat,destinationLon:value.destinationLon,at:value.at};
 }
 function writeNavigation(value){
  navigation=value;
  try{if(value)root.sessionStorage?.setItem(NAV_BOOKMARK,JSON.stringify(value));else root.sessionStorage?.removeItem(NAV_BOOKMARK)}catch{}
 }
 try{
  const saved=JSON.parse(root.sessionStorage?.getItem(NAV_BOOKMARK)||'null');
  navigation=navigationBookmark(saved);
  if(saved&&!navigation)writeNavigation(null);
 }catch{writeNavigation(null)}
 function plugin(){const cap=root.Capacitor;if(!cap?.isNativePlatform?.())return null;return cap.Plugins?.TablohTrip||(cap.isPluginAvailable?.('TablohTrip')?registered||(registered=cap.registerPlugin('TablohTrip')):null)}
 async function status(){const api=plugin();if(!api)return {};current=await api.status();return current}
 async function assertVehicle(id){const s=await status();if(s.error)throw Error(s.error);if(['running','paused'].includes(s.phase)&&s.vehicleId!==id)throw Error('active-trip-vehicle-locked')}
 async function assertIdle(){const s=await status();if(s.error)throw Error(s.error);if(['running','paused'].includes(s.phase))throw Error('active-trip-vehicle-locked')}
 async function control(command,extra={}){if(!plugin())throw Error('android-trip-unavailable');return plugin().control({...extra,command})}
 root.TablohTripSession=Object.freeze({plugin,status,control,assertVehicle,assertIdle});
 root.addEventListener?.('tabloh-navigation-route',event=>{
  const p=event.detail?.destination;if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)||Math.abs(p[0])>180||Math.abs(p[1])>90)return;
  liveRevision=Number.isSafeInteger(event.detail.routeRevision)?event.detail.routeRevision:null;
  const fresh=navigationBookmark({destinationLat:p[1],destinationLon:p[0],at:Date.now()});
  writeNavigation(fresh);
  if(fresh&&plugin()&&['running','paused'].includes(current.phase))void control('navigation',fresh).catch(()=>{});
 });
 root.addEventListener?.('tabloh-drive-navigation-summary',event=>{
  const data=event.detail;
  if(liveRevision!==null&&Number.isSafeInteger(data?.routeRevision)&&data.routeRevision<liveRevision)return;
  if(data?.phase==='idle'||data?.phase==='arrived'){liveRevision=null;writeNavigation(null);return}
  // A restored checkpoint is not live. Only the route just emitted in this page can refresh its age.
  if(navigation&&liveRevision!==null&&data?.routeRevision===liveRevision&&
     ['guidance','waiting'].includes(data.phase)&&Date.now()-navigation.at>=30000){
   writeNavigation(navigationBookmark({...navigation,at:Date.now()}));
  }
 });


 const TRIP_PURPOSES=Object.freeze(['','personal','work','commute','errand','maintenance','other','custom']);
 function normalizeTripMetadata(value){
  const purpose=value?.purpose,categoryLabel=value?.categoryLabel??'',notes=value?.notes??'';
  const validText=(v,n,multiline)=>typeof v==='string'&&v.length<=n&&!(multiline?/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/:/[\u0000-\u001f\u007f]/).test(v);
  if(!TRIP_PURPOSES.includes(purpose)||!validText(categoryLabel,60,false)||!validText(notes,400,true)||
     (purpose==='custom'?!categoryLabel.trim():!!categoryLabel.trim()))throw Error('invalid-trip-metadata');
  return Object.freeze({purpose,categoryLabel:categoryLabel.trim(),notes:notes.trim()});
 }
 function mirrorTripDecision(native,mirror){
  if(!native||typeof native.id!=='string'||!native.id||typeof native.vehicleId!=='string'||!native.vehicleId||native.phase!=='finished'||native.unavailable||native.error)return 'reject';
  if(!mirror)return 'copy';
  if(mirror.id!==native.id||mirror.vehicleId!==native.vehicleId)return 'conflict';
  if(Number.isSafeInteger(native.updatedAt)&&native.updatedAt>=0&&native.updatedAt===mirror.updatedAt){
   return ['purpose','categoryLabel','notes'].every(key=>(native[key]??'')===(mirror[key]??''))?'same':'conflict';
  }
  if(!Number.isSafeInteger(native.updatedAt)||!Number.isSafeInteger(mirror.updatedAt)||native.updatedAt<=mirror.updatedAt)return 'conflict';
  return 'copy';
 }
 // Native status returns an empty object when active.json does not exist.
 function autoTripIdle(value){return !!value&&typeof value==='object'&&!Array.isArray(value)&&!value.error&&(value.phase==='idle'||value.phase==='finished'||Object.keys(value).length===0)}
 // Foreground policy only: distinct, fresh samples from the existing source.
 function createAutoTripEvidence({stationaryMs=30000}={}){
 let run=null;
 const maxAge=source=>source==='obd'?5000:source==='gps'?10000:0;
 const empty=()=>({moving:false,stationary:false});
 function read(now,vehicleId){
  if(!run||run.vehicleId!==vehicleId||!Number.isFinite(now)||now<run.last||now-run.last>maxAge(run.source))return empty();
  const span=run.last-run.first;
  return {moving:run.kind==='moving'&&run.count>=3&&span>=8000,stationary:run.kind==='stationary'&&run.count>=3&&span>=stationaryMs};
 }
 function observe(sample,now,vehicleId){
  const age=maxAge(sample?.source),at=sample?.timestamp,v=sample?.kmh;
  if(typeof vehicleId!=='string'||!vehicleId||!age||!Number.isSafeInteger(at)||!Number.isFinite(now)||at>now||now-at>age||!Number.isFinite(v)||v<0||v>360){run=null;return empty()}
  const kind=v>=12?'moving':v<=2?'stationary':null;
  if(!kind){run=null;return empty()}
  if(run&&run.vehicleId===vehicleId&&run.source===sample.source){
   if(at<run.last){run=null;return empty()}
   if(at===run.last){if(kind!==run.kind){run=null;return empty()}return read(now,vehicleId)}
  }
  if(!run||run.vehicleId!==vehicleId||run.source!==sample.source||run.kind!==kind||at-run.last>5000)run={vehicleId,source:sample.source,kind,first:at,last:at,count:1};
  else{run.last=at;run.count++}
  return read(now,vehicleId);
 }
 return Object.freeze({observe,read,reset:()=>{run=null}});
}

 // One-trip consent; no persistent authorization or inference from traffic stops.
 function createArrivalFinishGate(){
  let scope=null,revision=null,arrivedAt=null,deadline=null;
  const evidence=createAutoTripEvidence({stationaryMs:300000});
  function cancel(){scope=revision=arrivedAt=deadline=null;evidence.reset()}
  function arm(owner,route,now){
   cancel();
   if(typeof owner!=='string'||!owner||route?.phase!=='guidance'||!Number.isSafeInteger(route.revision)||!Number.isSafeInteger(now))return false;
   scope=owner;revision=route.revision;return true;
  }
  function route(value,now){
   if(!scope)return;
   if(value?.revision!==revision||!['guidance','waiting','arrived'].includes(value.phase)){cancel();return}
   if(value.phase==='arrived'&&arrivedAt===null){arrivedAt=now;evidence.reset()}
   if(arrivedAt!==null&&value.phase!=='arrived')cancel();
  }
  function read(owner,now){
   if(!scope||scope!==owner){cancel();return 'off'}
   if(arrivedAt===null)return 'armed';
   if(!evidence.read(now,scope).stationary){deadline=null;return 'waiting'}
   if(deadline===null)deadline=now+30000;
   return now>=deadline?'ready':'countdown';
  }
  function observe(sample,owner,now){
   if(scope&&owner===scope&&arrivedAt!==null){
    if(sample?.source!=='gps'||sample.timestamp<arrivedAt){evidence.reset();deadline=null}
    else evidence.observe(sample,now,scope);
   }
   return read(owner,now);
  }
  return Object.freeze({arm,route,read,observe,cancel});
 }
 const END_STOP_MINUTES=Object.freeze([2,3,5,10]);
 function normalizeEndStopMinutes(value){return END_STOP_MINUTES.includes(value)?value:2}
 function endSuggestionScope(state,allowed){
  return allowed&&state?.phase==='running'&&!state.error&&typeof state.id==='string'&&state.id&&typeof state.vehicleId==='string'&&state.vehicleId?JSON.stringify([state.id,state.vehicleId]):null;
 }
 // Read-only finished-trip summary; absent or invalid metrics stay unknown.
 function finishedTripSummary(row,now=Date.now()){
  if(!row||row.phase!=='finished'||row.unavailable||row.error||typeof row.vehicleId!=='string'||!row.vehicleId||
     !Number.isSafeInteger(row.startedAt)||row.startedAt<=0||!Number.isSafeInteger(row.endedAt)||row.endedAt<=row.startedAt||row.endedAt>now)return null;
  const elapsedMs=row.endedAt-row.startedAt;
  const measured=row.statistics!==false;
  const durationMs=measured&&Number.isSafeInteger(row.durationMs)&&row.durationMs>0&&row.durationMs<=elapsedMs+2000?row.durationMs:null;
  const distanceM=measured&&Number.isFinite(row.distanceM)&&row.distanceM>0&&Number.isSafeInteger(row.locationAt)&&row.locationAt>=row.startedAt&&row.locationAt<=row.endedAt?row.distanceM:null;
  const speed=distanceM!==null&&durationMs!==null?distanceM/durationMs*3600:null;
  return Object.freeze({startedAt:row.startedAt,endedAt:row.endedAt,elapsedMs,durationMs,distanceM:speed!==null&&speed>360?null:distanceM,recordedAverageKmh:speed!==null&&speed<=360?speed:null});
 }
 // Explicit summary export; no route coordinates, identifiers or unverified numbers.
 function recordedTripCsv(row,now=Date.now()){
  const summary=finishedTripSummary(row,now);
  if(!summary)throw Error('trip-export-unavailable');
  const metadata=normalizeTripMetadata({purpose:row.purpose??'',categoryLabel:row.categoryLabel,notes:row.notes});
  const field=value=>{
   let text=value==null?'':String(value);
   if(typeof value==='string'&&/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(text))text="'"+text;
   return '"'+text.replace(/"/g,'""')+'"';
  };
  const columns=['started_utc','ended_utc','elapsed_min','recorded_min','recorded_km','estimated_avg_kmh','purpose','custom_category','notes'];
  const values=[new Date(summary.startedAt).toISOString(),new Date(summary.endedAt).toISOString(),summary.elapsedMs/60000,summary.durationMs===null?null:summary.durationMs/60000,summary.distanceM===null?null:summary.distanceM/1000,summary.recordedAverageKmh,metadata.purpose,metadata.categoryLabel,metadata.notes];
  return '\uFEFF'+columns.join(',')+'\r\n'+values.map(field).join(',')+'\r\n';
 }
 function routeEvidence(record,now=Date.now()){
 const summary=finishedTripSummary(record,now);
 if(!summary||!Array.isArray(record.points)||record.points.length>20000||record.points.length<2)return null;
 const segments=[];let segment=[],last=null,valid=0,rejected=0,gaps=0,longestGapMs=0;
 for(const p of record.points){
  if(!Number.isFinite(p?.lat)||Math.abs(p.lat)>90||!Number.isFinite(p.lon)||Math.abs(p.lon)>180||!Number.isSafeInteger(p.at)||p.at<summary.startedAt||p.at>summary.endedAt||last!==null&&p.at<=last){
   rejected++;if(segment.length)segments.push(segment);segment=[];continue;
  }
  if(last!==null&&p.at-last>30000){gaps++;longestGapMs=Math.max(longestGapMs,p.at-last);if(segment.length)segments.push(segment);segment=[]}
  segment.push([p.lat,p.lon]);last=p.at;valid++;
 }
 if(segment.length)segments.push(segment);
 return {segments,valid,rejected,gaps,longestGapMs,truncated:record.routeTruncated===true};
}
 function interruptedTripState(row){
 if(row?.error)return 'unreadable';
 if(row?.phase==='paused'&&row.interrupted===true&&typeof row.id==='string'&&row.id&&typeof row.vehicleId==='string'&&row.vehicleId)return 'interrupted';
 return null;
}
 // Stats are read-only over the trip journal. Reset is a separate local cutoff.
 const statsKey='3al-tabloh:trip-stats-since:v1';
 function statistics(rows,period,now=Date.now(),since=0,options=null){
  const scoped=options?.vehicleId??null;
  let speedSamples=0,speedDistanceM=0,speedDurationMs=0;
  const start=new Date(now);start.setHours(0,0,0,0);
  if(period==='week')start.setDate(start.getDate()-6); // Seven local dates including today.
  if(period==='month')start.setDate(1);
  const days=new Map(),seen=new Set(),totals={count:0,distanceM:0,durationMs:0};
  const coverage=()=>({distanceSamples:0,durationSamples:0});
  if(options)Object.assign(totals,coverage());
  for(const row of rows){
   const at=row?.endedAt??row?.startedAt;
   if(!row?.id||row.unavailable||seen.has(row.id)||(scoped!==null&&row.vehicleId!==scoped)||(row.phase&&row.phase!=='finished')||
      !Number.isFinite(at)||at<start.getTime()||at>now||at<=since)continue;
   seen.add(row.id);
   const date=new Date(at);date.setHours(0,0,0,0);
   const dateKey=date.getTime(),day=days.get(dateKey)||{date:dateKey,count:0,distanceM:0,durationMs:0,...(options?coverage():{})};
   // Keep legacy unscoped consumers compatible; the production statistics dialog
   // uses the same evidence validation as individual saved trip summaries.
   const verified=options?finishedTripSummary(row,now):null;
   const distanceM=options?verified?.distanceM??null:Number.isFinite(row.distanceM)&&row.distanceM>0?row.distanceM:0;
   const durationMs=options?verified?.durationMs??null:Number.isFinite(row.durationMs)&&row.durationMs>0?row.durationMs:0;
   if(options&&verified?.recordedAverageKmh!=null){
    speedSamples++;speedDistanceM+=distanceM;speedDurationMs+=durationMs;
   }
   for(const metric of [day,totals]){
    metric.count++;
    if(distanceM!==null){metric.distanceM+=distanceM;if(options)metric.distanceSamples++}
    if(durationMs!==null){metric.durationMs+=durationMs;if(options)metric.durationSamples++}
   }
   days.set(dateKey,day);
  }
  const result={...totals,days:[...days.values()].sort((a,b)=>b.date-a.date)};
  return options?{...result,speedSamples,recordedAverageKmh:speedDurationMs?speedDistanceM/speedDurationMs*3600:null}:result;
 }

 // A time-window match is context, not proof an issue started during a journey.
 function tripInspectionWindow(trip,activeVehicleId){
  if(!trip||trip.unavailable||trip.phase!=='finished'||typeof activeVehicleId!=='string'||!activeVehicleId||trip.vehicleId!==activeVehicleId)return null;
  const {startedAt,endedAt}=trip;
  if(![startedAt,endedAt].every(at=>Number.isSafeInteger(at)&&at>0&&at<=8640000000000000)||endedAt<=startedAt)return null;
  return {startedAt,endedAt};
 }
 function tripInspectionSummaries(trip,activeVehicleId,reports){
  const window=tripInspectionWindow(trip,activeVehicleId);
  if(!window||!Array.isArray(reports))return null;
  const seen=new Set(),rows=[];
  for(const report of reports.slice(0,20)){
   if(typeof report?.id!=='string'||!report.id||seen.has(report.id)||!Number.isSafeInteger(report.at)||report.at<window.startedAt||report.at>window.endedAt)continue;
   if(Object.hasOwn(report,'vehicleId')&&report.vehicleId!==activeVehicleId)continue;
   seen.add(report.id);
   const partial=report.dtcEvidence?.storedDtc?.partial===true;
   const codes=report.storedDtc;
   const verified=Array.isArray(codes)&&codes.length<=256&&Array.from(codes).every(c=>typeof c==='string'&&/^[PCBU][0-3][0-9A-F]{3}$/.test(c));
   rows.push({at:report.at,status:partial?'partial':!verified?'unverified':codes.length?'codes':'none-reported',count:verified?new Set(codes).size:null});
  }
  return rows.sort((a,b)=>b.at-a.at);
 }
 async function readTripInspections(trip,profiles,canDisplay){
  if(!canDisplay()||typeof trip?.vehicleId!=='string')return null;
  const vehicle=await profiles.current();
  if(!canDisplay()||!tripInspectionWindow(trip,vehicle))return null;
  const reports=await profiles.listInspections(vehicle);
  if(!canDisplay()||await profiles.current()!==vehicle||!canDisplay())return null;
  return tripInspectionSummaries(trip,vehicle,reports);
 }
 // Match existing explicit OBD recordings by vehicle and time, never infer whole-trip coverage.
 function tripCaptureEvidence(trip,vehicle,captures,analytics,now=Date.now()){
  const window=tripInspectionWindow(trip,vehicle),summary=finishedTripSummary(trip,now);
  if(!window||!summary||!Array.isArray(captures)||captures.length>5||typeof analytics?.recordedFuelEstimate!=='function'||typeof analytics?.drivingPatternEvidence!=='function')return null;
  const candidates=[];let omitted=0;
  for(const capture of captures){
   if(!Array.isArray(capture?.rows)||!capture.rows.length||capture.rows.length>1000||!Number.isSafeInteger(capture.startedAt)||capture.startedAt<0){omitted++;continue}
   const rows=capture.rows.filter(r=>Number.isSafeInteger(r?.at)&&r.at>=window.startedAt&&r.at<=window.endedAt);
   if(!rows.length)continue;
   const first=Math.min(...rows.map(r=>r.at)),last=Math.max(...rows.map(r=>r.at));
   if(first>=last)continue;
   candidates.push({first,last,rows});
  }
  candidates.sort((a,b)=>a.first-b.first||a.last-b.last);
  // Omit all intersecting capture windows, even if some samples agree.
  // Never join samples across separate recordings.
  const safe=candidates.filter((a,i)=>!candidates.some((b,j)=>i!==j&&a.first<=b.last&&b.first<=a.last));
  omitted+=candidates.length-safe.length;
  let fuel=null,patterns=null,used=0;
  for(const {rows} of safe){
   const a=analytics.recordedFuelEstimate(rows),b=analytics.drivingPatternEvidence(rows);
   if(a||b)used++;
   if(a){
    fuel??={coveredMs:0,litres:0,distanceKm:0,intervals:0};
    for(const k of Object.keys(fuel))fuel[k]+=a[k];
   }
   if(b){
    patterns??={coveredMs:0,stationaryMs:0,movingMs:0,transitionMs:0,accelerationIntervals:0,decelerationIntervals:0};
    for(const k of Object.keys(patterns))patterns[k]+=b[k];
   }
  }
  if(fuel)fuel.litresPer100Km=fuel.distanceKm>0?fuel.litres*100/fuel.distanceKm:null;
  return {used,omitted,elapsedMs:summary.elapsedMs,fuel,patterns};
 }
 // A streaming accumulator uses only the existing OBD poll. No raw sample history.
 function createTripFuelCollector(){
  let previous=null;
  const reset=()=>{previous=null};
  function sample(rows,now,startedAt){
   const pick=(pid,unit,max)=>{
    const matches=Array.isArray(rows)?rows.filter(r=>r?.pid===pid):[];
    if(matches.length!==1)return null;
    const r=matches[0];
    return r.reading?.unit===unit&&Number.isFinite(r.reading.value)&&r.reading.value>=0&&r.reading.value<=max&&Number.isSafeInteger(r.timestamp)&&r.timestamp>=startedAt&&r.timestamp<=now&&now-r.timestamp<=5000?{at:r.timestamp,value:r.reading.value}:null;
   };
   const flow=pick('5E','L/h',3276.75),speed=pick('0D','km/h',255);
   if(!flow||!speed||Math.abs(flow.at-speed.at)>2000){reset();return null}
   const pair={flow,speed};
   if(!previous){previous=pair;return null}
   const a=previous;
   if(flow.at<a.flow.at||speed.at<a.speed.at||flow.at===a.flow.at&&flow.value!==a.flow.value||speed.at===a.speed.at&&speed.value!==a.speed.value){reset();return null}
   if(flow.at===a.flow.at||speed.at===a.speed.at)return null;
   previous=pair;
   const dt=flow.at-a.flow.at;
   if(dt>5000||speed.at-a.speed.at>5000)return null;
   const hours=dt/3600000;
   return {start:a.flow.at,end:flow.at,litres:(a.flow.value+flow.value)/2*hours,distanceKm:(a.speed.value+speed.value)/2*hours};
  }
  return Object.freeze({sample,reset});
 }
 const TRIP_FUEL_KEY='trackedTripFuel:';
 // Optional additive breakdown for new intervals; legacy aggregate coverage is unknown.
 function validStationaryBreakdown(value){
  const b=value.stationary;
  if(!Object.hasOwn(value,'stationary'))return true;
  return !!b&&typeof b==='object'&&!Array.isArray(b)&&
   Object.keys(b).sort().join('|')==='classifiedMs|litres|stationaryMs'&&
   Number.isSafeInteger(b.classifiedMs)&&b.classifiedMs>0&&b.classifiedMs<=value.coveredMs&&
   Number.isSafeInteger(b.stationaryMs)&&b.stationaryMs>=0&&b.stationaryMs<=b.classifiedMs&&
   Number.isFinite(b.litres)&&b.litres>=0&&b.litres<=value.litres&&
   b.litres<=3276.75*b.stationaryMs/3600000+1e-7&&
   (b.stationaryMs>0||b.litres===0);
 }
 function stationaryFuelEvidence(value,trip){
  if(!validFuelAggregate(value,trip)||!value.stationary)return null;
  const b=value.stationary;
  return Object.freeze({classifiedMs:b.classifiedMs,stationaryMs:b.stationaryMs,
   litres:b.litres,litresPerHour:b.stationaryMs>0?b.litres*3600000/b.stationaryMs:null,
   coveragePercent:b.classifiedMs/value.coveredMs*100});
 }
 function validFuelAggregate(value,trip){
  return value?.schema===1&&value.tripId===trip.id&&value.vehicleId===trip.vehicleId&&value.startedAt===trip.startedAt&&
   Number.isSafeInteger(value.firstAt)&&Number.isSafeInteger(value.lastAt)&&value.firstAt>=trip.startedAt&&value.lastAt>value.firstAt&&
   Number.isSafeInteger(value.coveredMs)&&value.coveredMs>0&&value.coveredMs<=value.lastAt-value.firstAt&&Number.isSafeInteger(value.intervals)&&value.intervals>0&&
   Number.isFinite(value.litres)&&value.litres>=0&&value.litres<=3276.75*value.coveredMs/3600000+1e-7&&
   Number.isFinite(value.distanceKm)&&value.distanceKm>=0&&value.distanceKm<=255*value.coveredMs/3600000+1e-7&&validStationaryBreakdown(value);
 }
 function mergeTripFuel(trip,old,intervals){
  if(!/^[a-f0-9-]{36}$/.test(trip?.id||'')||typeof trip.vehicleId!=='string'||!trip.vehicleId||!Number.isSafeInteger(trip.startedAt)||trip.startedAt<=0||!Array.isArray(intervals)||intervals.length>120)throw Error('trip-fuel-invalid');
  if(old&&!validFuelAggregate(old,trip))throw Error('trip-fuel-conflict');
  let next=old?{schema:1,tripId:old.tripId,vehicleId:old.vehicleId,startedAt:old.startedAt,firstAt:old.firstAt,lastAt:old.lastAt,coveredMs:old.coveredMs,litres:old.litres,distanceKm:old.distanceKm,intervals:old.intervals,...(old.stationary?{stationary:{...old.stationary}}:{})}:null;
  for(const row of intervals){
   const dt=row?.end-row?.start;
   if(!Number.isSafeInteger(row?.start)||!Number.isSafeInteger(row?.end)||row.start<trip.startedAt||dt<=0||dt>5000||
      !Number.isFinite(row.litres)||row.litres<0||row.litres>3276.75*dt/3600000+1e-9||
      !Number.isFinite(row.distanceKm)||row.distanceKm<0||row.distanceKm>255*dt/3600000+1e-9)throw Error('trip-fuel-invalid');
   if(next&&row.start<next.lastAt)continue; // Duplicate or overlapping writes never count twice.
   if(!next)next={schema:1,tripId:trip.id,vehicleId:trip.vehicleId,startedAt:trip.startedAt,firstAt:row.start,lastAt:row.start,coveredMs:0,litres:0,distanceKm:0,intervals:0};
   next.lastAt=row.end;next.coveredMs+=dt;next.litres+=row.litres;next.distanceKm+=row.distanceKm;next.intervals++;
   // Zero integrated distance means both sampled endpoint speeds were zero.
   // It does not establish continuous standstill or prove engine RPM.
   next.stationary??={classifiedMs:0,stationaryMs:0,litres:0};
   next.stationary.classifiedMs+=dt;
   if(row.distanceKm===0){next.stationary.stationaryMs+=dt;next.stationary.litres+=row.litres;}
  }
  return next;
 }
 async function tripFuelStorage(win,trip,intervals=null){
  const db=await win.TablohActiveVehicle.open();
  try{return await new Promise((resolve,reject)=>{
   const tx=db.transaction(['vehicles','settings'],intervals?'readwrite':'readonly'),settings=tx.objectStore('settings');
   const car=tx.objectStore('vehicles').get(trip.vehicleId),selected=settings.get('activeVehicleId'),record=settings.get(TRIP_FUEL_KEY+trip.id);
   let result=null,error=null;
   record.onsuccess=()=>{
    try{
     if(!car.result||selected.result?.value!==trip.vehicleId)throw Error('trip-fuel-scope');
     const old=record.result?.value??null;
     if(intervals){
      const next=mergeTripFuel(trip,old,intervals);
      if(next){settings.put({id:TRIP_FUEL_KEY+trip.id,value:next,updatedAt:new Date().toISOString()});result=next}
     }else if(validFuelAggregate(old,trip)&&old.lastAt<=trip.endedAt&&old.coveredMs<=trip.endedAt-trip.startedAt)result=old;
    }catch(e){error=e;tx.abort()}
   };
   tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(error||tx.error||Error('trip-fuel-storage'));
  })}finally{db.close()}
 }
 function sampledFuelCost(evidence,price){
  const litres=evidence?.fuel?.litres;
  return Number.isFinite(litres)&&litres>=0&&Number.isFinite(price)&&price>0&&price<=100000?litres*price:null;
 }
 async function readTripCaptureEvidence(trip,profiles,analytics,allowed,now=Date.now()){
  if(!allowed()||typeof profiles?.current!=='function'||typeof profiles.listLiveCaptures!=='function'||typeof profiles.loadLiveCapture!=='function'||!analytics)return null;
  const vehicle=await profiles.current();
  if(!allowed()||!tripInspectionWindow(trip,vehicle)||!finishedTripSummary(trip,now))return null;
  const index=await profiles.listLiveCaptures(vehicle,allowed);
  if(!Array.isArray(index)||index.length>5)throw Error('trip-capture-unavailable');
  const captures=[],seen=new Set();
  for(const item of index){
   if(!allowed()||await profiles.current()!==vehicle||!allowed())return null;
   if(!Number.isSafeInteger(item?.startedAt)||item.startedAt<0||seen.has(item.startedAt)||item.startedAt>trip.endedAt)continue;
   seen.add(item.startedAt);
   const record=await profiles.loadLiveCapture(vehicle,item.startedAt,allowed);
   if(!record||record.startedAt!==item.startedAt)throw Error('trip-capture-changed');
   captures.push(record);
  }
  if(!allowed()||await profiles.current()!==vehicle||!allowed())return null;
  return tripCaptureEvidence(trip,vehicle,captures,analytics,now);
 }
 if(typeof module==='object'&&module.exports)module.exports={navigationBookmark,createTripFuelCollector,mergeTripFuel,validFuelAggregate,stationaryFuelEvidence,createArrivalFinishGate,tripCaptureEvidence,sampledFuelCost,readTripCaptureEvidence,statistics,tripInspectionWindow,tripInspectionSummaries,readTripInspections,mountTripStatistics,createAutoTripEvidence,autoTripIdle,normalizeEndStopMinutes,endSuggestionScope,normalizeTripMetadata,mirrorTripDecision,finishedTripSummary,recordedTripCsv,routeEvidence,interruptedTripState};
 async function availableStatsRows(){
  const api=plugin(),rowMap=new Map();let nativeOk=false,mirrorOk=false,partial=false,garage=null;
  if(api)try{
   const result=await api.history();
   if(!Array.isArray(result?.trips))throw Error('invalid-trip-history');
   for(const row of result.trips){if(row?.unavailable)partial=true;else if(row?.id)rowMap.set(row.id,row)}
   nativeOk=true;
  }catch{partial=true}
  let db;
  try{
   db=await root.TablohActiveVehicle.open();
   const rows=await new Promise((resolve,reject)=>{
    const tx=db.transaction('settings','readonly'),list=[];
    const req=tx.objectStore('settings').openCursor(IDBKeyRange.bound('trackedTrip:','trackedTrip:\uffff'));
    req.onsuccess=()=>{
     const cursor=req.result;if(!cursor)return;
     const row=cursor.value?.value;
     if(row?.id){const {points,...summary}=row;list.push(summary)}
     cursor.continue();
    };
    tx.oncomplete=()=>resolve(list);tx.onabort=()=>reject(tx.error);
   });
   for(const row of rows)if(!rowMap.has(row.id))rowMap.set(row.id,row);
   mirrorOk=true;
   try{garage=await root.TablohActiveVehicle.list(db)}catch{partial=true}
  }catch{partial=true}finally{db?.close()}
  if(!nativeOk&&!mirrorOk)throw Error('trip-history-unreadable');
  return {rows:[...rowMap.values()],partial,garage};
 }
 function mountTripStatistics(doc,container,en,loadStats=availableStatsRows,clock=Date.now){
  const say=(ar,eng)=>en?eng:ar,lang=en?'en-GB':'ar-EG';
  const element=(tag,label)=>{const el=doc.createElement(tag);if(label)el.textContent=label;return el};
  const button=(label)=>{const el=element('button',label);el.type='button';return el};
  const heading=say('إحصائيات مشاويري','My trip statistics');
  const launch=button(heading);launch.dataset.tripStatistics='true';launch.setAttribute('aria-haspopup','dialog');
  container.append(launch);
  const dialog=element('dialog');dialog.className='trip-stats-dialog';dialog.id='tripStatistics';
  const header=element('header'),title=element('h2',heading),close=button(say('إغلاق','Close'));
  title.id='tripStatisticsTitle';dialog.setAttribute('aria-labelledby',title.id);
  close.onclick=()=>dialog.close();header.append(title,close);
  const periods=element('div');periods.className='trip-stats-periods';
  periods.setAttribute('role','group');periods.setAttribute('aria-label',say('الفترة','Time period'));
  const vehicleLabel=element('label',say('المركبة','Vehicle')),vehicleSelect=element('select');vehicleLabel.append(vehicleSelect);
  const note=element('p');note.className='trip-stats-note';note.setAttribute('role','status');
  const evidence=element('p');evidence.className='trip-stats-note';
  const summary=element('div');summary.className='trip-stats-totals';
  const breakdown=element('div');breakdown.className='trip-stats-days';
  const footer=element('footer'),reset=button(say('تصفير إحصائيات كل المركبات','Reset statistics for all vehicles'));footer.append(reset);
  dialog.append(header,periods,vehicleLabel,note,summary,evidence,breakdown,footer);doc.body.append(dialog);
  let period='day',rows=[],revision=0,error=false,partial=false,loading=false,notice='',vehicles=[];
  const canView=()=>!doc.hidden&&doc.body.dataset.drivingSafety!=='active';
  function chooseVehicles(garage){
   const known=new Set();
   vehicles=(Array.isArray(garage?.vehicles)?garage.vehicles:[]).filter(row=>{
    if(typeof row?.id!=='string'||!row.id||known.has(row.id))return false;
    known.add(row.id);return true;
   });
   const all=element('option',say('كل المركبات','All vehicles'));all.value='all';
   vehicleSelect.replaceChildren(all,...vehicles.map((vehicle,index)=>{
    const label=[vehicle.make,vehicle.model].filter(value=>typeof value==='string'&&value.trim()).join(' ')||
      (typeof vehicle.name==='string'&&vehicle.name.trim())||say('مركبة','Vehicle');
    const option=element('option',label);option.value=String(index);return option;
   }));
   const activeIndex=vehicles.findIndex(vehicle=>vehicle.id===garage?.active?.id);
   vehicleSelect.value=activeIndex<0?'all':String(activeIndex);
  }
  vehicleSelect.onchange=()=>draw();
  chooseVehicles(null);
  let cutoff=0;try{cutoff=Math.max(0,Number(root.localStorage.getItem(statsKey))||0);if(!Number.isFinite(cutoff))cutoff=0}catch{}
  const format=new Intl.NumberFormat(lang,{maximumFractionDigits:1});
  const dateLabel=new Intl.DateTimeFormat(lang,{weekday:'short',day:'numeric',month:'short'});
  const periodButtons=new Map();
  for(const [id,label] of [['day',say('اليوم','Today')],['week',say('آخر ٧ أيام','Last 7 days')],['month',say('الشهر','This month')]]){
   const b=button(label);b.onclick=()=>{period=id;draw()};periodButtons.set(id,b);periods.append(b);
  }
  function display(s){
   const minutes=Math.floor(s.durationMs/60000),hours=Math.floor(minutes/60);
   const time=(hours?format.format(hours)+' '+say('ساعة','h')+' ':'')+format.format(minutes%60)+' '+say('دقيقة','min');
   return [format.format(s.count)+' '+say('مشوار','trips'),s.distanceSamples===0?say('المسافة غير متاحة','Distance unavailable'):format.format(s.distanceM/1000)+' '+say('كم','km'),s.durationSamples===0?say('المدة غير متاحة','Duration unavailable'):time];
  }
  function draw(){
   for(const [id,b] of periodButtons)b.setAttribute('aria-pressed',String(id===period));
   reset.disabled=loading||error;
   vehicleSelect.disabled=loading||error||!vehicles.length;
   note.textContent=notice||(loading?say('جاري قراءة المشاوير…','Reading trips…'):error?say('مش قادرين نقرأ السجل دلوقتي. جرّب تفتح الإحصائيات تاني.','Could not read the journal. Reopen statistics to retry.'):partial?say('بعض المشاوير مش متاحة للقراءة.','Some trips could not be read.'):'');
   summary.replaceChildren();evidence.textContent='';breakdown.replaceChildren();
   if(loading||error)return;
   const car=vehicleSelect.value==='all'?null:vehicles[Number(vehicleSelect.value)]?.id;
   if(car===undefined)return;
   const s=statistics(rows,period,clock(),cutoff,{vehicleId:car});
   for(const v of display(s)){const cell=element('bdi',v);summary.append(cell)}
   if(s.recordedAverageKmh!==null)evidence.textContent=say('سرعة تقديرية من المسافة ووقت التسجيل: ','Estimated speed from distance and recording time: ')+format.format(s.recordedAverageKmh)+say(' كم/س',' km/h')+say(' · بيانات صالحة في ',' · usable data in ')+format.format(s.speedSamples)+' / '+format.format(s.count);
   else if(s.count)evidence.textContent=say('مفيش بيانات كافية لحساب متوسط السرعة.','Not enough data for an average speed.');
   if(s.count)evidence.textContent+=(evidence.textContent?' · ':'')+say('تغطية المسافة: ','Distance coverage: ')+format.format(s.distanceSamples)+' / '+format.format(s.count)+say(' · تغطية المدة: ',' · Duration coverage: ')+format.format(s.durationSamples)+' / '+format.format(s.count);
   if(!s.days.length){breakdown.append(element('p',say('مفيش مشاوير مكتملة في الفترة دي.','No completed trips in this period.')));return}
   for(const day of s.days){
    const row=element('div');row.className='trip-stats-day';
    row.append(element('strong',dateLabel.format(day.date)),element('bdi',display(day).join(' · ')));breakdown.append(row);
   }
  }
  launch.onclick=async()=>{
   if(dialog.open||!canView())return;
   const request=++revision;loading=true;notice='';error=false;draw();dialog.showModal();
   try{const result=await loadStats();if(request===revision&&canView()){rows=result.rows;partial=result.partial;chooseVehicles(result.garage)}}
   catch{if(request===revision)error=true}
   finally{if(request===revision){loading=false;draw()}}
  };
  dialog.addEventListener('close',()=>{revision++;rows=[];chooseVehicles(null);if(canView())launch.focus({preventScroll:true})});
  reset.onclick=()=>{
   if(!canView())return;
   if(!root.confirm(say('تبدأ حساب إحصائيات كل المركبات من دلوقتي؟ سجل الرحلات نفسه مش هيتحذف.','Start counting statistics for all vehicles from now? Your trip journal will not be deleted.')))return;
   const next=Date.now();
   try{root.localStorage.setItem(statsKey,String(next));cutoff=next;notice=say('تم تصفير الإحصائيات. سجل الرحلات زي ما هو.','Statistics reset. Your trip journal is unchanged.')}
   catch{notice=say('تعذّر حفظ التصفير. الإحصائيات زي ما هي.','Could not save the reset. Statistics are unchanged.')}
   draw();
  };
  return ()=>{if(dialog.open)dialog.close()};
 }
 if(!root.document)return;
 root.document.addEventListener('DOMContentLoaded',()=>{
  const doc=root.document;
  const en=doc.documentElement.lang==='en',say=(a,b)=>en?b:a;
  let mount=doc.getElementById('content');
  const cockpit=doc.getElementById('cockpit');
  if(cockpit){
   mount=doc.getElementById('tripTrackingPanel');
   if(!mount){mount=doc.createElement('details');mount.id='tripTrackingPanel';mount.className='config';const title=doc.createElement('summary');title.textContent=say('إدارة الرحلة','Trip manager');mount.append(title);cockpit.append(mount)}
   if(!mount.classList.contains('runtime-menu')){
    const close=doc.createElement('button');close.type='button';close.className='runtime-close';close.textContent=say('إغلاق','Close');close.onclick=()=>{mount.open=false};mount.append(close);
   }
   mount.addEventListener('toggle',()=>{if(mount.open)cockpit.querySelectorAll(':scope > details[open]').forEach(p=>{if(p!==mount)p.open=false})});
  }
  if(!mount)return;
  const section=doc.createElement('section');section.className=cockpit?'trip-compact':'section';
  const title=doc.createElement(cockpit?'h3':'h2');title.textContent=say('حالة الرحلة','Trip status');
  if(!cockpit)title.textContent=say('تتبع الرحلة','Trip tracking');
  const state=cockpit?doc.createElement('div'):section;if(cockpit){state.className='trip-card';section.append(state)}
  const text=doc.createElement('p'),errorBox=doc.createElement('p');text.setAttribute('role','status');errorBox.setAttribute('role','alert');state.append(title,text,errorBox);
  const actions=cockpit?doc.createElement('div'):section;if(cockpit){actions.className='trip-actions';state.append(actions)}
  const options=cockpit?doc.createElement('details'):section;
  if(cockpit){const title=doc.createElement('summary');title.textContent=say('خيارات تسجيل الرحلة','Trip recording options');options.className='trip-card trip-options';options.append(title);section.append(options)}
  const autoStopKey='3al-tabloh:trip-auto-stop:v1';let autoArmed=true,observedFinish=null;const autoEvidence=createAutoTripEvidence();try{autoArmed=!root.localStorage.getItem(autoStopKey)}catch{}
  const key='3al-tabloh:trip-preferences:v1';let prefs={statistics:true,route:false,background:false,extraNotifications:false,autoStart:false,recordFuel:false,endSuggestion:false,endStopMinutes:2};
  try{const saved=JSON.parse(root.localStorage.getItem(key)||'{}');for(const name of Object.keys(prefs))if(typeof prefs[name]==='boolean'&&typeof saved[name]==='boolean')prefs[name]=saved[name];prefs.endStopMinutes=normalizeEndStopMinutes(saved.endStopMinutes)}catch{}
  let endEvidence=createAutoTripEvidence({stationaryMs:prefs.endStopMinutes*60000});
  let lastSummarySpeed=null,parkingFinishIntent=null,parkingIntentEpoch=0;
  const clearParkingIntent=()=>{parkingFinishIntent=null;parkingIntentEpoch++};
  const summarySafe=()=>!doc.hidden&&doc.body?.dataset.drivingSafety!=='active'&&(!cockpit||!!lastSummarySpeed&&Date.now()>=lastSummarySpeed.timestamp&&Date.now()-lastSummarySpeed.timestamp<=5000&&lastSummarySpeed.kmh<=2&&!['running','paused'].includes(current.phase));
  const endHint=doc.createElement('p');endHint.hidden=true;state.append(endHint);
  const clearEndHint=()=>{endEvidence.reset();endHint.hidden=true;endHint.textContent=''};
  const endScope=()=>endSuggestionScope(current,!!cockpit&&doc.body.dataset.runtime==='drive'&&prefs.endSuggestion&&!doc.hidden&&eligible&&doc.body.dataset.drivingSafety!=='active');
  const updateEndHint=(scope,now=Date.now())=>{
   if(!scope){clearEndHint();return}
   const show=endEvidence.read(now,scope).stationary;
   if(show!==!endHint.hidden){endHint.hidden=!show;endHint.textContent=show?say('توقف مستمر؛ لو المشوار انتهى، استخدم زر إنهاء بعد الركن. ممكن يكون توقف مؤقت.','Sustained stop; if the trip is over, use Finish once parked. This may be a temporary stop.'):''}
  };
  const stopDuration=doc.createElement('select');
  for(const [name,label] of [['statistics',say('عرض إحصائيات الرحلة','Display trip statistics')],['route',say('تسجيل المسار','Record route')],['background',say('استمرار الرحلة عند قفل الشاشة أو ترك التطبيق','Continue when screen locks or app is left')],['extraNotifications',say('إشعارات إضافية (إشعار الخدمة إلزامي)','Extra notifications (service notification is required)')],['recordFuel',say('حفظ تقدير الوقود تلقائيًا أثناء تسجيل الرحلة ووجود قراءات OBD حية في Drive Mode (الفترات المغطاة فقط)','Automatically save fuel estimates while recording a trip with live OBD in Drive Mode (covered intervals only)')],['autoStart',say('بدء تلقائي بعد استمرار حركة موثوقة للمركبة المختارة أثناء فتح وضع القيادة','Auto start after sustained reliable motion for the selected vehicle while Drive is open')],['endSuggestion',say('اقتراح إنهاء الرحلة بعد توقف طويل (دون إنهاء تلقائي)','Suggest finishing after a long stop (never auto-finish)')]]){
   const labelEl=doc.createElement('label'),input=doc.createElement('input');input.type='checkbox';input.checked=prefs[name];if(cockpit){labelEl.className='trip-option-row';const words=doc.createElement('span');words.className='trip-option-text';words.textContent=label;labelEl.append(words,input)}else labelEl.append(input,doc.createTextNode(label));options.append(labelEl);input.onchange=()=>{if(name==='recordFuel'&&(doc.hidden||doc.body.dataset.drivingSafety==='active')){input.checked=prefs[name];return}prefs[name]=input.checked;if(name==='recordFuel'&&!prefs.recordFuel)stopFuelCapture();if(name==='endSuggestion'){clearEndHint();stopDuration.disabled=!prefs.endSuggestion}if(name==='autoStart')autoEvidence.reset();if(name==='autoStart'&&input.checked){autoArmed=true;try{root.localStorage.removeItem(autoStopKey)}catch{}}try{root.localStorage.setItem(key,JSON.stringify(prefs))}catch{text.textContent=say('تعذر حفظ الخيارات','Could not save preferences')}if(name!=='endSuggestion'&&name!=='recordFuel'&&['running','paused'].includes(current.phase)&&plugin())void control('options',{recordRoute:prefs.route,background:prefs.background,extraNotifications:prefs.extraNotifications}).catch(()=>{text.textContent=say('تعذر تطبيق الخيارات على الرحلة النشطة؛ حاول مجددًا.','Could not apply preferences to the active trip; retry.')})};
  }
  const durationLabel=doc.createElement('label');if(cockpit)durationLabel.className='trip-option-row';
  durationLabel.append(doc.createTextNode(say('مدة التوقف قبل اقتراح الإنهاء','Stop duration before finish suggestion')));
  for(const minutes of END_STOP_MINUTES){const option=doc.createElement('option');option.value=String(minutes);option.textContent=minutes+' '+say('دقيقة','min');stopDuration.append(option)}
  stopDuration.value=String(prefs.endStopMinutes);stopDuration.disabled=!prefs.endSuggestion;durationLabel.append(stopDuration);options.append(durationLabel);
  stopDuration.onchange=()=>{prefs.endStopMinutes=normalizeEndStopMinutes(Number(stopDuration.value));stopDuration.value=String(prefs.endStopMinutes);clearEndHint();endEvidence=createAutoTripEvidence({stationaryMs:prefs.endStopMinutes*60000});try{root.localStorage.setItem(key,JSON.stringify(prefs))}catch{text.textContent=say('تعذر حفظ الخيارات','Could not save preferences')}};
  const portrait=()=>cockpit&&doc.body.dataset.runtime==='drive'&&root.matchMedia('(orientation: portrait)').matches;
  let tripVehicleId='',garage={vehicles:[],active:null},eligible=false;
  const labelFor=row=>[row?.make,row?.model].filter(Boolean).join(' ')||row?.name||say('مركبة','Vehicle');
  const target=()=>garage.vehicles.find(row=>row.id===tripVehicleId)||garage.active;
  const autoVehicle=()=>portrait()?target()?.id:garage.active?.id;
  const autoContext=()=>!!cockpit&&doc.body.dataset.runtime==='drive'&&prefs.autoStart&&!doc.hidden&&eligible&&autoTripIdle(current)&&!!autoVehicle();
  const fuelCollector=createTripFuelCollector();let fuelOwner=null,fuelPending=[],fuelWriting=false,fuelLastFlush=0,fuelDrain=false;
  const fuelStatus=doc.createElement('p');fuelStatus.setAttribute('role','status');if(cockpit&&doc.body.dataset.runtime==='drive')options.append(fuelStatus);
  function flushFuel(){
   if(fuelWriting||!fuelOwner||!fuelPending.length)return;
   fuelDrain=false;
   const owner=fuelOwner,items=fuelPending.splice(0);fuelWriting=true;fuelLastFlush=Date.now();
   void tripFuelStorage(root,owner,items).then(result=>{
    if(result&&fuelOwner?.id===owner.id&&!doc.hidden)fuelStatus.textContent=say('تم حفظ تقدير العينات المغطاة فقط.','Covered-sample estimate saved.');
   }).catch(()=>{if(!doc.hidden)fuelStatus.textContent=say('تعذر تأكيد حفظ بعض عينات الوقود؛ التغطية جزئية.','Some fuel samples could not be saved; coverage is partial.')}).finally(()=>{fuelWriting=false;if(fuelPending.length&&(fuelDrain||fuelPending.length>=10))flushFuel()});
  }
  function stopFuelCapture(){fuelCollector.reset();fuelDrain=true;flushFuel()}
  root.addEventListener('tabloh-obd-readings',event=>{
   const now=Date.now(),s=current,d=event.detail;
   if(!prefs.recordFuel||!cockpit||doc.body.dataset.runtime!=='drive'||doc.hidden||doc.documentElement.dataset.managedCockpitBlocked||
      s.phase!=='running'||s.error||!Number.isSafeInteger(s.updatedAt)||s.updatedAt>now||now-s.updatedAt>10000||
      !Number.isSafeInteger(s.startedAt)||s.startedAt>now||garage.active?.id!==s.vehicleId||d?.vehicleId!==s.vehicleId||d.connected!==true||d.live!==true){stopFuelCapture();return}
   if(fuelOwner?.id!==s.id||fuelOwner?.vehicleId!==s.vehicleId){
    stopFuelCapture();if(fuelWriting||fuelPending.length)return;
    fuelOwner={id:s.id,vehicleId:s.vehicleId,startedAt:s.startedAt};fuelLastFlush=now;
   }
   const row=fuelCollector.sample(d.rows,now,s.startedAt);
   if(!row)return;
   if(fuelPending.length>=120){fuelCollector.reset();fuelStatus.textContent=say('تغطية الوقود جزئية؛ التخزين مشغول.','Fuel coverage partial; storage busy.');return}
   fuelPending.push(row);if(fuelPending.length>=10||now-fuelLastFlush>=30000)flushFuel();
  });
  const arrivalFinish=createArrivalFinishGate();let navForFinish=null,finishAttempt=false;
  const arrivalArm=doc.createElement('button'),arrivalCancel=doc.createElement('button'),arrivalNotice=doc.createElement('p');
  arrivalArm.type=arrivalCancel.type='button';arrivalArm.textContent=say('فعّل إنهاء الرحلة الحالية بعد الوصول','Arm finish after arrival for this trip');arrivalCancel.textContent=say('إلغاء الإنهاء التلقائي','Cancel automatic finish');arrivalCancel.hidden=true;arrivalNotice.setAttribute('role','status');
  if(cockpit&&doc.body.dataset.runtime==='drive'){options.append(arrivalArm);state.append(arrivalNotice,arrivalCancel)}
  const arrivalScope=()=>endSuggestionScope(current,!!cockpit&&doc.body.dataset.runtime==='drive'&&!doc.hidden&&eligible&&garage.active?.id===current.vehicleId&&!doc.documentElement.dataset.managedCockpitBlocked);
  const cancelArrival=()=>{arrivalFinish.cancel();arrivalCancel.hidden=true;arrivalNotice.textContent=''};
  const canArmArrival=()=>!!arrivalScope()&&doc.body.dataset.drivingSafety!=='active'&&lastSummarySpeed&&Date.now()>=lastSummarySpeed.timestamp&&Date.now()-lastSummarySpeed.timestamp<=5000&&lastSummarySpeed.kmh<=2&&navForFinish?.phase==='guidance';
  arrivalArm.onclick=()=>{
   if(!canArmArrival()||!root.confirm(say('للرحلة الحالية فقط: بعد وصول الملاحة وتوقف GPS المستمر 5 دقائق، يتم الإنهاء بعد مهلة 30 ثانية. ألغِه لو التوقف مؤقت. تفعيل؟','For this trip only: after navigation arrival and five minutes of continuous GPS stationary evidence, finish after a 30-second cancellation period. Cancel if this is a temporary stop. Enable?')))return;
   if(arrivalFinish.arm(arrivalScope(),navForFinish,Date.now())){arrivalCancel.hidden=false;arrivalNotice.textContent=say('مفعّل لهذه الرحلة فقط.','Armed for this trip only.')}
  };
  arrivalCancel.onclick=cancelArrival;
  root.addEventListener('tabloh-drive-navigation-summary',e=>{
   navForFinish={phase:e.detail?.phase,revision:e.detail?.routeRevision};arrivalFinish.route(navForFinish,Date.now());void updateArrival();
  });
  async function updateArrival(sample){
   const scope=arrivalScope(),now=Date.now();
   arrivalArm.disabled=!canArmArrival();
   const result=sample?arrivalFinish.observe(sample,scope,now):arrivalFinish.read(scope,now);
   arrivalCancel.hidden=result==='off';
   arrivalNotice.textContent=result==='armed'?say('مفعّل لهذه الرحلة فقط، بانتظار الوصول.','Armed for this trip only; waiting for arrival.'):result==='waiting'?say('بانتظار خمس دقائق توقف متصل بعد الوصول.','Waiting for five continuous stationary minutes after arrival.'):result==='countdown'||result==='ready'?say('الإنهاء التلقائي خلال 30 ثانية؛ اضغط إلغاء لو التوقف مؤقت.','Automatic finish within 30 seconds; cancel if this is a temporary stop.'):'';
   if(result!=='ready'||busy||finishAttempt||doc.body.dataset.drivingSafety==='active')return;
   const id=current.id,vehicleId=current.vehicleId;finishAttempt=true;
   try{
    const native=await status();await refreshGarage();
    if(arrivalFinish.read(arrivalScope(),Date.now())!=='ready'||arrivalScope()!==scope||native.id!==id||native.vehicleId!==vehicleId||doc.body.dataset.drivingSafety==='active')return;
    cancelArrival();await control('finishAutomatic',{expectedTripId:id,vehicleId,requestedAt:Date.now()});
    arrivalNotice.textContent=say('طُلب الإنهاء التلقائي؛ تحقق من حالة الرحلة.','Automatic finish requested; check trip status.');void render();void refreshHistory();
   }catch{cancelArrival();arrivalNotice.textContent=say('لم يتأكد الإنهاء؛ راجع الرحلة يدويًا.','Finish unconfirmed; review the trip manually.')}
   finally{finishAttempt=false}
  }
  let bar,pick,popup,quick,caption,quickStatus;
  function dismiss(restore=false){if(!popup||popup.hidden)return;popup.hidden=true;pick.setAttribute('aria-expanded','false');if(restore)pick.focus()}
  function drawBar(s){
   if(!bar)return;
   const active=['running','paused'].includes(s.phase), row=target(), available=eligible&&!s.error;
   caption.textContent=active?(s.vehicleLabel||labelFor(garage.vehicles.find(v=>v.id===s.vehicleId))):row?labelFor(row):say('اختر المركبة','Choose vehicle');
   pick.disabled=active||busy||!garage.vehicles.length||!available;
   if(pick.disabled)dismiss();
   quick.disabled=busy||!available||(!active&&!row);
   quick.textContent=active?s.phase==='paused'?say('متوقفة مؤقتًا','Paused'):say('جاري التسجيل','Recording'):say('بدء الرحلة','Start trip');
   quick.dataset.recording=String(s.phase==='running');
  }
  async function refreshGarage(){
   const api=root.TablohActiveVehicle,db=await api.open();
   try{garage=await api.list(db);return garage}finally{db.close()}
  }
  if(cockpit&&doc.body.dataset.runtime==='drive'){
   bar=doc.createElement('div');bar.className='portrait-trip-bar';
   pick=doc.createElement('button');pick.type='button';pick.className='portrait-vehicle-pick';
   pick.setAttribute('aria-expanded','false');pick.setAttribute('aria-controls','portraitTripVehicles');pick.disabled=true;
   caption=doc.createElement('bdi');pick.append(caption);
   quick=doc.createElement('button');quick.type='button';quick.className='portrait-trip-action';quick.disabled=true;
   quickStatus=doc.createElement('span');quickStatus.className='portrait-trip-error';quickStatus.setAttribute('role','status');
   popup=doc.createElement('div');popup.id='portraitTripVehicles';popup.className='portrait-vehicle-list';popup.setAttribute('aria-label',say('مركبات الجراچ','Garage vehicles'));popup.hidden=true;
   pick.onclick=async()=>{
    if(!popup.hidden){dismiss(true);return}
    try{
     await refreshGarage();if(pick.disabled||!portrait())return;
     const title=doc.createElement('strong');title.textContent=say('اختار مركبة الرحلة','Choose trip vehicle');popup.replaceChildren(title);
     for(const row of garage.vehicles){
      const b=doc.createElement('button');b.type='button';b.setAttribute('aria-pressed',String(row.id===target()?.id));
      const name=doc.createElement('bdi');name.textContent=labelFor(row);b.append(name);
      b.onclick=()=>{tripVehicleId=row.id;dismiss(true);drawBar(current);void refreshHistory()};
      popup.append(b);
     }
     if(garage.vehicles.length){popup.hidden=false;pick.setAttribute('aria-expanded','true');(popup.querySelector('[aria-pressed=true]')||popup.querySelector('button'))?.focus({preventScroll:true})}
    }catch{quickStatus.textContent=say('تعذر فتح قائمة المركبات.','Could not open vehicle list.')}
   };
   quick.onclick=()=>{
    dismiss();
    if(['running','paused'].includes(current.phase)){cockpit.querySelector('.precision-trip')?.click();return}
    void request('start');
   };
   bar.addEventListener('keydown',e=>{if(e.key==='Escape'&&!popup.hidden){e.stopPropagation();dismiss(true)}});
   doc.addEventListener('pointerdown',e=>{if(!bar.contains(e.target))dismiss()});
   root.matchMedia('(orientation: portrait)').addEventListener('change',()=>{dismiss();void refreshHistory()});
   bar.append(pick,quick,popup,quickStatus);
   if(root.TablohParkingUI?.attachCapture){
    bar.classList.add('has-parking');
    root.TablohParkingUI.attachCapture(bar,()=>{
     const active=['running','paused'].includes(current.phase),row=target();
     return active&&current.vehicleId?{vehicleId:current.vehicleId,vehicleLabel:current.vehicleLabel||labelFor(garage.vehicles.find(v=>v.id===current.vehicleId))}:row?{vehicleId:row.id,vehicleLabel:labelFor(row)}:null;
    },true);
   }
   const place=()=>{if(!bar.isConnected)cockpit.querySelector('.auto-stage')?.append(bar)};
   queueMicrotask(place);
   doc.addEventListener('tabloh-cockpit-visible',place,{once:true});
   drawBar(current);
  }
  const buttons={};for(const [command,label] of [['start',say('بدء رحلة','Start trip')],['pause',say('توقف مؤقت','Pause')],['resume',say('استئناف','Resume')],['finish',say('إنهاء','Finish')]]){
   const b=doc.createElement('button');b.type='button';b.dataset.tripCommand=command;b.textContent=label;buttons[command]=b;actions.append(b);if(cockpit)b.hidden=command!=='start';b.onclick=()=>void request(command);
  }
  const closeTripStatistics=cockpit&&doc.body.dataset.runtime==='drive'?mountTripStatistics(doc,actions,en):null;
  const battery=doc.createElement('button');battery.type='button';battery.textContent=say('إعدادات بطارية Android','Android battery settings');battery.onclick=async()=>{try{if(!plugin()?.openBatterySettings)throw Error('unavailable');await plugin().openBatterySettings()}catch{text.textContent=say('إعدادات البطارية غير متاحة هنا.','Battery settings are unavailable here.')}};options.append(battery);
  const batteryNotice=doc.createElement('p');batteryNotice.textContent=say('قد يوقف النظام أو الشركة المصنّعة الخدمة. عند انقطاع العملية تُستعاد البيانات المحفوظة كرحلة متوقفة مؤقتًا؛ راجعها قبل الاستئناف.','Android or the device vendor may stop the service. After interruption, saved data is restored paused; review it before resuming.');if(cockpit)batteryNotice.className='trip-battery-note';options.append(batteryNotice);
  const history=doc.createElement('div');
  if(cockpit){
   const card=doc.createElement('div'),bar=doc.createElement('div'),name=doc.createElement('h3'),journal=doc.createElement('a');
   card.className='trip-card';bar.className='trip-history-head';history.className='trip-history-list';name.textContent=say('آخر الرحلات','Recent trips');
   journal.className='trip-journal';journal.href='../trips/index.html';journal.textContent=say('سجل الرحلات','Trip journal');
   bar.append(name,journal);card.append(bar,history);section.append(card);
  }else section.append(history);
  mount.append(section);
  async function render(){
   if(!plugin()){eligible=false;clearEndHint();drawBar(current);text.textContent=say('التتبع يحتاج نسخة Android متوافقة. السجل اليدوي متاح.','Tracking requires compatible Android. The manual journal is available.');Object.values(buttons).forEach(b=>b.disabled=true);return}
   try{
    const s=await status(),active=['running','paused'].includes(s.phase);
    eligible=!s.error;
    if(!eligible||s.phase!=='running'||!prefs.recordFuel)stopFuelCapture();else if(Date.now()-fuelLastFlush>=30000)flushFuel();
    if(!eligible||s.phase!=='running')clearEndHint();
    if(bar){try{await refreshGarage()}catch{eligible=false;autoEvidence.reset()}drawBar(s)}
    updateEndHint(endScope());
    void updateArrival();
    if(!summarySafe())closeInspectionDetails();
    // The cockpit summary consumes this existing status poll; never starts a trip or a GPS watch.
    if(cockpit&&!doc.hidden)root.dispatchEvent(new CustomEvent('tabloh-trip-summary',{detail:{phase:s.phase,statistics:prefs.statistics&&s.statistics!==false,error:!!s.error,distanceM:s.distanceM,durationMs:s.durationMs}}));
    if(parkingFinishIntent){
     const intent=parkingFinishIntent,now=Date.now();
     if(doc.hidden||doc.body.dataset.drivingSafety==='active'||now-intent.at>15000||now<intent.at||s.error||s.id!==intent.id||s.vehicleId!==intent.vehicleId)clearParkingIntent();
     else if(s.phase==='finished'){
      clearParkingIntent();
      if(Number.isSafeInteger(s.endedAt)&&s.endedAt>=intent.at-1000&&s.endedAt<=now)
       root.dispatchEvent(new CustomEvent('tabloh-trip-finished-confirmed',{detail:{id:s.id,vehicleId:s.vehicleId,endedAt:s.endedAt}}));
     }
    }
    if(s.phase==='finished'&&observedFinish!==(s.id||s.endedAt||'finished')){observedFinish=s.id||s.endedAt||'finished';autoArmed=false;autoEvidence.reset();try{root.localStorage.setItem(autoStopKey,String(Date.now()))}catch{}}
    if(s.phase==='running'&&Number.isFinite(s.lastSpeedKmh))root.dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',producer:'trip',kmh:s.lastSpeedKmh,timestamp:s.locationAt}}));
    buttons.start.disabled=busy||!eligible||active;buttons.pause.disabled=busy||!eligible||s.phase!=='running';buttons.resume.disabled=busy||!eligible||s.phase!=='paused';buttons.finish.disabled=busy||!eligible||!active;
    if(cockpit){buttons.start.hidden=active;buttons.pause.hidden=s.phase!=='running';buttons.resume.hidden=s.phase!=='paused';buttons.finish.hidden=!active}
    const minutes=Math.floor((s.durationMs||0)/60000),km=(s.distanceM||0)/1000;
    const recovery=interruptedTripState(s);
    const locationNotice=s.phase==='running'&&(!Number.isFinite(s.locationAt)||Date.now()-s.locationAt>15000)?say(' · انتظار موقع موثوق؛ الزمن يستمر',' · Waiting for a reliable fix; duration continues'):'';
    if(cockpit&&!s.error&&active){
     const vehicle=doc.createElement('bdi');vehicle.textContent=s.vehicleLabel||s.vehicleId||say('المركبة','Vehicle');
     const phase=s.phase==='running'?say('جاري التسجيل','Recording'):say('متوقفة مؤقتًا','Paused');
     text.replaceChildren(vehicle,doc.createTextNode(' · '+phase));
     if(prefs.statistics){const metrics=doc.createElement('bdi');metrics.textContent=km.toFixed(2)+' '+say('كم','km')+' · '+minutes+' '+say('دقيقة','min');text.append(doc.createTextNode(' · '),metrics)}
     if(locationNotice)text.append(doc.createTextNode(locationNotice));
     if(recovery==='interrupted')text.append(doc.createTextNode(' · '+say('تم العثور على رحلة متوقفة بعد انقطاع الخدمة؛ راجعها واختر الاستئناف أو الإنهاء يدويًا بعد الركن.','Interrupted trip recovered in paused state; review and choose Resume or Finish manually while parked.')));
    }else text.textContent=s.error?String(s.error):active?`${s.vehicleLabel||s.vehicleId} · ${s.phase} · ${prefs.statistics?km.toFixed(2)+' km · '+minutes+' min · '+((s.durationMs||0)>0?(km*3600000/s.durationMs).toFixed(1):'0')+' km/h':''}${locationNotice}`:say('لا توجد رحلة نشطة. البدء يدوي افتراضيًا.','No active trip. Manual start is the default.');
    if(!cockpit&&recovery==='interrupted')text.append(doc.createTextNode(' · '+say('رحلة مستعادة في حالة توقف مؤقت؛ الاستئناف أو الإنهاء يدويًا.','Recovered paused trip; resume or finish manually.')));
    if(recovery==='unreadable')text.textContent=say('تعذرت قراءة حالة الرحلة؛ البيانات لم تُحذف. لا تبدأ رحلة جديدة قبل مراجعة الحالة.','Trip status unreadable; data was not deleted. Review status before starting another trip.');
   }catch{eligible=false;clearParkingIntent();clearEndHint();drawBar(current);if(cockpit&&!doc.hidden)root.dispatchEvent(new CustomEvent('tabloh-trip-summary',{detail:{error:true}}));text.textContent=say('تعذرت قراءة حالة الرحلة','Could not read trip state')}
  }
  async function request(command,automatic=false,expectedVehicleId=null){
   if(busy||finishAttempt)return;if(automatic&&(!autoContext()||!autoArmed||autoVehicle()!==expectedVehicleId||!autoEvidence.read(Date.now(),expectedVehicleId).moving))return;if(command==='finish'&&!root.confirm(say('إنهاء الرحلة وحفظها؟','Finish and save this trip?')))return;
   cancelArrival();
   const scopedVehicleId=portrait()?tripVehicleId:'';
   errorBox.textContent='';if(quickStatus)quickStatus.textContent='';busy=true;drawBar(current);Object.values(buttons).forEach(b=>b.disabled=true);
   try{
    let extra={};
    if(command==='start'){
     const api=root.TablohActiveVehicle;if(!api)throw Error('garage-unavailable');const db=await api.open();let selected;try{selected=await api.list(db)}finally{db.close()}
     const vehicle=(scopedVehicleId&&selected.vehicles.find(v=>v.id===scopedVehicleId))||selected.active;
     if(!vehicle||(scopedVehicleId&&vehicle.id!==scopedVehicleId))throw Error('vehicle-required');
     let geo=root.TablohDriveNative?.plugin('Geolocation')||root.Capacitor?.Plugins?.Geolocation;
     if(!geo&&root.Capacitor?.isPluginAvailable?.('Geolocation'))geo=root.Capacitor.registerPlugin('Geolocation');
     if(!geo)throw Error('precise-location-required');const locationPermission=automatic?await geo.checkPermissions():await geo.requestPermissions({permissions:['location']});if(locationPermission.location!=='granted')throw Error('precise-location-required');
     const notices=root.Capacitor?.Plugins?.LocalNotifications;if(notices?.requestPermissions&&(await (automatic?notices.checkPermissions():notices.requestPermissions())).display!=='granted')throw Error('notification-permission-required');
     if(automatic){
      if(vehicle.id!==expectedVehicleId)return;
      // Recheck the native owner and Garage after asynchronous permission checks.
      const native=await status();
      if(!autoTripIdle(native))return;
      await refreshGarage();
      if(!autoContext()||!autoArmed||autoVehicle()!==expectedVehicleId||!autoEvidence.read(Date.now(),expectedVehicleId).moving)return;
     }
     extra={...(navigationBookmark(navigation)||{}),vehicleId:vehicle.id,vehicleLabel:labelFor(vehicle),recordRoute:prefs.route,statistics:prefs.statistics,background:prefs.background,extraNotifications:prefs.extraNotifications};
    }
    const finishIntent=command==='finish'&&cockpit&&doc.body.dataset.runtime==='drive'&&!doc.hidden&&['running','paused'].includes(current.phase)&&current.id&&current.vehicleId?{id:current.id,vehicleId:current.vehicleId,at:Date.now(),epoch:parkingIntentEpoch}:null;
    await control(command,extra);if(command==='finish'){parkingFinishIntent=finishIntent&&finishIntent.epoch===parkingIntentEpoch&&!doc.hidden?finishIntent:null;autoArmed=false;autoEvidence.reset();try{root.localStorage.setItem(autoStopKey,String(Date.now()))}catch{}}text.textContent=say('طُلب الأمر؛ جارٍ التحقق من حالة الخدمة…','Command requested; checking service state…');
    setTimeout(()=>{void render();void refreshHistory()},500);
   }catch(error){const reasons={'precise-location-required':say('يلزم السماح بالموقع الدقيق.','Precise location permission is required.'),'notification-permission-required':say('يلزم السماح بإشعار الرحلة.','Trip notification permission is required.'),'vehicle-required':say('اختر مركبة من الجراج أولًا.','Choose a Garage vehicle first.'),'trip-already-active':say('توجد رحلة نشطة؛ أنهِها قبل بدء أخرى.','A trip is active; finish it before starting another.')};errorBox.textContent=say('تعذر تنفيذ الأمر: ','Could not execute: ')+(reasons[error.message]||error.message);if(quickStatus)quickStatus.textContent=errorBox.textContent}
   finally{busy=false;void render()}
  }
  let historyRevision=0;
  const historyVehicle=selection=>portrait()?(['running','paused'].includes(current.phase)?current.vehicleId:selection.vehicles.find(v=>v.id===tripVehicleId)?.id||selection.active?.id):selection.active?.id;
  async function refreshHistory(){
   const mark=++historyRevision;
   try{
    let received=[],nativeReadFailed=false;
    const api=plugin();if(api)try{const value=await api.history();if(!Array.isArray(value?.trips))throw Error('invalid-trip-history');received=value.trips}catch{nativeReadFailed=true}
    const unreadable=received.filter(row=>!row||row.unavailable),nativeRows=received.filter(row=>row&&!row.unavailable);let rows=[],selectedId=null;const editable=new Map();let conflicts=0,syncFailed=nativeReadFailed;
    let db;
    try{db=await root.TablohActiveVehicle.open();
     const saved=await new Promise((resolve,reject)=>{const tx=db.transaction('settings','readonly'),req=tx.objectStore('settings').openCursor(IDBKeyRange.bound('trackedTrip:','trackedTrip:\uffff')),summaries=[];req.onsuccess=()=>{const cursor=req.result;if(!cursor)return;const {points,...summary}=cursor.value.value||{};summaries.push({value:{...summary,pointCount:Array.isArray(points)?points.length:0}});cursor.continue()};tx.oncomplete=()=>resolve(summaries);tx.onabort=()=>reject(tx.error)});
     const known=new Map(saved.map(x=>[x.value.id,x.value]));
     const selection=await root.TablohActiveVehicle.list(db);selectedId=historyVehicle(selection);
     const validVehicles=new Set(selection.vehicles.map(v=>v.id));
     for(const item of nativeRows){
      if(!validVehicles.has(item.vehicleId))continue;
      const decision=mirrorTripDecision(item,known.get(item.id));
      if(decision==='reject')continue;
      if(decision==='conflict'){if(item.vehicleId===selectedId)conflicts++;continue}
      if(decision==='same'){editable.set(item.id,item.updatedAt);continue}
      try{
       const full=await plugin().trip({id:item.id});
       if(mirrorTripDecision(full,item)!=='same'||full.phase!=='finished'||!Array.isArray(full.points))throw Error('trip-history-changed');
       const stored=await new Promise((resolve,reject)=>{
        const tx=db.transaction(['vehicles','settings'],'readwrite'),settings=tx.objectStore('settings'),car=tx.objectStore('vehicles').get(full.vehicleId),get=settings.get('trackedTrip:'+full.id);
        let written=false;
        const apply=()=>{if(car.readyState!=='done'||get.readyState!=='done')return;if(!car.result)return;
         const d=mirrorTripDecision(full,get.result?.value);
         if(d==='copy'){settings.put({id:'trackedTrip:'+full.id,value:full,updatedAt:new Date().toISOString()});written=true}else if(d==='same')written=true
        };
        car.onsuccess=apply;get.onsuccess=apply;tx.oncomplete=()=>resolve(written);tx.onabort=()=>reject(tx.error);
       });
       if(!stored){if(item.vehicleId===selectedId)conflicts++;continue}
       const {points,...summary}=full;known.set(full.id,{...summary,pointCount:points.length});editable.set(full.id,full.updatedAt);
      }catch{if(item.vehicleId===selectedId){syncFailed=true;if(!known.has(item.id))known.set(item.id,item)}}
     }
     const after=await root.TablohActiveVehicle.list(db);
     if(mark!==historyRevision||historyVehicle(after)!==selectedId)return false;
     rows=[...known.values()].filter(row=>selectedId&&row.vehicleId===selectedId).sort((a,b)=>b.startedAt-a.startedAt);
    }catch{if(mark===historyRevision){history.replaceChildren();const note=doc.createElement('p');note.textContent=say('تعذر تأكيد المركبة أو قراءة السجل؛ لم يتم عرض رحلات غير محددة.','Vehicle or history could not be verified; unscoped trips were not displayed.');history.append(note)}return false}finally{db?.close()}
    if(mark!==historyRevision)return false;
    history.replaceChildren();let older=null;
    if(conflicts||syncFailed){const warning=doc.createElement('p');warning.textContent=say('بعض نسخ الرحلات تحتاج مراجعة أو لم تدخل النسخة الاحتياطية بعد؛ تم الحفاظ على النسخ الموجودة.','Some trip copies require review or have not entered backup yet; existing copies were preserved.');history.append(warning)}
     if(cockpit&&!rows.length&&!unreadable.length&&!nativeReadFailed){const empty=doc.createElement('p');empty.textContent=say('مفيش رحلات محفوظة للمركبة دي.','No saved trips for this vehicle.');history.append(empty)}
     if(nativeReadFailed){const warning=doc.createElement('p');warning.textContent=say('سجل Android غير متاح حاليًا؛ المعروض من النسخة المحلية للمركبة فقط.','Android history is currently unavailable; only this vehicle’s local copy is displayed.');history.append(warning)}
     if(unreadable.length){const warning=doc.createElement('p');warning.textContent=say('تعذرت قراءة بعض ملفات الرحلات، ولم تُحذف: ','Some trip files could not be read and were not deleted: ')+unreadable.length;history.append(warning)}for(const [index,row] of rows.slice(0,100).entries()){
     const p=doc.createElement(cockpit?'article':'div'),date=new Date(row.startedAt);
     const km=(row.distanceM||0)/1000,min=Math.floor((row.durationMs||0)/60000);
     if(cockpit){
      const stamp=doc.createElement('time'),vehicle=doc.createElement('bdi'),metrics=doc.createElement('div');
      p.className='trip-history-entry';vehicle.textContent=row.vehicleLabel||row.vehicleId||say('المركبة','Vehicle');
      if(Number.isFinite(date.getTime())){stamp.dateTime=date.toISOString();stamp.textContent=date.toLocaleString(en?'en-GB':'ar-EG',{dateStyle:'medium',timeStyle:'short'})}
      metrics.className='trip-metrics';
      for(const [value,unit] of [[km,say('كم','km')],[min,say('دقيقة','min')]]){const item=doc.createElement('bdi');item.textContent=value.toLocaleString(en?'en-GB':'ar-EG',{maximumFractionDigits:2})+' '+unit;metrics.append(item)}
      p.append(vehicle,stamp,metrics);
     }else p.textContent=[date.toLocaleString(),row.vehicleLabel||row.vehicleId,km.toFixed(2)+' km',min+' min'].join(' · ');
    if(row.recordRoute||row.pointCount>=2){const view=doc.createElement('button');view.type='button';view.textContent=row.routeTruncated?say('عرض المسار المسجل (محدود)','View recorded route (truncated)'):say('عرض مسار GPS المسجل','View recorded GPS route');view.onclick=()=>void viewRoute(row.id);p.append(view)}

     // Historical details only, never an unsolicited end-of-trip popup.
     const summary=finishedTripSummary(row);
     if(summary){
      const fold=doc.createElement('details'),heading=doc.createElement('summary'),body=doc.createElement('div');
      fold.className='trip-finished-summary';heading.textContent=say('ملخص الرحلة المحفوظة','Saved trip summary');fold.append(heading,body);p.append(fold);
      let summaryRender=0;
      fold.addEventListener('toggle',()=>{
       const summaryToken=++summaryRender;body.replaceChildren();
       if(!fold.open)return;
       if(!summarySafe()){fold.open=false;return}
       const fmt=new Intl.NumberFormat(en?'en-GB':'ar-EG',{maximumFractionDigits:1});
       const missing=say('غير متاح','Unavailable'),stamp=ms=>new Date(ms).toLocaleString(en?'en-GB':'ar-EG');
       const metric=(label,value)=>{const item=doc.createElement('p');item.textContent=label+': '+value;body.append(item)};
       metric(say('البداية','Start'),stamp(summary.startedAt));
       metric(say('النهاية','End'),stamp(summary.endedAt));
       metric(say('الزمن الكلي بالدقائق','Elapsed minutes'),fmt.format(summary.elapsedMs/60000));
       metric(say('مدة التسجيل بالدقائق','Recorded minutes'),summary.durationMs===null?missing:fmt.format(summary.durationMs/60000));
       metric(say('المسافة المسجلة كم','Recorded distance km'),summary.distanceM===null?missing:fmt.format(summary.distanceM/1000));
       metric(say('متوسط تقديري خلال التسجيل كم/س','Estimated recorded average km/h'),summary.recordedAverageKmh===null?missing:fmt.format(summary.recordedAverageKmh));
       const fuelMark=historyRevision;
       void tripFuelStorage(root,row).then(value=>{if(!value||summaryToken!==summaryRender||fuelMark!==historyRevision||!fold.open||!fold.isConnected||!summarySafe())return;
        metric(say('تقدير الوقود المحفوظ تلقائيًا (لتر؛ عينات فقط)','Automatic saved fuel estimate (L; samples only)'),fmt.format(value.litres));
        metric(say('زمن تغطية عينات الوقود بالدقائق','Fuel sample coverage minutes'),fmt.format(value.coveredMs/60000));
        if(value.distanceKm>0)metric(say('استهلاك العينات لتر/١٠٠ كم','Sample consumption L/100 km'),fmt.format(value.litres*100/value.distanceKm));
        const stationary=stationaryFuelEvidence(value,row);
        if(stationary){
         const precise=new Intl.NumberFormat(en?'en-GB':'ar-EG',{maximumFractionDigits:3});
         metric(say('تغطية تصنيف عينات الوقود من العينات المحفوظة','Classified fuel sample coverage of saved samples'),fmt.format(stationary.coveragePercent)+'%');
         metric(say('فترات سرعة صفر عند طرفي العينة (دقائق)','Zero-speed endpoint intervals (minutes)'),precise.format(stationary.stationaryMs/60000));
         metric(say('وقود مقدر خلال فترات سرعة صفر (لتر)','Estimated fuel during zero-speed intervals (L)'),precise.format(stationary.litres));
         if(stationary.litresPerHour!==null)metric(say('معدل الوقود خلال فترات سرعة صفر (لتر/ساعة)','Fuel rate during zero-speed intervals (L/h)'),precise.format(stationary.litresPerHour));
         metric(say('تنبيه','Note'),say('التقدير من عينات معدل الوقود والسرعة فقط؛ لا يثبت استمرار التوقف أو دوران المحرك، ولا يحسب الغاز أو الشحن.','Estimate from fuel-rate and speed samples only; it proves neither continuous standstill nor engine RPM and does not calculate gas or charging.'));
        }else metric(say('وقود فترات التوقف','Stationary fuel'),say('لا توجد عينات مصنفة محفوظة','No saved classified samples'));
        const costLabel=doc.createElement('label'),price=doc.createElement('input'),cost=doc.createElement('p');costLabel.textContent=say('سعر اللتر بالجنيه (اختياري)','Price per litre EGP (optional)');price.type='number';price.min='0.01';price.max='100000';price.step='0.01';costLabel.append(price);price.oninput=()=>{const v=sampledFuelCost({fuel:{litres:value.litres}},price.valueAsNumber);cost.textContent=v===null||summaryToken!==summaryRender||!fold.open||!summarySafe()?'':say('تكلفة العينات فقط: ','Sample cost only: ')+fmt.format(v)+say(' جنيه',' EGP')+(stationary&&stationary.stationaryMs>0?say(' · تكلفة عينات سرعة صفر: ',' · Zero-speed sample cost: ')+fmt.format(stationary.litres*price.valueAsNumber)+say(' جنيه',' EGP'):'')};body.append(costLabel,cost);
        metric(say('تنبيه','Note'),say('لا تجمع هذا التقدير مع تسجيلات OBD اليدوية؛ قد تتداخل العينات.','Do not add this estimate to manual OBD captures; samples may overlap.'));
       }).catch(()=>{});
       const purposes={'':say('غير مصنفة','Unclassified'),personal:say('شخصية','Personal'),work:say('عمل','Work'),commute:say('ذهاب للعمل أو الدراسة','Commute'),errand:say('مشاوير','Errands'),maintenance:say('صيانة','Maintenance'),other:say('أخرى','Other'),custom:say('تصنيف مخصص','Custom category')};
       let metadata;try{metadata=normalizeTripMetadata({purpose:row.purpose??'',categoryLabel:row.categoryLabel,notes:row.notes})}catch{metadata=null}
       if(metadata){
        metric(say('نوع الرحلة','Trip type'),metadata.purpose==='custom'?metadata.categoryLabel:purposes[metadata.purpose]);
        if(metadata.notes)metric(say('ملاحظات','Notes'),metadata.notes);
       }
       const exportButton=doc.createElement('button');exportButton.type='button';exportButton.textContent=say('تصدير ملخص الرحلة CSV','Export trip summary CSV');body.append(exportButton);
       exportButton.onclick=async()=>{
        if(mark!==historyRevision||!fold.isConnected||!fold.open||!summarySafe()||exportButton.disabled)return;
        exportButton.disabled=true;let exportDb;
        try{
         exportDb=await root.TablohActiveVehicle.open();const selection=await root.TablohActiveVehicle.list(exportDb);
         if(mark!==historyRevision||!fold.isConnected||!fold.open||!summarySafe()||historyVehicle(selection)!==row.vehicleId)return;
         const csv=recordedTripCsv(row),filename='3al-tabloh-trip-'+new Date(summary.startedAt).toISOString().slice(0,10)+'.csv';
         if(root.Capacitor?.isNativePlatform?.()){
          if(typeof root.TablohPlatform?.shareTripFile!=='function')throw Error('native-file-share-unavailable');
          await root.TablohPlatform.shareTripFile(csv,filename);
         }else{
          const url=root.URL.createObjectURL(new root.Blob([csv],{type:'text/csv;charset=utf-8'})),link=doc.createElement('a');link.href=url;link.download=filename;
          try{link.click()}finally{root.setTimeout(()=>root.URL.revokeObjectURL(url),1000)}
         }
        }catch{if(mark===historyRevision&&fold.isConnected&&summarySafe())errorBox.textContent=say('تعذر تصدير ملخص الرحلة.','Could not export trip summary.')}
        finally{exportDb?.close();exportButton.disabled=false}
       };
       const api=plugin(),version=editable.get(row.id);
       if(!metadata||!Number.isSafeInteger(version)||version<0||typeof api?.editTripMetadata!=='function')return;
       const category=doc.createElement('select'),custom=doc.createElement('input'),notes=doc.createElement('textarea'),save=doc.createElement('button'),notice=doc.createElement('p');
       category.setAttribute('aria-label',say('نوع الرحلة','Trip type'));custom.setAttribute('aria-label',say('اسم التصنيف المخصص','Custom category name'));notes.setAttribute('aria-label',say('ملاحظات الرحلة','Trip notes'));custom.maxLength=60;notes.maxLength=400;notes.rows=2;
       for(const purpose of TRIP_PURPOSES){const option=doc.createElement('option');option.value=purpose;option.textContent=purposes[purpose];category.append(option)}
       category.value=metadata.purpose;custom.value=metadata.categoryLabel;custom.hidden=category.value!=='custom';notes.value=metadata.notes;save.type='button';save.textContent=say('حفظ التصنيف والملاحظات','Save classification and notes');notice.setAttribute('role','status');
       category.onchange=()=>{custom.hidden=category.value!=='custom';if(custom.hidden)custom.value=''};
       save.onclick=async()=>{
        const allowed=()=>mark===historyRevision&&fold.isConnected&&fold.open&&summarySafe()&&!save.disabled;
        if(!allowed())return;
        let next;try{next=normalizeTripMetadata({purpose:category.value,categoryLabel:custom.hidden?'':custom.value,notes:notes.value})}catch{notice.textContent=say('راجع التصنيف والملاحظات.','Check the classification and notes.');return}
        let checkDb;
        try{
         checkDb=await root.TablohActiveVehicle.open();const selection=await root.TablohActiveVehicle.list(checkDb);
         if(!allowed()||historyVehicle(selection)!==row.vehicleId)return;
         save.disabled=true;
         const result=await api.editTripMetadata({id:row.id,vehicleId:row.vehicleId,expectedUpdatedAt:version,...next});
         if(result?.id!==row.id||result.vehicleId!==row.vehicleId||!Number.isSafeInteger(result.updatedAt)||result.updatedAt<=version||
            result.purpose!==next.purpose||result.categoryLabel!==next.categoryLabel||result.notes!==next.notes)throw Error('trip-metadata-unconfirmed');
         const mirrored=await refreshHistory();
         errorBox.textContent=mirrored?say('تم حفظ التصنيف والملاحظات ومراجعة نسخة السجل.','Classification and notes saved; history copy checked.'):say('تم حفظها في Android؛ مزامنة نسخة السجل تحتاج مراجعة.','Saved in Android; the history copy needs review.');
        }catch{if(mark===historyRevision&&fold.isConnected)notice.textContent=say('تعذر تأكيد الحفظ؛ قد تكون الرحلة تغيرت. أعد فتح السجل.','Save not confirmed; the trip may have changed. Reopen history.')}
        finally{checkDb?.close();save.disabled=false}
       };
       body.append(category,custom,notes,save,notice);
      });
     }
     // Query only when opened, for the active vehicle and the selected finished trip.
     const profiles=root.TablohObdProfiles;
     if(profiles&&tripInspectionWindow(row,row.vehicleId)){
      const logs=doc.createElement('details'),caption=doc.createElement('summary'),contents=doc.createElement('div');
      logs.className='trip-obd-reports';caption.textContent=say('فحوصات OBD المحفوظة خلال وقت الرحلة','Saved OBD checks within this trip’s time window');
      contents.setAttribute('role','status');logs.append(caption,contents);p.append(logs);
      let token=0;
      const allowed=()=>logs.isConnected&&logs.open&&summarySafe();
      logs.addEventListener('toggle',async()=>{
       const mark=++token;contents.replaceChildren();
       if(!logs.open)return;
       if(!allowed()){logs.open=false;return}
       contents.textContent=say('جارٍ قراءة سجل المركبة…','Reading this vehicle’s saved history…');
       try{
        const checks=await readTripInspections(row,profiles,()=>mark===token&&allowed());
        if(mark!==token||!allowed())return;
        if(checks===null){contents.textContent=say('الفحوصات متاحة للمركبة النشطة فقط.','Checks are available for the active vehicle only.');return}
        contents.textContent=checks.length?say('الربط بالتوقيت فقط؛ ليس دليلًا إن العطل بدأ أثناء الرحلة.','Matched by time only; this does not show when a fault began.'):
         say('لا توجد فحوصات محفوظة في وقت الرحلة.','No saved checks in this time window.');
        if(checks.length){
         const list=doc.createElement('ul');
         for(const check of checks){
          const item=doc.createElement('li'),when=new Date(check.at).toLocaleString(en?'en-GB':'ar-EG',{dateStyle:'short',timeStyle:'short'});
          const states={partial:say('رد ناقص','Partial reply'),unverified:say('غير متحقق','Unverified response'),codes:say('أكواد محفوظة: ','Stored codes: ')+check.count,'none-reported':say('لم تظهر أكواد محفوظة','No stored codes reported')};
          item.textContent=when+' · '+states[check.status];list.append(item);
         }
         contents.append(list);
        }
       }catch{if(mark===token&&allowed())contents.textContent=say('تعذرت قراءة الفحوصات المحفوظة.','Could not read saved checks.')}
      });
     }
     if(profiles&&root.TablohObdTransports&&tripInspectionWindow(row,row.vehicleId)){
      const fold=doc.createElement('details'),heading=doc.createElement('summary'),body=doc.createElement('div');
      fold.className='trip-finished-summary';heading.textContent=say('تحليل عينات الوقود والقيادة المحفوظة','Saved fuel and driving sample analysis');fold.append(heading,body);p.append(fold);
      let token=0;
      fold.addEventListener('toggle',async()=>{
       const stamp=++token;body.replaceChildren();
       const allowed=()=>stamp===token&&fold.isConnected&&fold.open&&summarySafe();
       if(!fold.open)return;
       if(!allowed()){fold.open=false;return}
       body.textContent=say('جارٍ قراءة تسجيلات OBD المحفوظة…','Reading saved OBD captures…');
       try{
        const result=await readTripCaptureEvidence(row,profiles,root.TablohObdTransports,allowed);
        if(!allowed())return;body.replaceChildren();
        const metric=(label,value)=>{const line=doc.createElement('p');line.textContent=label+': '+value;body.append(line)};
        const fmt=n=>new Intl.NumberFormat(en?'en-GB':'ar-EG',{maximumFractionDigits:3}).format(n);
        if(!result){metric(say('الحالة','Status'),say('متاح للمركبة النشطة فقط','Available for active vehicle only'));return}
        metric(say('تسجيلات مستخدمة','Captures used'),fmt(result.used));
        metric(say('تسجيلات مستبعدة أو متداخلة','Excluded or overlapping captures'),fmt(result.omitted));
        metric(say('زمن الرحلة الكلي بالدقائق','Elapsed trip minutes'),fmt(result.elapsedMs/60000));
        const note=doc.createElement('p');note.textContent=say('مطابقة بالتوقيت والمركبة فقط. الأرقام تخص الفترات المغطاة بالعينات، وليست قياسًا للرحلة بالكامل أو تقييمًا للسائق.','Matched by time and vehicle only. Figures describe covered samples, not whole-trip measurements or driver ratings.');body.append(note);
        if(result.fuel){
         metric(say('وقود مقدر من معدل OBD 5E باللتر','Estimated fuel from OBD 5E in litres'),fmt(result.fuel.litres));
         metric(say('تغطية الوقود بالدقائق','Fuel sample coverage minutes'),fmt(result.fuel.coveredMs/60000));
         metric(say('مسافة عينات الوقود كم','Fuel-sample distance km'),fmt(result.fuel.distanceKm));
         if(result.fuel.litresPer100Km!==null)metric(say('لتر لكل 100 كم في العينات','Litres per 100 km in samples'),fmt(result.fuel.litresPer100Km));
         const label=doc.createElement('label'),price=doc.createElement('input'),cost=doc.createElement('p');
         label.textContent=say('سعر اللتر بالجنيه (اختياري، لا يُحفظ)','Price per litre in EGP (optional, not saved)');price.type='number';price.min='0.01';price.max='100000';price.step='0.01';price.inputMode='decimal';label.append(price);
         price.oninput=()=>{if(!allowed()){price.value='';cost.textContent='';return}const v=sampledFuelCost(result,price.valueAsNumber);cost.textContent=v===null?'':say('تكلفة الوقود التقديرية للعينات فقط: ','Estimated sample fuel cost only: ')+fmt(v)+say(' جنيه',' EGP')};
         body.append(label,cost);
        }else metric(say('الوقود','Fuel'),say('عينات معدل الوقود والسرعة غير كافية','Insufficient fuel-rate and speed samples'));
        if(result.patterns){
         metric(say('تغطية السرعة بالدقائق','Speed sample coverage minutes'),fmt(result.patterns.coveredMs/60000));
         metric(say('فترات التوقف المقاسة بالدقائق','Sampled stationary minutes'),fmt(result.patterns.stationaryMs/60000));
         metric(say('فترات الحركة المقاسة بالدقائق','Sampled moving minutes'),fmt(result.patterns.movingMs/60000));
         metric(say('فترات تغير السرعة بالعينات (زيادة / انخفاض)','Sample speed-change intervals (increase / decrease)'),fmt(result.patterns.accelerationIntervals)+' / '+fmt(result.patterns.decelerationIntervals));
        }else metric(say('أنماط القيادة','Driving patterns'),say('عينات السرعة غير كافية','Insufficient speed samples'));
       }catch{if(allowed())body.textContent=say('تعذرت قراءة التسجيلات المحفوظة.','Could not read saved captures.')}
      });
     }
     if(cockpit&&index>=3){
      if(!older){const fold=doc.createElement('details'),label=doc.createElement('summary');fold.className='trip-older';label.textContent=say('رحلات أقدم','Older trips');older=doc.createElement('div');older.className='trip-history-list';fold.append(label,older);history.append(fold)}
      older.append(p);
     }else history.append(p);
   }return !conflicts&&!syncFailed;}catch{if(mark===historyRevision){history.replaceChildren();const warning=doc.createElement('p');warning.textContent=say('تعذر قراءة سجل الرحلات؛ البيانات المحفوظة لم تُحذف.','Could not read trip history; saved data was not deleted.');history.append(warning)}return false;}
  }
  let routeDialog=null,routeRequest=0;
  async function viewRoute(id){
   if(!summarySafe())return;
   const token=++routeRequest;
   let db,record;
   try{
    db=await root.TablohActiveVehicle.open();record=await new Promise((resolve,reject)=>{const tx=db.transaction('settings'),request=tx.objectStore('settings').get('trackedTrip:'+id);tx.oncomplete=()=>resolve(request.result?.value);tx.onabort=()=>reject(tx.error)});
    if(!record&&plugin())record=await plugin().trip({id});
    const evidence=routeEvidence(record);
    if(!evidence||evidence.valid<2)throw Error('route-points-unavailable');
    if(token!==routeRequest||!summarySafe())return;
    if(!root.L){await new Promise((resolve,reject)=>{const script=doc.createElement('script');script.src='../assets/vendor/leaflet/leaflet.js';script.onload=resolve;script.onerror=()=>reject(Error('map-library-unavailable'));doc.head.append(script)});const css=doc.createElement('link');css.rel='stylesheet';css.href='../assets/vendor/leaflet/leaflet.css';doc.head.append(css)}
    if(token!==routeRequest||!summarySafe())return;
    const dialog=doc.createElement('dialog'),label=doc.createElement('p'),canvas=doc.createElement('div'),close=doc.createElement('button'),coverage=doc.createElement('p');
    label.textContent=say('مسار GPS تاريخي. لا تُرسل النقاط إلى خادم ولا تُحمّل خريطة خارجية.','Historical GPS path. Points are not sent to a server and no external basemap is downloaded.');
    canvas.style.height='360px';canvas.style.width='100%';dialog.style.width='min(90vw,800px)';close.type='button';close.textContent=say('إغلاق','Close');close.onclick=()=>dialog.close();coverage.textContent=say('نقاط صالحة: ','Valid points: ')+evidence.valid+' · '+say('فجوات زمنية أكبر من 30 ثانية: ','Time gaps over 30 seconds: ')+evidence.gaps+' · '+say('عينات مرفوضة: ','Rejected samples: ')+evidence.rejected+(evidence.truncated?' · '+say('المسار محدود','Route truncated'):'')+'. '+say('الفجوات لا تثبت فقد GPS أو توقف السيارة، ولا تُستخدم لتقييم السائق.','Gaps do not prove GPS loss or a stop and are not a driver rating.');
    dialog.append(label,coverage,canvas,close);doc.body.append(dialog);routeDialog=dialog;dialog.showModal();
    const map=root.L.map(canvas),line=root.L.polyline(evidence.segments).addTo(map);map.fitBounds(line.getBounds());dialog.addEventListener('close',()=>{map.remove();dialog.remove();if(routeDialog===dialog)routeDialog=null},{once:true});
   }catch(error){text.textContent=say('تعذر عرض المسار: ','Could not display route: ')+error.message}finally{db?.close()}
  }
  let timer=setInterval(()=>{if(!doc.hidden)void render()},2000);
  function closeInspectionDetails(){
   routeRequest++;if(routeDialog?.open)routeDialog.close();
   closeTripStatistics?.();
   for(const panel of history.querySelectorAll('.trip-obd-reports[open], .trip-finished-summary[open]')){panel.lastElementChild?.replaceChildren();panel.open=false}
  }
  if(root.MutationObserver&&doc.body)new root.MutationObserver(()=>{if(doc.body.dataset.drivingSafety==='active'){clearEndHint();closeInspectionDetails()}}).observe(doc.body,{attributes:true,attributeFilter:['data-driving-safety']});
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden){stopFuelCapture();cancelArrival();clearParkingIntent();lastSummarySpeed=null;autoEvidence.reset();clearEndHint();closeInspectionDetails();if(!prefs.background&&current.phase==='running')void control('pause').catch(()=>{})}else{void render();void refreshHistory()}});
  root.addEventListener('pagehide',()=>{stopFuelCapture();cancelArrival();clearParkingIntent();lastSummarySpeed=null;autoEvidence.reset();clearEndHint();clearInterval(timer);timer=null;if(!prefs.background&&current.phase==='running')void control('pause').catch(()=>{})});
  root.addEventListener('pageshow',()=>{if(!timer)timer=setInterval(()=>{if(!doc.hidden)void render()},2000)});
  let lastAutoAttempt=0;
  root.addEventListener('tabloh-speed',event=>{
   const sample=event.detail;
   lastSummarySpeed=sample&&['gps','obd'].includes(sample.source)&&Number.isFinite(sample.kmh)&&sample.kmh>=0&&sample.kmh<=360&&Number.isSafeInteger(sample.timestamp)?{kmh:sample.kmh,timestamp:sample.timestamp}:null;
   if(!summarySafe()&&routeDialog?.open)routeDialog.close();
   if(!summarySafe())for(const fold of history.querySelectorAll('.trip-finished-summary[open]')){fold.lastElementChild?.replaceChildren();fold.open=false}
   const scope=endScope(),endNow=Date.now();
   if(scope)endEvidence.observe(sample,endNow,scope);
   updateEndHint(scope,endNow);
   void updateArrival(sample);
   if(!autoContext()){autoEvidence.reset();return}
   const now=Date.now(),vehicleId=autoVehicle();
   const evidence=autoEvidence.observe(event.detail,now,vehicleId);
   if(!autoArmed){
    if(evidence.stationary){autoArmed=true;autoEvidence.reset();try{root.localStorage.removeItem(autoStopKey)}catch{}}
    return;
   }
   if(evidence.moving&&!busy&&plugin()&&now-lastAutoAttempt>60000){
    lastAutoAttempt=now;void request('start',true,vehicleId);
   }
  });
  root.addEventListener('tabloh-active-vehicle',()=>{fuelCollector.reset();fuelPending=[];fuelDrain=false;cancelArrival();clearParkingIntent();historyRevision++;history.replaceChildren();autoEvidence.reset();clearEndHint();closeInspectionDetails();void render();void refreshHistory()});
  void render();void refreshHistory();
 });
})(typeof globalThis!=='undefined'?globalThis:this);

