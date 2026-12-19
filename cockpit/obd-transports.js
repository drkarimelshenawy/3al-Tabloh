/* Unified read-only OBD transport controller; never connects automatically. */
(function(root){'use strict';
 const TRANSPORTS=Object.freeze({wifi:'TablohObdWifi',classic:'TablohObdSerial',ble:'TablohObdBle',usb:'TablohObdSerial'});
 const PIDS=Object.freeze(['05','0C','0D','0F','11','2F','42']);
 const LIVE_PIDS=Object.freeze(['0D','0C',...PIDS.filter(pid=>pid!=='0D'&&pid!=='0C')]);
 const allowOptionalRead=({startedLive,live,driving,hidden,attempted,elapsedMs})=>
  !driving&&!hidden&&(!startedLive||(live&&attempted<2&&(attempted===0||elapsedMs<900)));
 const LABELS=Object.freeze({'05':['حرارة التبريد','Coolant'],'0C':['دورات المحرك','RPM'],
  '0D':['السرعة','Speed'],'0F':['حرارة السحب','Intake temperature'],'11':['موضع الخانق','Throttle position'],
  '2F':['مستوى الوقود','Fuel level'],'42':['جهد وحدة التحكم','Control module voltage'],
  '06':['تصحيح الوقود السريع • بنك ١','Short-term fuel trim · bank 1'],
  '07':['تصحيح الوقود الطويل • بنك ١','Long-term fuel trim · bank 1'],
  '08':['تصحيح الوقود السريع • بنك ٢','Short-term fuel trim · bank 2'],
  '09':['تصحيح الوقود الطويل • بنك ٢','Long-term fuel trim · bank 2'],
  '0A':['ضغط الوقود','Fuel pressure'],'0E':['تقديم توقيت الإشعال','Timing advance'],
  '14':['جهد حساس الأكسجين ١','Oxygen sensor 1 voltage'],
  '04':['حِمل المحرك','Engine load'],'0B':['ضغط مجمع السحب','Intake manifold pressure'],
  '10':['تدفق الهواء','Mass air flow'],'1F':['مدة تشغيل المحرك','Engine run time'],
  '46':['الحرارة الخارجية','Ambient temperature'],'5C':['حرارة الزيت','Engine oil temperature'],
  '33':['ضغط الجو','Barometric pressure'],
  '45':['موضع الخانق النسبي','Relative throttle position'],
  '49':['موضع دواسة الوقود · D','Accelerator pedal position D'],
  '5E':['معدل استهلاك الوقود','Engine fuel rate']});
 const GROUPS=Object.freeze([
  {labels:['المحرك والحركة','Engine & motion'],icon:'◉',pids:['0C','0D','04','11','0E','1F','45','49']},
  {labels:['الحرارة والهواء','Temperature & air'],icon:'≈',pids:['05','5C','0F','46','0B','10','33']},
  {labels:['الوقود والكهرباء','Fuel & electrical'],icon:'ϟ',pids:['2F','5E','0A','42','06','07','08','09','14']}
 ]);
 const EXTRA=Object.freeze(Object.keys(LABELS).filter(pid=>!PIDS.includes(pid)));
 const advertisedOptionalPids=advertised=>advertised instanceof Set?EXTRA.filter(pid=>advertised.has(pid)):[];
 const TRANSPORT_NAMES=Object.freeze({wifi:'Wi-Fi TCP',classic:'Bluetooth Classic',ble:'Bluetooth LE',usb:'USB OTG'});
 const READ_ONLY_DIAGNOSTIC=/^(?:01[0-9A-F]{2}|020[25]00|020[CD]00|03|07|0A|06[0-9A-F]{2}|ATDPN|0900|0902)$/;
 const DTC_QUERIES=Object.freeze([['storedDtc','03','43'],['pendingDtc','07','47'],['permanentDtc','0A','4A']]);
 const evidenceList=values=>[...new Set([...values].filter(value=>typeof value==='string'&&/^[0-9A-F]{2}$/.test(value)))].sort();
 function capabilitySnapshot({vehicleId,transport,connected,advertised=[],observed=[],pidDiscoveryComplete=false,report=null,extraModes={},protocol=null,observedAt}){
  const active=connected===true&&typeof vehicleId==='string'&&vehicleId.length>0&&Object.hasOwn(TRANSPORTS,transport);
  const supportedPids=active?evidenceList(advertised):[],observedPids=active?evidenceList(observed):[];
  const mark=condition=>active&&condition?'supported':'unknown';
  return {version:1,scope:'standard-obd-ii',vehicleId:active?vehicleId:null,connected:active,adapter:active?'ELM327-compatible':null,
   transport:active?transport:null,protocol:active&&typeof protocol==='string'?protocol:null,observedAt:active&&Number.isFinite(observedAt)?observedAt:null,
   mil:active&&typeof report?.readiness?.mil==='boolean'&&(report.readiness.mil||!report.readiness.partial)?report.readiness.mil:null,
   storedDtcCount:active&&Array.isArray(report?.storedDtc)?Math.min(report.storedDtc.length,999):null,
   supportedPids,observedPids,pidDiscoveryComplete:active&&pidDiscoveryComplete,
   states:{mode01:mark(pidDiscoveryComplete||supportedPids.length>0||observedPids.length>0||report?.readiness!=null),
    readiness:mark(report?.readiness!=null),storedCodes:mark(Array.isArray(report?.storedDtc)),
    pendingCodes:mark(Array.isArray(report?.pendingDtc)),permanentCodes:mark(Array.isArray(report?.permanentDtc)),
    freezeFrame:mark(Object.values(report?.freezeFrame??{}).some(value=>value!=null)),
    mode05:'unknown',mode06:mark(extraModes.mode06?.ids.length>0),mode09:mark(extraModes.mode09?.ids.length>0),clearCodes:'disabled'}};
 }
 // Explicit parked-only probe: establish a real ECU response, then adapter-reported
 // protocol. CAN monitor pages are queried only when the previous page advertises them.
 async function probeExtendedModes(readCommand,decoder,active=()=>true){
  const read=async command=>{if(!active())throw Error('probe-cancelled');const raw=await readCommand(command);if(!active())throw Error('probe-cancelled');return raw};
  const basic=decoder.supportedEvidence(await read('0100'),0);
  const protocol=basic?decoder.adapterProtocol(await read('ATDPN')):null;
  let mode06=null;
  if(protocol?.can){
   const ids=new Set(),pages=[];let partial=false,hasNextPage=false;
   for(let base=0;base<=224;base+=32){
    const page=decoder.modeSupport(await read('06'+base.toString(16).padStart(2,'0').toUpperCase()),'mode06',base);
    if(!page){partial=true;break}
    pages.push(base.toString(16).padStart(2,'0').toUpperCase());for(const id of page.ids)ids.add(id);
    partial=partial||page.partial===true;hasNextPage=page.hasNextPage;
    if(!page.hasNextPage)break;
   }
   if(pages.length)mode06={ids:[...ids],pages,hasNextPage,partial};
  }
  const mode09=decoder.modeSupport(await read('0900'),'mode09');
  return {protocol,mode06,mode09};
 }
 async function scanDiagnostics(readCommand,decoder,supportedPids){
  const report={supportedPids,readiness:null,storedDtc:null,pendingDtc:null,permanentDtc:null,freezeFrame:{},freezeFrameEvidence:{},dtcEvidence:{}};
  report.readiness=decoder.readiness(await readCommand('0101'));
  for(const [key,command,response] of DTC_QUERIES){
   const raw=await readCommand(command);
   if(typeof decoder.dtcEvidence!=='function'){report[key]=decoder.dtc(raw,response);continue}
   const verified=decoder.dtcEvidence(raw,response);
   report[key]=verified?.codes??null;
   if(verified)report.dtcEvidence[key]=verified;
  }
  for(const pid of ['02','05','0C','0D']){
   const raw=await readCommand('02'+pid+'00');
   if(typeof decoder.freezeEvidence!=='function'){report.freezeFrame[pid]=decoder.freeze(pid,raw);continue}
   const {state,reading}=decoder.freezeEvidence(pid,raw);
   report.freezeFrame[pid]=reading;
   if(state!=='verified')report.freezeFrameEvidence[pid]=state;
  }
  return report;
 }
 const FRESH_MS=5000;
 function readingState(row,supported,connected,now){
  if(!connected)return 'disconnected';
  if(supported===false)return 'unsupported';
  if(!row)return 'waiting';
  if(!Number.isFinite(row.reading?.value)||!Number.isFinite(row.timestamp))return 'missing';
  const age=now-row.timestamp;
  return age>=0&&age<=FRESH_MS?'live':'stale';
 }
 // A sample displayed as live must come from the decoder for this PID and unit.
 // Share the same provenance and newest-sample rules across the two dashboards.
 const HEALTH_SIGNALS=Object.freeze([['05','°C'],['0C','rpm'],['42','V'],['2F','%'],['04','%'],['0F','°C']]);
 function newestSamples(samples){
  const rows=new Map();
  const input=Array.isArray(samples)?samples:samples instanceof Map?[...samples.values()]:[];
  for(const row of input){
   if(typeof row?.pid!=='string'||row.simulated===true||row.reading?.simulated===true)continue;
   const old=rows.get(row.pid);
   if(!old||(Number.isFinite(row.timestamp)&&(!Number.isFinite(old.timestamp)||row.timestamp>=old.timestamp)))rows.set(row.pid,row);
  }
  return rows;
 }
 function liveEvidence(rows,pid,unit,supported,connected,now){
  const row=rows.get(pid),observed=row?.reading;
  const valid=observed?.pid===pid&&observed.unit===unit&&observed.source==='obd-mode01-response';
  const checked=valid?row:row?{reading:null,timestamp:row.timestamp}:null;
  const state=readingState(checked,supported?supported.has(pid):null,connected,now);
  return {pid,state,value:state==='live'?observed.value:null,unit:state==='live'?unit:null,
   timestamp:state==='live'||state==='stale'?row.timestamp:null,source:state==='live'?'obd-mode01-response':null};
 }
 // A health overview is evidence, not a vehicle-wide safety assessment.
 function vehicleHealthSnapshot({connected=false,report=null,scanAt=null,scanning=false,samples=[],supported=null,now=Date.now()}={}){
  const modes=['storedDtc','pendingDtc','permanentDtc'];
  const scan=modes.map(key=>{
   const codes=Array.isArray(report?.[key])?[...new Set(report[key].filter(x=>typeof x==='string'&&/^[PCBU][0-3][0-9A-F]{3}$/.test(x)))]:null;
   const partial=report?.dtcEvidence?.[key]?.partial===true||(Array.isArray(report?.[key])&&report[key].some(x=>typeof x!=='string'||!/^[PCBU][0-3][0-9A-F]{3}$/.test(x)));
   return {key,codes,state:partial?'partial':codes===null?'unverified':codes.length?'codes':'empty'};
  });
  const mil=typeof report?.readiness?.mil==='boolean'&&(report.readiness.mil||!report.readiness.partial)?report.readiness.mil:null;
  const hasFault=mil===true||scan.some(x=>x.codes?.length);
  const complete=scan.every(x=>x.state==='empty')&&mil===false;
  const status=!connected?'disconnected':scanning?'scanning':!report?'not-scanned':hasFault?'review':complete?'no-codes-observed':'incomplete';
  const rows=newestSamples(samples);
  const readings=HEALTH_SIGNALS.map(([pid,unit])=>{
   const {state,value}=liveEvidence(rows,pid,unit,supported,connected,now);
   return {pid,state,value,unit:state==='live'?unit:null};
  });
  return {status,mil:connected&&!scanning?mil:null,scan:connected&&!scanning&&report?scan:[],scanAt:connected&&!scanning&&Number.isFinite(scanAt)?scanAt:null,readings};
 }

 const POWERTRAIN_SIGNALS=Object.freeze({
  engine:Object.freeze([['0C','rpm'],['05','°C'],['04','%'],['0F','°C'],['5C','°C'],['11','%'],['0B','kPa'],['10','g/s'],['1F','s'],['33','kPa'],['45','%'],['49','%']]),
  battery:Object.freeze([['42','V']]),
  fuel:Object.freeze([['2F','%'],['5E','L/h'],['0A','kPa'],['06','%'],['07','%'],['08','%'],['09','%']])
 });
 const POWERTRAIN_RATE_MAX_SAMPLE_SKEW_MS=2000;
 function powertrainEvidence({connected=false,samples=[],supported=null,now=Date.now()}={}){
  const rows=newestSamples(samples);
  const direct=(pid,unit)=>liveEvidence(rows,pid,unit,supported,connected,now);
  const group=name=>POWERTRAIN_SIGNALS[name].map(([pid,unit])=>direct(pid,unit));
  const engine=group('engine'),battery=group('battery'),fuel=group('fuel');
  const speed=direct('0D','km/h'),rate=fuel.find(r=>r.pid==='5E');
  const efficiency={state:'missing-input',value:null,unit:null,source:null,timestamp:null};
  if(!connected)efficiency.state='disconnected';
  else if(speed.state==='live'&&rate.state==='live'){
   if(speed.value===0)efficiency.state='stationary';
   else if(speed.value>0&&rate.value>=0){
    if(Math.abs(speed.timestamp-rate.timestamp)>POWERTRAIN_RATE_MAX_SAMPLE_SKEW_MS)efficiency.state='unaligned-input';
    else{
     const value=rate.value*100/speed.value;
     if(Number.isFinite(value))Object.assign(efficiency,{state:'calculated',value,unit:'L/100 km',
      source:'calculated-from-obd-speed-and-fuel-rate',timestamp:Math.min(speed.timestamp,rate.timestamp)});
    }
   }
  }
  return {engine:{readings:engine},battery:{readings:battery,scope:'control-module-voltage-only'},
   fuel:{readings:fuel,efficiency}};
 }
 // Statistics are for retained, actual samples only, not the whole trip.
 function liveSeriesStats(samples){
  const values=samples.filter(Number.isFinite);
  if(!values.length)return null;
  return {count:values.length,min:Math.min(...values),max:Math.max(...values),mean:values.reduce((sum,value)=>sum+value,0)/values.length};
 }
 // Combine verified scan facts with reference relationships, without inferring causes.
 function diagnosticAssistantEvidence(report,code,reference=null){
  const valid=value=>typeof value==='string'&&/^[PCBU][0-3][0-9A-F]{3}$/.test(value);
  if(!valid(code)||!report)return null;
  const modes=['storedDtc','pendingDtc','permanentDtc'];
  const confirmed=new Set(modes.flatMap(key=>Array.isArray(report[key])?report[key].filter(valid):[]));
  if(!confirmed.has(code))return null;
  const categories=modes.filter(key=>Array.isArray(report[key])&&report[key].includes(code));
  const incomplete=modes.filter(key=>!Array.isArray(report[key])||report.dtcEvidence?.[key]?.partial===true);
  const controllers=[...new Set(categories.flatMap(key=>(Array.isArray(report.dtcEvidence?.[key]?.controllers)?report.dtcEvidence[key].controllers:[])
   .filter(row=>Array.isArray(row?.codes)&&row.codes.includes(code)&&typeof row.source==='string'&&/^(?:7E[89A-F]|18DAF1[0-9A-F]{2})$/.test(row.source)).map(row=>row.source)))];
  const relatedObserved=[...new Set((Array.isArray(reference?.related)?reference.related:[]).filter(value=>valid(value)&&value!==code&&confirmed.has(value)))];
  const freezeCodeReported=Array.isArray(report.freezeFrame?.['02']?.dtc)&&report.freezeFrame['02'].dtc.includes(code);
  return {code,categories,incomplete,controllers,relatedObserved,freezeCodeReported,mil:typeof report.readiness?.mil==='boolean'&&(report.readiness.mil||!report.readiness.partial)?report.readiness.mil:null};
 }
 // Estimate only intervals bounded by aligned actual fuel-flow and speed readings.
 // Never extrapolate missing intervals or call the result a trip total.
 function recordedFuelEstimate(rows){
  if(!Array.isArray(rows)||rows.length>1000)return null;
  // Keep invalid/conflicting acquisitions as barriers rather than bridging them.
  const series=(pid,unit,max)=>{
   const points=new Map();
   for(const r of rows){
    if(r?.pid!==pid)continue;
    if(!Number.isSafeInteger(r.at)||r.at<0)return null;
    const value=r.unit===unit&&Number.isFinite(r.value)&&r.value>=0&&r.value<=max?r.value:null;
    if(!points.has(r.at))points.set(r.at,value);
    else if(points.get(r.at)!==value)points.set(r.at,null);
   }
   return [...points].sort((a,b)=>a[0]-b[0]).map(([at,value])=>({at,value}));
  };
  const fuel=series('5E','L/h',3276.75),speed=series('0D','km/h',255);
  if(!fuel||!speed||fuel.length<2||speed.length<2)return null;
  let coveredMs=0,litres=0,distanceKm=0,intervals=0;
  const nearest=at=>{
   let best=-1,delta=2001,ambiguous=false;
   for(let j=0;j<speed.length;j++){
    const d=Math.abs(speed[j].at-at);
    if(d<delta){best=j;delta=d;ambiguous=false}
    else if(d===delta&&best>=0&&speed[j].value!==speed[best].value)ambiguous=true;
   }
   return delta<=2000&&!ambiguous&&best>=0&&speed[best].value!==null?best:-1;
  };
  for(let i=1;i<fuel.length;i++){
   const a=fuel[i-1],b=fuel[i],dt=b.at-a.at;
   if(dt<=0||dt>5000||a.value===null||b.value===null)continue;
   const x=nearest(a.at),y=nearest(b.at);
   if(x<0||y<=x)continue;
   // Also reject contradictory or missing speed evidence within the aligned span.
   const from=Math.min(a.at,speed[x].at),to=Math.max(b.at,speed[y].at);
   if(speed.some(r=>r.at>=from&&r.at<=to&&r.value===null))continue;
   let valid=true;for(let j=x+1;j<=y;j++)if(speed[j].at-speed[j-1].at>5000){valid=false;break}
   if(!valid)continue;
   const hours=dt/3600000;
   litres+=(a.value+b.value)/2*hours;distanceKm+=(speed[x].value+speed[y].value)/2*hours;coveredMs+=dt;intervals++;
  }
  if(!intervals)return null;
  return {coveredMs,litres,distanceKm,intervals,litresPer100Km:distanceKm>0?litres*100/distanceKm:null};
 }


 function drivingPatternEvidence(rows){
 if(!Array.isArray(rows)||rows.length>1000)return null;
 const speed=rows.filter(r=>r?.pid==='0D'&&r.unit==='km/h'&&Number.isFinite(r.value)&&r.value>=0&&r.value<=360&&Number.isSafeInteger(r.at)&&r.at>=0).sort((a,b)=>a.at-b.at);
 if(speed.length<2)return null;
 // Conflicting samples with the same acquisition time must never be integrated.
 const byTime=new Map();for(const p of speed){if(!byTime.has(p.at))byTime.set(p.at,p.value);else if(byTime.get(p.at)!==p.value)byTime.set(p.at,null)}
 const samples=[...byTime].map(([at,value])=>({at,value}));
 let coveredMs=0,stationaryMs=0,movingMs=0,transitionMs=0,uncoveredMs=0,accelerationIntervals=0,decelerationIntervals=0,intervals=0,estimatedDistanceKm=0;
 for(let i=1;i<samples.length;i++){
  const a=samples[i-1],b=samples[i],dt=b.at-a.at;
  if(dt<500||dt>5000||a.value===null||b.value===null){uncoveredMs+=dt;continue}
  intervals++;coveredMs+=dt;estimatedDistanceKm+=(a.value+b.value)/2*dt/3600000;
  if(a.value<=2&&b.value<=2)stationaryMs+=dt;
  else if(a.value>=5&&b.value>=5)movingMs+=dt;
  else transitionMs+=dt;
  const change=(b.value-a.value)/3.6/(dt/1000);
  if(change>=2.5)accelerationIntervals++;
  if(change<=-2.5)decelerationIntervals++;
 }
 if(!intervals)return null;
 return {samples:samples.filter(x=>x.value!==null).length,intervals,coveredMs,stationaryMs,movingMs,transitionMs,uncoveredMs,estimatedDistanceKm,accelerationIntervals,decelerationIntervals};
}
 // Summaries describe samples, not a diagnosis or a whole-trip estimate.
 function savedCaptureSummary(input){
  const profiles=root.TablohObdProfiles||(typeof module==='object'&&module.exports?require('../assets/obd-profile-store.js'):null);
  const validated=profiles?.normalizeLiveCapture(input);
  if(!validated)return null;
  const groups=new Map();
  for(const {pid,unit,value,at} of validated.rows){
   if(typeof pid!=='string'||!Object.hasOwn(LABELS,pid)||typeof unit!=='string'||!Number.isFinite(value)||!Number.isSafeInteger(at)||at<0)continue;
   const group=groups.get(pid)||{unit,values:[],points:[]};
   if(unit!==group.unit)continue;
   group.values.push(value);group.points.push({value,at});groups.set(pid,group);
  }
  const metrics=[...groups].map(([pid,g])=>({pid,unit:g.unit,...liveSeriesStats(g.values)}));
  if(!metrics.length)return null;
  const rpm=groups.get('0C'),volts=groups.get('42'),rest=[],running=[];
  if(rpm?.unit==='rpm'&&volts?.unit==='V'){
   const r=rpm.points.filter(v=>v.value>=0).sort((a,b)=>a.at-b.at);
   const v=volts.points.filter(v=>v.value>=0).sort((a,b)=>a.at-b.at);let pos=0;
   for(const point of v){
    if(!r.length)break;
    while(pos+1<r.length&&Math.abs(r[pos+1].at-point.at)<Math.abs(r[pos].at-point.at))pos++;
    const latest=r[pos],next=r[pos+1],delta=Math.abs(latest.at-point.at);
    if(delta>2000)continue;
    if(next&&Math.abs(next.at-point.at)===delta&&(next.value===0)!==(latest.value===0))continue;
    (latest.value===0?rest:running).push(point.value);
   }
  }
  return {metrics,patterns:drivingPatternEvidence(validated.rows),fuel:recordedFuelEstimate(validated.rows),voltageByRpm:{zero:liveSeriesStats(rest),positive:liveSeriesStats(running)}};
 }
 function compareSavedCaptures(before,after){
  if(!Number.isSafeInteger(before?.startedAt)||!Number.isSafeInteger(after?.startedAt)||before.startedAt>=after.startedAt)return null;
  const a=savedCaptureSummary(before),b=savedCaptureSummary(after);
  if(!a||!b)return null;
  return {rows:a.metrics.flatMap(x=>{
   const y=b.metrics.find(other=>other.pid===x.pid&&other.unit===x.unit);
   return y?[{pid:x.pid,unit:x.unit,before:x,after:y}]:[];
  })};
 }
 // Explicit, bounded in-memory capture of actual Mode 01 samples. No identifiers or raw traffic.
 function createLiveCapture(limit=1000){
  const max=Number.isSafeInteger(limit)&&limit>0&&limit<=1000?limit:1000;
  let active=false,startedAt=null,rows=[],last=new Map(),reason=null,selectedPid=null,cachedFuel=undefined;
  const units={'05':'°C','0C':'rpm','0D':'km/h','0F':'°C','11':'%','2F':'%','42':'V','06':'%','07':'%','08':'%','09':'%','0A':'kPa','0E':'°','14':'V','04':'%','0B':'kPa','10':'g/s','1F':'s','46':'°C','5C':'°C','5E':'L/h'};
  return {
   start(now=Date.now(),pid=null){if(!Number.isFinite(now)||now<0||now>8640000000000000)throw Error('invalid-time');if(pid!==null&&!Object.hasOwn(units,pid))throw Error('invalid-pid');active=true;startedAt=now;rows=[];last=new Map();reason=null;selectedPid=pid;cachedFuel=undefined;},
   stop(why='manual'){if(active){active=false;reason=why}},
   clear(){active=false;startedAt=null;rows=[];last=new Map();reason=null;selectedPid=null;cachedFuel=undefined},
   add(samples,now=Date.now()){
    if(!active)return;
    for(const row of samples||[]){
     const r=row?.reading,pid=row?.pid,at=row?.timestamp;
     if((selectedPid!==null&&selectedPid!==pid)||!Object.hasOwn(units,pid)||r?.pid!==pid||r.source!=='obd-mode01-response'||r.unit!==units[pid]||!Number.isFinite(r.value)||!Number.isFinite(at)||at<startedAt||at>now||now-at>5000||at<=(last.get(pid)??-1))continue;
     last.set(pid,at);rows.push({at,pid,value:r.value,unit:r.unit});
     if(rows.length>=max){active=false;reason='limit';break}
    }
   },
   status(){return {active,count:rows.length,startedAt,reason,limit:max}},
   savedSnapshot(){
    if(active||!rows.length)throw Error('capture-unavailable');
    return {startedAt,rows:rows.map(row=>({...row}))};
   },
   stats(pid){return liveSeriesStats(rows.filter(row=>row.pid===pid).map(row=>row.value));},
   fuelEstimate(){if(active)return null;if(cachedFuel===undefined)cachedFuel=recordedFuelEstimate(rows);return cachedFuel;},
   csv(){
    if(active||!rows.length)throw Error('capture-unavailable');
    return '\uFEFFtime_utc,pid,value,unit\r\n'+rows.map(r=>[new Date(r.at).toISOString(),r.pid,String(r.value),r.unit].join(',')).join('\r\n')+'\r\n';
   }
  };
 }
 function nativeHost(w){if((w?.TablohNativeApp||w?.Capacitor?.isNativePlatform?.()===true)&&typeof w.Capacitor?.registerPlugin==='function')return w;try{const p=w?.parent;if(p&&p!==w&&p.location.origin===w.location.origin&&p.TablohNativeApp&&typeof p.Capacitor?.registerPlugin==='function')return p}catch{}return null}
 function available(w,kind){const host=nativeHost(w);return !!(Object.hasOwn(TRANSPORTS,kind)&&host?.Capacitor?.isPluginAvailable?.(TRANSPORTS[kind])===true)}
 function options(kind,params){
  if(!Object.hasOwn(TRANSPORTS,kind))throw Error('invalid-transport');
  if(kind==='wifi'){
   const helpers=root.TablohObdWifiPreview||(typeof require==='function'?require('./obd-wifi.js'):null);
   if(!helpers?.validHost(params.host)||!helpers?.validPort(params.port))throw Error('invalid-endpoint');
   return {host:params.host,port:params.port};
  }
  if(typeof params.id!=='string'||!params.id)throw Error('select-device');
  if(kind==='usb'){
   if(!/^\d{1,10}$/.test(params.id)||![9600,38400,115200].includes(params.baud))throw Error('invalid-usb');
   return {transport:'usb',id:params.id,baud:params.baud};
  }
  if(!/^(?:[a-fA-F0-9]{2}:){5}[a-fA-F0-9]{2}$/.test(params.id))throw Error('invalid-bt-id');
  return kind==='classic'?{transport:'classic',id:params.id}:{id:params.id};
 }
 // Handoff is continuation of a user-authorized session, not vehicle recognition.
 async function verifyHandoffBinding(saved,vehicle,profiles,core,clock=Date.now){
  const fresh=()=>Number.isSafeInteger(saved?.at)&&clock()>=saved.at&&clock()-saved.at<=15000;
  if(!fresh()||typeof vehicle!=='string'||!vehicle||saved.vehicle!==vehicle||!Object.hasOwn(TRANSPORTS,saved.transport)||!/^[a-f0-9]{64}$/.test(saved.key||''))return false;
  try{
   const profile=await profiles.read(vehicle);
   if(profile?.kind!==saved.transport||await profiles.adapterFingerprint(saved.transport,profile)!==saved.key)return false;
   if(['classic','ble'].includes(saved.transport)){
    const at=clock(),bindings=await profiles.adapterBindings(),result=core?.recognizeVehicle(bindings,{kind:saved.transport,id:profile.id,connected:true,at},{now:clock()});
    if(result?.state!=='candidate'||result.vehicleId!==vehicle)return false;
   }
   return fresh()&&await profiles.current()===vehicle&&fresh();
  }catch{return false}
 }
 // Live dashboard only: keep motion/coolant at the front and rotate the other
 // base readings. This is a request budget, not a guaranteed sampling rate.
 function livePollPlan(supported,cursor=0){
  const allowed=pid=>!supported||supported.has(pid);
  const priority=['0D','0C','05'].filter(allowed);
  const secondary=['0F','11','2F','42'].filter(allowed);
  const offset=Number.isSafeInteger(cursor)&&cursor>=0?cursor:0;
  const rotated=secondary.map((_,i)=>secondary[(offset+i)%secondary.length]);
  return {priority,secondary:rotated};
 }
 async function snapshot(plugin,decoder,active=()=>true,supported=null,onReading=null,live=false,schedule=null){
  if(!plugin?.readPid||typeof decoder?.decode!=='function')throw Error('missing-decoder');
  const rows=[];
  const plan=live&&schedule?livePollPlan(supported,schedule.cursor):null;
  const started=plan?schedule.now():0;
  let secondaryAttempts=0;
  for(const pid of plan?[...plan.priority,...plan.secondary]:live?LIVE_PIDS:PIDS){
   if(plan){
    if(!schedule.continueLive())break;
    if(!plan.priority.includes(pid)){
     if(secondaryAttempts>=2||(secondaryAttempts>=1&&schedule.now()-started>=900))break;
     secondaryAttempts++;
     schedule.cursor=(schedule.cursor+1)%Math.max(1,plan.secondary.length);
    }
   }
   if(!active())throw Error('read-cancelled');
   if(supported&&!supported.has(pid)){rows.push({pid,reading:null,timestamp:Date.now()});continue}
   const raw=await plugin.readPid({pid});
   if(!active())throw Error('read-cancelled');
   if(raw?.pid!==pid||typeof raw.raw!=='string')throw Error('invalid-pid-response');
   rows.push({pid,reading:decoder.decode(pid,raw.raw),timestamp:Date.now()});if(onReading)onReading([...rows]);
  }
  return rows;
 }

 // Exercise only the current session, with one already-approved Mode 01 request.
 // Do not return identifiers, raw responses, or simulated telemetry.
 async function adapterPrecheck(checkConnection,readDiagnostic,decoder,active,now=()=>performance.now()){
  const cancelled={state:'cancelled'};
  if(!active())return cancelled;
  let link;
  try{link=await checkConnection()}catch{return active()?{state:'link-unknown'}:cancelled}
  if(!active())return cancelled;
  if(link?.connected===false)return {state:'disconnected'};
  if(link?.connected!==true)return {state:'link-unknown'};
  const started=now();
  let raw;
  try{raw=await readDiagnostic('0100')}catch{return active()?{state:'request-failed'}:cancelled}
  if(!active())return cancelled;
  const elapsed=now()-started;
  const valid=Array.isArray(decoder?.supported(raw,0));
  return {state:valid?'ecu-responded':'ecu-unverified',elapsedMs:Number.isFinite(elapsed)&&elapsed>=0?Math.round(elapsed):null};
 }

 // Bounded manual health check; serial reads only, no raw response or identifiers.
 async function adapterStabilityCheck(checkConnection,readDiagnostic,decoder,active,now=()=>performance.now()){
  const samples=[];
  for(let i=0;i<3;i++){
   const sample=await adapterPrecheck(checkConnection,readDiagnostic,decoder,active,now);
   if(sample.state==='cancelled'||!active())return {state:'cancelled'};
   if(sample.state==='disconnected'||sample.state==='link-unknown'){
    return {state:sample.state,attempted:samples.length,verified:samples.filter(x=>x.state==='ecu-responded').length};
   }
   samples.push(sample);
  }
  const verified=samples.filter(x=>x.state==='ecu-responded');
  const times=verified.map(x=>x.elapsedMs).filter(Number.isFinite);
  return {state:verified.length===3?'ecu-responded':verified.length?'ecu-partial':'ecu-unverified',
   attempted:samples.length,verified:verified.length,failed:samples.filter(x=>x.state==='request-failed').length,
   elapsedMs:times.length?Math.round(times.reduce((a,b)=>a+b,0)/times.length):null};
 }

 // Explicit offline decoder fixture. Never touches the real transport, never
 // renders synthetic values in the live OBD cards and never persists results.
 async function selfTest(decoder){
  const examples={'05':['41 05 7B',83],'0C':['41 0C 1F 40',2000],'0D':['41 0D 5A',90],'0F':['41 0F 50',40],'11':['41 11 80',50.2],'2F':['41 2F 40',25.1],'42':['41 42 36 B0',14]};
  const rows=await snapshot({readPid:async({pid})=>({pid,raw:examples[pid][0]})},decoder);
  const cases=rows.map(x=>({pid:x.pid,pass:x.reading?.value===examples[x.pid][1]}));
  cases.push({pid:'NO DATA',pass:decoder.decode('0D','NO DATA')===null});
  cases.push({pid:'truncated',pass:decoder.decode('0C','41 0C 1F')===null});
  return {passed:cases.filter(x=>x.pass).length,total:cases.length,simulation:true,cases};
 }
 function init(){
  const doc=root.document;if(!doc?.getElementById('obdTransport'))return;
  const el=id=>doc.getElementById(id),mode=el('obdTransport'),devices=el('obdDevices');
  const scan=el('obdDiscover'),connect=el('obdConnect'),read=el('obdRead'),disconnect=el('obdDisconnect');
  const results=el('obdResults'),status=el('obdStatus'),wifi=el('obdWifiFields'),other=el('obdDeviceFields'),baud=el('obdBaud');
  const language=()=>doc.documentElement.lang==='en'?'en':'ar';
  const t=(a,e)=>language()==='ar'?a:e;
  let plugin=null,connected=false,busy=false,token=0,live=false,timer=null,closing=false,freshness=null,supportedSet=null,lastChartStamp=null;
  let advertisedSet=new Set(),extraCursor=0,moving=false;
  const liveSchedule={cursor:0,now:()=>performance.now(),continueLive:()=>live&&!doc.hidden};
  // WebViews on this origin arbitrate all transports with the same lease.
  let releaseAdapter=null;
  async function claimAdapter(mark){
   if(!root.navigator?.locks)return true;
   return new Promise((resolve,reject)=>{
    root.navigator.locks.request('tabloh-obd-adapter',{ifAvailable:true},lock=>{
     if(!lock||mark!==token){resolve(false);return}
     return new Promise(release=>{releaseAdapter=release;resolve(true)});
    }).catch(reject);
   });
  }
  function releaseClaim(){releaseAdapter?.();releaseAdapter=null}
  const samples=new Map();
  const isDriving=()=>moving||doc.body?.dataset.drivingSafety==='active';
  root.addEventListener('tabloh-before-vehicle-change',event=>{
   if(!connected&&!busy&&!closing)return;
   event.preventDefault();
   status.textContent=t('افصل محول OBD قبل تبديل المركبة.','Disconnect the OBD adapter before changing vehicle.');
  });
  const liveButton=el('obdLive'),selfButton=el('obdSelfTest'),selfResult=el('obdSelfResult');
  selfButton?.closest?.('details')?.classList.add('obd-adapter-test');
  let sessionTransport=null,sessionAdapterKey=null,capabilityReport=null,capabilityFingerprint=null,extendedModes={},sessionProtocol=null;
  const observedPids=new Set();
  let sessionVehicle=null,retryCount=0,retryTimer=null,retrying=false,profileGeneration=0;
  function publishCapabilities(persist=false){
   const coverage=capabilitySnapshot({vehicleId:sessionVehicle,transport:sessionTransport,connected,advertised:advertisedSet,
    observed:observedPids,pidDiscoveryComplete:supportedSet!==null,report:capabilityReport,extraModes:extendedModes,protocol:sessionProtocol?.name,observedAt:Date.now()});
   const {observedAt,...evidence}=coverage,fingerprint=JSON.stringify(evidence);
   if(fingerprint!==capabilityFingerprint){
    capabilityFingerprint=fingerprint;
    root.dispatchEvent?.(new CustomEvent('tabloh-obd-capabilities',{detail:coverage}));
   }
   const save=root.TablohObdProfiles?.saveCoverage;
   if(persist&&coverage.connected&&typeof save==='function'&&Object.values(coverage.states).includes('supported')){
    const sealed={...coverage,adapterKey:sessionAdapterKey};
    return Promise.resolve().then(()=>save(sealed.vehicleId,sealed)).catch(()=>{});
   }
  }
  const reconnect=doc.createElement('input'),reconnectLabel=doc.createElement('label');reconnect.type='checkbox';reconnectLabel.className='obd-reconnect';reconnectLabel.append(reconnect,doc.createTextNode(t('إعادة اتصال بلوتوث اختيارية مع ربط متحقق، 3 محاولات بحد أقصى','Optional Bluetooth reconnect with verified binding, maximum 3 attempts')));(doc.querySelector('.obd-connection-help')||el('obdWifi')).append(reconnectLabel);
  async function loadProfile(){const mark=++profileGeneration;if(connected||busy||closing)return;clearDevices();reconnect.checked=false;mode.value='wifi';el('obdHost').value='';el('obdPort').value='35000';controls();idle();try{const store=root.TablohObdProfiles;if(!store)return;const id=await store.current(),p=await store.read(id);if(mark!==profileGeneration||busy||connected||closing)return;if(!p)return;mode.value=p.kind;el('obdHost').value=p.host;el('obdPort').value=p.port;baud.value=p.baud;if(p.id){const option=doc.createElement('option');option.value=p.id;option.textContent=p.label||p.id;devices.append(option);devices.value=p.id}reconnect.checked=p.reconnect===true;controls()}catch{/* No saved adapter yet. */}}
  function recoveryAllowed(){const state={active:reconnect.checked&&!!sessionVehicle&&['classic','ble'].includes(mode.value)&&retryCount<3,hidden:doc.hidden,busy:busy||connected||closing,stopped:!sessionVehicle,unsafe:isDriving()};return root.TablohServiceRecovery?root.TablohServiceRecovery.allows(state):state.active&&!state.hidden&&!state.busy&&!state.stopped&&!state.unsafe}
  function scheduleReconnect(){if(!recoveryAllowed())return;clearTimeout(retryTimer);const vehicle=sessionVehicle,mark=profileGeneration;retryTimer=setTimeout(async()=>{try{if(await root.TablohObdProfiles.current()!==vehicle)return;if(mark!==profileGeneration||sessionVehicle!==vehicle||!recoveryAllowed())return;retryCount++;retrying=true;connect.click()}catch{}},[2000,5000,10000][retryCount]);}
  root.addEventListener('tabloh-active-vehicle',event=>{
   clearTimeout(retryTimer);retryCount=0;resetHistoryView();
   if(event.detail?.vehicleId===sessionVehicle&&sessionVehicle)return;
   const summary=el('obd-scan-state');if(summary)summary.textContent=t('لم يتم الفحص','Not scanned');
   capture.clear();captureVehicle=null;resetSavedCaptures();updateCapture();sessionVehicle=null;
   if(plugin||busy||connected)void close().then(loadProfile);
   else void loadProfile();
  });

  let latestInspection=null,historyEpoch=0,inspectionBusy=false,healthScanAt=null,healthScanning=false;
  const advanced=doc.createElement('section'),advancedStatus=doc.createElement('p'),advancedResults=doc.createElement('div');
  advanced.className='obd-advanced';advancedResults.id='obdDiagnosticReport';advancedResults.hidden=true;
  advancedStatus.setAttribute('role','status');advancedStatus.className='obd-diagnostic-status';
  const advancedTitle=doc.createElement('h3');advancedTitle.className='obd-group-title';advancedTitle.textContent=t('التشخيص · قراءة فقط','Diagnostics · Read only');
  const diagnosticButton=doc.createElement('button');
  diagnosticButton.type='button';diagnosticButton.textContent=t('فحص التشخيص المتقدم','Read advanced diagnostics');
  const detectButton=doc.createElement('button');detectButton.type='button';
  detectButton.textContent=t('اكتشف حساسات مركبتي','Detect vehicle sensors');
  const tools=doc.createElement('div');tools.className='obd-advanced-tools';
  const rawPid=doc.createElement('select'),rawRead=doc.createElement('button');rawPid.setAttribute('aria-label',t('PID مدعوم','Supported PID'));rawRead.type='button';rawRead.textContent=t('قراءة PID المختار (رد خام)','Read selected PID (raw response)');
  rawRead.onclick=async()=>{const pid=rawPid.value;if(busy||live||!connected||isDriving()||!advertisedSet.has(pid))return;busy=true;controls();try{const raw=await diagnostic('01'+pid),valid=root.TablohAdvancedObd?.payload(raw,'41'+pid);advancedStatus.textContent=valid?('PID '+pid+' · '+t('رد خام موثّق؛ لا تخمين للوحدات: ','Raw response; units are not inferred: ')+String(raw).slice(0,4096)):t('لا يوجد رد صالح لهذا PID','No valid response for this PID')}catch(error){await close();advancedStatus.textContent=error.message}finally{busy=false;controls()}};
  const saveReport=doc.createElement('button');saveReport.type='button';saveReport.textContent=t('حفظ تقرير الفحص','Save inspection');saveReport.disabled=true;
  const probeModesButton=doc.createElement('button');probeModesButton.type='button';
  probeModesButton.textContent=t('تحقق من دعم التشخيص الإضافي','Check additional diagnostic support');
  const monitorSelect=doc.createElement('select'),monitorRead=doc.createElement('button'),monitorResults=doc.createElement('ul');
  monitorSelect.setAttribute('aria-label',t('معرف اختبار Mode 06','Mode 06 monitor ID'));monitorRead.type='button';monitorRead.textContent=t('قراءة نتيجة الاختبار','Read monitor result');monitorResults.className='obd-readiness';monitorResults.hidden=true;
  const vinButton=doc.createElement('button'),vinText=doc.createElement('p');
  vinButton.type='button';vinButton.textContent=t('قراءة رقم الهيكل مؤقتًا','Read VIN temporarily');vinButton.hidden=true;
  vinText.hidden=true;vinText.dir='ltr';vinText.className='obd-diagnostic-status';
  let vinTimer=null;
  function hideVin(){clearTimeout(vinTimer);vinTimer=null;vinText.textContent='';vinText.hidden=true;}
  const adapterTestButton=doc.createElement('button'),adapterTestResult=doc.createElement('p');
  adapterTestButton.type='button';
  adapterTestButton.textContent=t('اختبار المحوّل المتصل','Test connected adapter');
  adapterTestButton.title=t('اتصل بالمحوّل وأوقف القراءات الحية قبل الاختبار.','Connect the adapter and stop live readings before testing.');
  adapterTestResult.setAttribute('role','status');adapterTestResult.className='obd-diagnostic-status';adapterTestResult.hidden=true;
  let adapterTestRun=null;
  adapterTestButton.onclick=async()=>{
   if(!plugin||!connected||busy||live||closing||doc.hidden||isDriving())return;
   const run={cancelled:false},mark=token,adapter=plugin;
   adapterTestRun=run;
   const active=()=>!run.cancelled&&mark===token&&plugin===adapter&&connected&&!doc.hidden&&!isDriving();
   busy=true;controls();adapterTestResult.hidden=false;
   adapterTestResult.textContent=t('جارٍ اختبار المحوّل المتصل…','Testing the connected adapter…');
   try{
    const result=await adapterStabilityCheck(()=>adapter.connectionStatus(),diagnostic,root.TablohAdvancedObd,active);
    if(!active())return;
    const labels={
     'ecu-responded':t('المحوّل متصل ووحدة التحكم ردّت على الطلب الأساسي. ده مش اختبار توافق شامل.','Adapter connected; ECU answered the basic request. This is not a full compatibility test.'),
     'ecu-partial':t('بعض طلبات وحدة التحكم نجحت وبعضها لم يتأكد.','Some ECU requests succeeded; others were not verified.'),
     'ecu-unverified':t('المحوّل متصل، لكن مفيش رد صالح يؤكد تواصل وحدة التحكم.','Adapter connected, but no valid ECU response was verified.'),
     'request-failed':t('المحوّل متصل، لكن طلب وحدة التحكم فشل.','Adapter connected, but the ECU request failed.'),
     'link-unknown':t('تعذر التحقق من حالة اتصال المحوّل.','Could not verify adapter connection status.'),
     'disconnected':t('المحوّل غير متصل.','Adapter disconnected.')
    };
    adapterTestResult.textContent=labels[result.state]+(result.elapsedMs==null?'':t(' متوسط زمن الردود الصالحة: ',' Mean valid response time: ')+new Intl.NumberFormat(language()).format(result.elapsedMs)+t(' ملّي ثانية.',' ms.'))+(result.attempted?t(' الردود الصالحة: ',' Verified responses: ')+result.verified+'/'+result.attempted+'.':'');
   }catch{if(active())adapterTestResult.textContent=t('تعذر إكمال اختبار المحوّل.','Could not complete the adapter test.');}
   finally{
    if(adapterTestRun===run){adapterTestRun=null;if(mark===token&&!closing){busy=false;controls()}}
   }
  };
  tools.append(diagnosticButton,saveReport,detectButton,probeModesButton,monitorSelect,monitorRead,vinButton,adapterTestButton);
  advanced.append(vinText,adapterTestResult,monitorResults);
  const lab=doc.createElement('details'),labTitle=doc.createElement('summary');labTitle.textContent=t('ردود الحساسات الخام','Raw sensor responses');lab.append(labTitle,rawPid,rawRead);
  const history=doc.createElement('details'),historyTitle=doc.createElement('summary'),historyStatus=doc.createElement('p'),historyList=doc.createElement('div'),savedReport=doc.createElement('section');
  history.className='obd-history';historyTitle.textContent=t('سجل الفحوصات','Inspection history');historyStatus.setAttribute('role','status');
  historyList.className='obd-history-list';savedReport.className='obd-saved-report';savedReport.hidden=true;
  history.append(historyTitle,historyStatus,historyList,savedReport);
  advanced.append(advancedTitle,tools,advancedStatus,advancedResults,history,lab);(el('obd-connection-tools')||el('obdWifi')).append(advanced);
  history.addEventListener('toggle',()=>{if(history.open)void loadHistory();else resetHistoryView(false)});
  function resetHistoryView(load=true){
   historyEpoch++;historyList.replaceChildren();savedReport.replaceChildren();savedReport.hidden=true;historyStatus.textContent='';
   if(load&&history.open)void loadHistory();
  }
  async function loadHistory(){
   if(!history.open||isDriving()||doc.hidden)return;
   const mark=++historyEpoch,store=root.TablohObdProfiles;
   historyList.replaceChildren();savedReport.hidden=true;savedReport.replaceChildren();
   historyStatus.textContent=t('جارٍ تحميل سجل المركبة…','Loading vehicle history…');
   try{
    const id=await store.current(),rows=await store.listInspections(id);
    if(mark!==historyEpoch||!history.open||doc.hidden||isDriving())return;
    historyStatus.textContent=rows.length?t('آخر ٢٠ فحصًا محفوظًا على الجهاز لهذه المركبة.','Up to 20 inspections for this vehicle, stored on this device.'):t('مفيش فحوصات محفوظة للمركبة دي.','No saved inspections for this vehicle.');
    for(let index=0;index<rows.length;index++){
     const report=rows[index],other=rows[index+1],date=new Intl.DateTimeFormat(language()==='ar'?'ar-EG':'en-GB',{dateStyle:'medium',timeStyle:'short'}).format(report.at);
     const row=node('article','obd-history-row'),info=node('div','obd-history-info'),view=node('button',null,t('عرض التقرير','View report')),remove=node('button',null,t('حذف','Delete'));
     info.append(node('strong',null,date),node('small',null,TRANSPORT_NAMES[report.transport]+' · '+(report.storedDtc===null?t('لا رد للأكواد','No code response'):t('أكواد محفوظة: ','Stored codes: ')+report.storedDtc.length)));
     view.type=remove.type='button';
     view.onclick=()=>{
      if(mark!==historyEpoch||isDriving())return;
      renderDiagnostics(report,savedReport,t('فحص محفوظ','Saved inspection')+' · '+date);
      const result=store.compareInspections(report,other);
      if(result){
       const note=node('section','obd-compare');
       note.append(node('h4',null,t('مقارنة بالفحص السابق','Compared with the previous inspection')),
        node('p',null,t('أكواد ظهرت: ','Newly reported: ')+(result.added.join(' · ')||'—')),
        node('p',null,t('أكواد لم تظهر في الرد الحالي: ','No longer reported in this response: ')+(result.notSeen.join(' · ')||'—')),
        node('small',null,t('اختفاء الكود لا يؤكد إصلاح العطل.','A missing code does not confirm a repair.')));
       savedReport.append(note);
      }else if(other)savedReport.append(node('p','obd-diagnostic-status',t('المقارنة مش متاحة: لازم الفحصين يكون فيهم رد للأكواد المحفوظة.','Comparison unavailable: both inspections need stored-code responses.')));
     };
     remove.onclick=async()=>{
      if(mark!==historyEpoch||isDriving()||!root.confirm(t('تحذف تقرير الفحص من الجهاز؟','Delete this inspection from this device?')))return;
      remove.disabled=true;
      try{if(await store.current()!==id||mark!==historyEpoch||isDriving())return;await store.deleteInspection(id,report.id);if(mark===historyEpoch)await loadHistory()}
      catch{if(mark===historyEpoch)historyStatus.textContent=t('تعذر حذف التقرير.','Could not delete the report.')}
      finally{remove.disabled=false}
     };
     row.append(info,view,remove);historyList.append(row);
    }
   }catch{if(mark===historyEpoch)historyStatus.textContent=t('اختَر مركبة من الجراج علشان تشوف سجلها.','Choose a Garage vehicle to view its inspection history.')}
  }
  saveReport.onclick=async()=>{
   const report=latestInspection,id=sessionVehicle,mark=token,store=root.TablohObdProfiles;
   if(!report||!id||inspectionBusy||isDriving()||!connected||busy||live||doc.hidden)return;
   inspectionBusy=true;controls();
   try{
    if(await store.current()!==id||mark!==token||sessionVehicle!==id||!connected||isDriving()||doc.hidden)return;
    await store.saveInspection(id,report);
    if(mark===token&&latestInspection===report){latestInspection=null;advancedStatus.textContent=t('اتحفظ التقرير في سجل المركبة.','Report saved to this vehicle’s history.');if(history.open)await loadHistory()}
   }catch{if(mark===token)advancedStatus.textContent=t('تعذر حفظ هذا الفحص.','Could not save this inspection.')}
   finally{inspectionBusy=false;controls()}
  };
  async function diagnostic(command){
   if(!READ_ONLY_DIAGNOSTIC.test(command)||isDriving())throw Error('diagnostic-not-allowed');
   if(!plugin?.diagnostic||!connected)throw Error('diagnostic-unavailable');
   const mark=token,result=await plugin.diagnostic({command});
   if(mark!==token||result?.command!==command)throw Error('diagnostic-session-changed');return result.raw;
  }
  async function detectSensors(decoder){
   const found=new Set();let baseDetected=false,complete=true;
   for(const base of [0,32,64,96,128,160,192,224]){
    const evidence=decoder.supportedEvidence(await diagnostic('01'+base.toString(16).padStart(2,'0').toUpperCase()),base);
    if(!evidence){complete=false;break}
    const rows=evidence.pids;
    baseDetected=true;for(const pid of rows)if(parseInt(pid,16)%32)found.add(pid);
    if(evidence.partial)complete=false;
    if(!rows.includes((base+32).toString(16).padStart(2,'0').toUpperCase()))break;
   }
   // Do not equate an incomplete multi-page discovery with ECU-confirmed non-support.
   supportedSet=baseDetected&&complete?new Set([...found,...observedPids]):null;
   advertisedSet=found;extraCursor=0;liveSchedule.cursor=0;
   rawPid.replaceChildren();
   for(const pid of found){const option=doc.createElement('option');option.value=option.textContent=pid;rawPid.append(option)}
   updateChartMetrics();render();
   return [...found];
  }
  // One discovery path for the connection screen and for the OBD settings screen.
  async function runSensorDetection(){
   if(busy||!connected||live||isDriving()){
    root.dispatchEvent?.(new CustomEvent('tabloh-obd-detect-result',{detail:{ok:false,reason:'unavailable'}}));
    return {ok:false,reason:'unavailable'};
   }
   busy=true;controls();
   try{
    if(!root.TablohAdvancedObd)throw Error('decoder-unavailable');
    const pids=await detectSensors(root.TablohAdvancedObd);
    void publishCapabilities(true);
    advancedStatus.textContent=pids.length?t('الحساسات المعلنة: ','Advertised PIDs: ')+pids.length:t('لم يصل رد صالح لاكتشاف الحساسات.','No valid sensor discovery response.');
    root.dispatchEvent?.(new CustomEvent('tabloh-obd-detect-result',{detail:{ok:true,pids}}));
    return {ok:true,pids};
   }catch(error){
    await close();
    advancedStatus.textContent=t('تعذر اكتشاف الحساسات: ','Sensor discovery failed: ')+error.message;
    root.dispatchEvent?.(new CustomEvent('tabloh-obd-detect-result',{detail:{ok:false,reason:'failed',message:error.message}}));
    return {ok:false,reason:'failed',message:error.message};
   }finally{busy=false;controls()}
  }
  detectButton.onclick=()=>{void runSensorDetection()};
  root.addEventListener('tabloh-obd-detect-request',()=>{void runSensorDetection()});
  probeModesButton.onclick=async()=>{
   if(busy||!connected||live||isDriving()||doc.hidden)return;
   busy=true;extendedModes={};sessionProtocol=null;monitorSelect.replaceChildren();monitorResults.replaceChildren();monitorResults.hidden=true;controls();const mark=token;
   const active=()=>mark===token&&connected&&!isDriving()&&!doc.hidden;
   try{
    const decoder=root.TablohAdvancedObd;if(typeof decoder?.modeSupport!=='function'||typeof decoder?.adapterProtocol!=='function')throw Error('decoder-unavailable');
    const evidence=await probeExtendedModes(diagnostic,decoder,active);
    if(!active())return;
    sessionProtocol=evidence.protocol;extendedModes={mode06:evidence.mode06,mode09:evidence.mode09};
    for(const id of evidence.mode06?.ids||[]){const option=doc.createElement('option');option.value=option.textContent=id;monitorSelect.append(option)}
    void publishCapabilities(true);
    const label=(key)=>evidence[key]?.partial?t('رد جزئي؛ التغطية غير مكتملة','Partial response; coverage incomplete'):evidence[key]?.ids.length?t('مُعلن','Advertised'):t('غير متحقق','Unverified');
    const ids=evidence.mode06?.ids||[];
    advancedStatus.textContent=t('البروتوكول المعلن من المحول: ','Adapter-reported protocol: ')+(sessionProtocol?.name||t('غير متحقق','Unverified'))+' | 06 · '+label('mode06')+(ids.length?' · '+ids.join(', '):'')+(evidence.mode06?.hasNextPage?' · '+t('توجد صفحات إضافية لم تُفحص','Additional pages not checked'):'')+' · '+t('معرفات معلنة فقط، ليست نتائج اختبارات','Advertised IDs only, not test results')+'  |  09 · '+label('mode09')+'  |  05 · '+t('غير مختبر','Not probed');
   }catch(error){
    // The bridge may drop an errored transport; never present its old evidence as current.
    if(mark===token&&error?.message!=='probe-cancelled'){await close();advancedStatus.textContent=t('تعذر التحقق من دعم التشخيص الإضافي.','Additional diagnostic support could not be verified.');}
   }finally{if(mark===token){busy=false;controls()}}
  };
  monitorSelect.onchange=()=>{monitorResults.replaceChildren();monitorResults.hidden=true};
  monitorRead.onclick=async()=>{
   const id=monitorSelect.value;
   if(busy||live||!connected||isDriving()||doc.hidden||!sessionProtocol?.can||!extendedModes.mode06?.ids.includes(id))return;
   const mark=token;busy=true;monitorResults.hidden=true;monitorResults.replaceChildren();controls();
   try{
    const raw=await diagnostic('06'+id);
    if(mark!==token||!connected||isDriving()||doc.hidden)return;
    const parsed=root.TablohAdvancedObd.mode06Tests(raw,id);
    const heading=doc.createElement('li');heading.textContent=t('قيم خام بالنظام الست عشري؛ لم يُعتمد تحويل الوحدات أو نتيجة نجاح/فشل.','Raw hexadecimal values; scaling and pass/fail are not verified.');monitorResults.append(heading);
    if(!parsed){const item=doc.createElement('li');item.textContent=t('لا يوجد رد صالح للاختبار.','No verified monitor response.');monitorResults.append(item)}
    else{
     if(parsed.partial){const item=doc.createElement('li');item.textContent=t('رد جزئي؛ النتائج التالية من السجلات المكتملة فقط.','Partial response; only complete records shown.');monitorResults.append(item)}
     for(const row of parsed.tests){const item=doc.createElement('li');item.dir='ltr';item.textContent='MID '+row.mid+' · TID '+row.tid+' · UASID '+row.uasid+' · RAW 0x'+row.rawValue+' · MIN 0x'+row.rawMin+' · MAX 0x'+row.rawMax+(row.source?' · ECU '+row.source:'');monitorResults.append(item)}
    }
    monitorResults.hidden=false;
   }catch{if(mark===token){await close();advancedStatus.textContent=t('تعذرت قراءة نتيجة Mode 06.','Mode 06 result read failed.')}}
   finally{if(mark===token){busy=false;controls()}}
  };
  vinButton.onclick=async()=>{
   if(busy||!connected||live||isDriving()||doc.hidden||!extendedModes.mode09?.ids.includes('02'))return;
   if(!root.confirm(t('اقرأ رقم الهيكل الآن والسيارة متوقفة؟ هيتعرض مؤقتًا ومش هيتحفظ.','Read the VIN with the vehicle parked? It is displayed temporarily and is not saved.')))return;
   if(isDriving()||doc.hidden||!connected)return;
   const mark=token;busy=true;hideVin();controls();
   try{
    const decoder=root.TablohAdvancedObd;
    if(typeof decoder?.readVin!=='function')throw Error('decoder-unavailable');
    const vin=decoder.readVin(await diagnostic('0902'));
    if(mark!==token||!connected||isDriving()||doc.hidden)return;
    if(!vin){advancedStatus.textContent=t('رقم الهيكل غير متحقق من رد المحول.','The adapter did not return a verifiable VIN.');return;}
    vinText.textContent='VIN · '+vin;vinText.hidden=false;vinTimer=setTimeout(hideVin,30000);
   }catch{
    if(mark===token){await close();advancedStatus.textContent=t('تعذرت قراءة رقم الهيكل.','Could not read the VIN.');}
   }finally{if(mark===token){busy=false;controls()}}
  };
  function inspectionSummary(codes,partial=false){
   const summary=el('obd-scan-state');if(!summary)return;
   const count=Array.isArray(codes)?codes.length:null;
   summary.textContent=(partial?t('فحص الأكواد المحفوظة غير مكتمل','Stored-code scan incomplete')+(count?' · '+codes.join(', '):''):count===null?t('تعذر فحص الأكواد المحفوظة','Stored-code scan failed'):count===0?t('لا توجد أعطال محفوظة','No stored fault codes'):codes.join(', '))+' · '+new Date().toLocaleTimeString(language());
  }
  diagnosticButton.onclick=async()=>{
   if(busy||!connected||live||isDriving())return;const inspectionToken=token;busy=true;latestInspection=null;capabilityReport=null;healthScanAt=null;healthScanning=true;advancedResults.hidden=true;controls();render(null);
   try{
    const decoder=root.TablohAdvancedObd;if(!decoder)throw Error('decoder-unavailable');
    const report=await scanDiagnostics(diagnostic,decoder,await detectSensors(decoder));
    if(inspectionToken!==token||doc.hidden||isDriving())return;
    inspectionSummary(report.storedDtc,report.dtcEvidence.storedDtc?.partial===true);
    capabilityReport=report;healthScanAt=Date.now();healthScanning=false;render(null);
    if(sessionVehicle&&!doc.hidden&&!isDriving())root.dispatchEvent?.(new CustomEvent('tabloh-obd-scan-complete',{detail:{
     vehicleId:sessionVehicle,storedDtc:report.storedDtc,storedPartial:report.dtcEvidence?.storedDtc?.partial!==false,
     mil:report.readiness?.mil===true?true:report.readiness?.partial!==true&&report.readiness?.mil===false?false:null
    }}));
    const coverage=capabilitySnapshot({vehicleId:sessionVehicle,transport:sessionTransport,connected,advertised:advertisedSet,
     observed:observedPids,pidDiscoveryComplete:supportedSet!==null,report,extraModes:extendedModes,protocol:sessionProtocol?.name,observedAt:Date.now()});
    void publishCapabilities(true);
    renderDiagnostics(report);
    latestInspection=root.TablohObdProfiles?.normalizeInspection({...report,coverage:{...coverage,adapterKey:sessionAdapterKey},id:root.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),at:Date.now(),transport:mode.value})||null;
    const partial=report.readiness?.partial===true||Object.values(report.dtcEvidence).some(e=>e.partial===true)||Object.values(report.freezeFrameEvidence).some(s=>s==='partial'||s==='conflicting');
    advancedStatus.textContent=partial?t('الفحص غير مكتمل. النتائج المؤكدة فقط هي اللي معروضة.','Scan incomplete. Only verified results are shown.'):latestInspection?t('انتهت القراءة. احفظ التقرير لو عايز تراجعه بعدين.','Reading finished. Save the report to review it later.'):t('انتهى الطلب من غير بيانات كافية لحفظ تقرير.','The request finished without enough data to save a report.');
   }catch(error){if(inspectionToken===token){await close();inspectionSummary(null);advancedStatus.textContent=t('تعذر الفحص: ','Diagnostic failed: ')+error.message}}
   finally{if(inspectionToken===token){healthScanning=false;busy=false;controls();render(null)}}
  };

  selfButton?.addEventListener('click',async()=>{
   if(isDriving())return;selfButton.disabled=true;try{const result=await selfTest(root.TablohObdReadOnly),ready=Object.keys(TRANSPORTS).map(k=>k+': '+(available(root,k)?t('وحدة متاحة','plugin ready'):t('غير متاحة','unavailable'))).join(' · ');
    if(selfResult)selfResult.textContent=t('اختبار محاكاة فقط: ','Simulation only: ')+result.passed+'/'+result.total+' · '+ready+' · '+t('لم يتم اختبار محول حقيقي.','No real adapter was tested.');
   }catch{if(selfResult)selfResult.textContent=t('فشل الاختبار البرمجي','Software self-test failed')}finally{selfButton.disabled=false}
  });
  function stopLive(){live=false;clearTimeout(timer);timer=null;capture.stop('live-stopped');updateCapture();}
  const announce=s=>{status.textContent=s;const device=el('deviceStatus');if(device)device.textContent=s};
  const node=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
  const head=node('header','obd-dashboard-header'),intro=node('div','obd-dashboard-intro'),
    eyebrow=node('span','obd-dashboard-kicker','OBD-II · LIVE TELEMETRY'),
    title=node('h2','obd-dashboard-title',t('لوحة بيانات المركبة','Vehicle telemetry')),
    subtitle=node('p','obd-dashboard-subtitle',t('قراءة OBD-II قياسية فقط؛ التغطية حسب المركبة','Standard OBD-II read only · coverage varies by vehicle')),
    connection=node('span','obd-connection-pill'),parked=node('p','obd-parked-message',t('الإعدادات والتشخيص المتقدم متاحان أثناء التوقف فقط.','Park to adjust the adapter or open advanced diagnostics.')),
    sensorHint=node('p','obd-sensor-hint',t('القراءات الإضافية تظهر بعد اكتشاف الحساسات، حسب اللي بتدعمه المركبة.','Discover sensors to show additional data supported by this vehicle.')),
    groups=node('div','obd-dashboard-groups'),coverage=node('p','obd-coverage'),cards=new Map();
  results.setAttribute('aria-label',t('لوحة بيانات المركبة من OBD','OBD vehicle telemetry dashboard'));
  intro.append(eyebrow,title,subtitle);head.append(intro,connection);results.replaceChildren(head,parked,coverage,groups,sensorHint);
  for(const group of GROUPS){
   const section=node('section','obd-sensor-group'),label=node('h3','obd-group-title'),symbol=node('span','obd-group-icon',group.icon);
   symbol.setAttribute('aria-hidden','true');label.append(symbol,doc.createTextNode(group.labels[language()==='ar'?0:1]));
   const contents=node('div','obd-sensor-grid');section.append(label,contents);groups.append(section);
   for(const pid of group.pids){
    const card=node('article','obd-reading obd-sensor-card'),name=node('span','obd-sensor-name',LABELS[pid][language()==='ar'?0:1]),
      value=node('strong','obd-sensor-value'),quality=node('small','obd-sensor-quality');
    card.dataset.pid=pid;value.dir='ltr';card.append(name,value,quality);contents.append(card);cards.set(pid,{card,value,quality});
   }
  }
  const stateText={live:['من وحدة التحكم · حديث','ECU · Fresh'],waiting:['بانتظار قراءة','Awaiting sample'],missing:['لا يوجد رد صالح','No valid response'],unsupported:['غير مدعوم في المركبة','Not advertised by vehicle'],disconnected:['المحول غير متصل','Adapter disconnected'],stale:['قراءة قديمة','Stale reading']};
  const health=node('section','obd-sensor-group'),healthTitle=node('h3','obd-group-title',t('صحة المركبة','Vehicle health'));
  const healthStatus=node('p','obd-diagnostic-status'),healthScope=node('p','obd-dashboard-subtitle'),healthScan=node('dl','obd-dtc-grid');
  const healthGrid=node('div','obd-sensor-grid'),healthCards=new Map();
  const healthAction=node('button',null,t('فحص الأعطال','Scan for fault codes'));healthAction.type='button';
  healthAction.onclick=()=>diagnosticButton.click();
  for(const pid of ['05','0C','42','2F','04','0F']){
   const card=node('article','obd-reading obd-sensor-card'),label=node('span','obd-sensor-name',LABELS[pid][language()==='ar'?0:1]),value=node('strong','obd-sensor-value'),quality=node('small','obd-sensor-quality');
   value.dir='ltr';card.append(label,value,quality);healthGrid.append(card);healthCards.set(pid,{card,value,quality});
  }
  healthScope.textContent=t('بيانات OBD-II المتاحة فقط؛ لا يمثل الفحص شهادة سلامة للمركبة.','Available OBD-II evidence only; this is not a vehicle safety certification.');
  health.append(healthTitle,healthStatus,healthScope,healthGrid,healthScan,healthAction);
  results.insertBefore(health,groups);

  const powertrainPanels=node('section','obd-sensor-group');
  powertrainPanels.append(node('h3','obd-group-title',t('المحرك والجهد والوقود','Engine, voltage and fuel')));
  const powertrainViews=new Map();
  for(const [key,name,note] of [
   ['engine',t('متابعة المحرك','Engine monitor'),t('القراءات الحية حسب دعم المركبة؛ لا توجد حدود حرارة أو حمل عامة.','Live readings depend on vehicle support; no generic heat or load limits.')],
   ['battery',t('مراقبة الجهد والشحن','Voltage & charging monitor'),t('ده جهد وحدة التحكم، مش اختبار لصحة البطارية أو سعتها أو عمرها.','This is control-module voltage, not a battery health, capacity or lifespan test.')],
   ['fuel',t('الوقود والاستهلاك','Fuel & efficiency monitor'),t('المستوى ومعدل التدفق من وحدة التحكم إن توفروا. لتر/١٠٠ كم قيمة محسوبة أثناء الحركة وليست متوسط الرحلة.','Level and flow, when available, come from the ECU. L/100 km is calculated while moving, not a trip average.')]
  ]){
   const fold=node('details','obd-panel obd-view-fold'),heading=node('summary',null,name);
   const grid=node('div','obd-sensor-grid'),cards=new Map();
   fold.append(heading,node('p','obd-dashboard-subtitle',note),grid);
   fold.addEventListener('toggle',()=>{if(fold.open)renderPowertrain()});
   powertrainPanels.append(fold);powertrainViews.set(key,{fold,grid,cards});
  }
  results.insertBefore(powertrainPanels,groups);
  const formatPowertrain=new Intl.NumberFormat(language(),{maximumFractionDigits:2});
  const powertrainTime=new Intl.DateTimeFormat(language(),{timeStyle:'medium'});
  function renderPowertrain(now=Date.now()){
   if(doc.hidden||isDriving()||![...powertrainViews.values()].some(view=>view.fold.open))return;
   const evidence=powertrainEvidence({connected,samples:[...samples.values()],supported:supportedSet,now});
   for(const [key,{fold,grid,cards}] of powertrainViews){
    if(!fold.open)continue;
    const model=evidence[key];
    const rows=key==='fuel'?[...model.readings,{...model.efficiency,pid:'efficiency'}]:model.readings;
    for(const row of rows){
     const calculated=row.pid==='efficiency';
     if(!cards.has(row.pid)){
      const card=node('article','obd-reading obd-sensor-card');
      const name=calculated?t('الاستهلاك اللحظي المحسوب','Calculated fuel consumption'):LABELS[row.pid][language()==='ar'?0:1];
      const value=node('strong','obd-sensor-value'),quality=node('small','obd-sensor-quality');
      value.dir='ltr';card.append(node('span','obd-sensor-name',name),value,quality);grid.append(card);cards.set(row.pid,{card,value,quality});
     }
     const {card,value,quality}=cards.get(row.pid);
     card.dataset.quality=row.state;
     const text=(row.state==='live'||row.state==='calculated')&&Number.isFinite(row.value)?formatPowertrain.format(row.value)+' '+row.unit:'—';
     if(text!==value.textContent)value.textContent=text;
     const label=calculated&&row.state==='calculated'?t('محسوب من السرعة ومعدل الوقود','Calculated from speed and fuel flow'):
      calculated&&row.state==='stationary'?t('المركبة متوقفة؛ اعرض معدل الوقود بالساعة.','Vehicle stopped; use fuel flow per hour.'):
      calculated&&row.state==='unaligned-input'?t('توقيت قراءتي السرعة والوقود مختلف.','Speed and fuel samples are too far apart.'):
      calculated&&connected?t('يحتاج قراءتي سرعة ووقود حديثتين أثناء الحركة','Needs fresh speed and fuel-flow readings while moving'):
      stateText[row.state]?.[language()==='ar'?0:1]||t('القراءة غير متاحة','Reading unavailable');
     const stamp=Number.isFinite(row.timestamp)?' · '+powertrainTime.format(row.timestamp):'';
     if(label+stamp!==quality.textContent)quality.textContent=label+stamp;
    }
   }
  }
  let healthScanFingerprint=null;
  function renderHealth(){
   const state=vehicleHealthSnapshot({connected,report:capabilityReport,scanAt:healthScanAt,scanning:healthScanning,samples:[...samples.values()],supported:supportedSet});
   const labels={'disconnected':t('المحول غير متصل','Adapter disconnected'),'scanning':t('جارٍ الفحص','Scanning'),'not-scanned':t('لم يتم الفحص في الجلسة الحالية','Not scanned in this session'),'review':t('توجد أكواد أو إشارة عطل تحتاج مراجعة','Fault codes or MIL need review'),'no-codes-observed':t('لا توجد أكواد في الردود المستلمة؛ لا يعني سلامة المركبة بالكامل','No codes in received responses; not a full vehicle health assessment'),'incomplete':t('بيانات الفحص غير مكتملة أو غير مؤكدة','Scan evidence incomplete or unverified')};
   if(healthStatus.textContent!==labels[state.status])healthStatus.textContent=labels[state.status];
   for(const row of state.readings){
    const {card,value,quality}=healthCards.get(row.pid);
    card.dataset.quality=row.state;
    const display=row.state==='live'?row.value+' '+row.unit:'—';
    if(value.textContent!==display)value.textContent=display;
    const label=stateText[row.state][language()==='ar'?0:1];if(quality.textContent!==label)quality.textContent=label;
   }
   const fingerprint=JSON.stringify([state.scan,state.mil,state.scanAt]);
   if(fingerprint!==healthScanFingerprint){
    healthScanFingerprint=fingerprint;healthScan.replaceChildren();
    if(state.scanAt!==null){const time=node('div','obd-dtc-item');time.append(node('dt',null,t('وقت الفحص','Scan time')),node('dd',null,new Date(state.scanAt).toLocaleString(language())));healthScan.append(time);}
    if(state.mil!==null){const mil=node('div','obd-dtc-item');mil.append(node('dt',null,t('لمبة الأعطال (MIL)','Check engine light (MIL)')),node('dd',null,state.mil?t('مضيئة','ON'):t('مطفأة','OFF')));healthScan.append(mil);}
    for(const row of state.scan){
     const names={storedDtc:t('محفوظة','Stored'),pendingDtc:t('معلقة','Pending'),permanentDtc:t('دائمة','Permanent')};
     const item=node('div','obd-dtc-item'),detail=row.state==='partial'?t('رد جزئي','Partial response')+(row.codes?.length?' · '+row.codes.join(', '):''):row.state==='unverified'?t('غير متحقق','Unverified'):row.codes.join(', ')||t('لا توجد في الرد','None in response');
     item.append(node('dt',null,names[row.key]),node('dd',null,detail));healthScan.append(item);
    }
   }
   healthAction.disabled=diagnosticButton.disabled;
  }
  function renderDiagnostics(report,target=advancedResults,heading=null){
   const unavailable=t('غير متاح / غير مدعوم','Unavailable / unsupported'),empty=t('لا توجد أكواد في الرد','No codes in response');
   const list=node('dl','obd-dtc-grid');
   function field(label,value){const wrapper=node('div','obd-dtc-item');wrapper.append(node('dt',null,label),node('dd',null,value));list.append(wrapper)}
   field(t('لمبة الأعطال (MIL)','Check engine light (MIL)'),report.readiness?(report.readiness.mil?t('مضيئة','ON'):report.readiness.partial?t('غير مؤكدة — رد جزئي','Unverified — partial response'):t('مطفيّة','OFF')):unavailable);
   for(const [key,label] of [['storedDtc',t('أكواد محفوظة','Stored codes')],['pendingDtc',t('أكواد معلقة','Pending codes')],['permanentDtc',t('أكواد دائمة','Permanent codes')]]){
    field(label,report[key]===null?t('لا يوجد رد مؤكد','No verified response'):report[key].join(', ')||empty);
    const evidence=root.TablohObdProfiles?.diagnosticCodeLines(report,key,t)||[];
    for(const row of evidence){const line=node('div','obd-dtc-item');const value=node('dd',null,row.text);value.dir=row.dir;line.append(node('dt',null,label),value);list.append(line);}
   }
   const details=node('details','obd-details'),summary=node('summary',null,t('اختبارات الجاهزية واللقطة المجمدة','Readiness and freeze frame')),readiness=node('ul','obd-readiness');
   if(report.readiness?.partial)readiness.append(node('li',null,t('ردود الجاهزية جزئية؛ لا يمكن تأكيد اكتمال كل الاختبارات.','Partial readiness responses; overall monitor completion cannot be verified.')));
   const monitors=report.readiness?.monitors?.filter(m=>m.supported)||[];
   for(const monitor of monitors)readiness.append(node('li',null,monitor.name+' · '+(monitor.complete?(report.readiness?.partial?t('مكتمل في الردود الصالحة فقط','Complete in valid responses only'):t('جاهز','Ready')):t('غير مكتمل','Incomplete'))));
   if(!monitors.length)readiness.append(node('li',null,unavailable));
   const freeze=node('dl','obd-dtc-grid');
   const evidence=new Map((root.TablohObdProfiles?.freezeFrameNotices(report,t)||[]).map(row=>[row.pid,row.text]));
   for(const pid of new Set([...Object.keys(report.freezeFrame),...evidence.keys()])){
    const frame=report.freezeFrame[pid];
    const item=node('div','obd-dtc-item'),label=pid==='02'?t('كود اللقطة','Freeze-frame code'):LABELS[pid][language()==='ar'?0:1];
    const result=frame?Number.isFinite(frame.value)?frame.value+' '+frame.unit:frame.dtc?.join(', ')||empty:evidence.get(pid)||unavailable;
    item.append(node('dt',null,label),node('dd',null,result));freeze.append(item);
   }
   details.append(summary,readiness,freeze);
   const title=heading?node('h4','obd-group-title',heading):null;
   const assistant=node('section','obd-sensor-group'),assistantTitle=node('h4','obd-group-title',t('المساعد التشخيصي','Diagnostic assistant'));
   assistant.append(assistantTitle,node('p','obd-dashboard-subtitle',t('النتائج من الفحص؛ الأسباب من مرجع عام وليست أعطالًا مؤكدة.','Scan facts and generic reference possibilities are separate; no confirmed root cause.')));
   const codes=[...new Set(['storedDtc','pendingDtc','permanentDtc'].flatMap(key=>Array.isArray(report[key])?report[key].filter(code=>typeof code==='string'&&/^[PCBU][0-3][0-9A-F]{3}$/.test(code)):[]))];
   const names={storedDtc:t('محفوظة','Stored'),pendingDtc:t('معلقة','Pending'),permanentDtc:t('دائمة','Permanent')};
   if(!codes.length)assistant.append(node('p',null,t('لا توجد أكواد مؤكدة متاحة للشرح في هذا الفحص.','No verified codes available to explain in this scan.')));
   for(const code of codes.slice(0,64)){
    const panel=node('details','obd-details'),caption=node('summary',null,code),body=node('div','obd-result-detail-body');
    panel.append(caption,body);assistant.append(panel);
    let loaded=false,pending=false;
    panel.addEventListener('toggle',async()=>{
     if(!panel.open||loaded||pending||isDriving()||doc.hidden)return;
     pending=true;
     const core=root.TablohDiagnostics;let reference=null,referenceFailed=false;
     body.textContent=t('جارٍ تحميل الشرح المحلي…','Loading local explanation…');
     try{if(core?.hasDetail?.(code))reference=await core.detail(code)}catch{referenceFailed=true}
     finally{pending=false}
     if(!panel.isConnected||!panel.open||isDriving()||doc.hidden){body.replaceChildren();return}
     const facts=diagnosticAssistantEvidence(report,code,reference);if(!facts)return;
     body.replaceChildren();
     const line=(label,value)=>{body.append(node('h5',null,label),node('p',null,value))};
     line(t('المؤكد من الفحص','Verified scan evidence'),facts.categories.map(key=>names[key]).join(' · '));
     if(facts.controllers.length)line(t('عناوين ECU المؤكدة','Verified ECU addresses'),facts.controllers.join(', '));
     if(facts.incomplete.length)line(t('أقسام لم تُستكمل','Incomplete categories'),facts.incomplete.map(key=>names[key]).join(' · '));
     if(facts.mil!==null)line(t('حالة MIL المسجلة','Recorded MIL state'),facts.mil?t('مضيئة','ON'):t('مطفأة','OFF'));
     if(facts.freezeCodeReported)line(t('اللقطة المجمدة','Freeze frame'),t('ظهر الكود في رد كود اللقطة؛ لم يُتحقق من أن كل قراءات اللقطة صادرة من نفس الوحدة.','Code appears in the freeze-frame code response; common ECU origin of all frame values is unverified.'));
     if(reference){
      line(t('التفسير المرجعي','Reference explanation'),language()==='ar'&&reference.explanationAr?reference.explanationAr:reference.explanationEn);
      for(const [title,items] of [[t('أسباب محتملة — نص المصدر بالإنجليزية','Possible causes'),reference.causesEn],[t('أعراض محتملة — نص المصدر بالإنجليزية','Possible symptoms'),reference.symptomsEn]]){
       if(!items.length)continue;const ul=node('ul',null);ul.lang='en';ul.dir='ltr';for(const value of items)ul.append(node('li',null,value));body.append(node('h5',null,title),ul);
      }
      if(facts.relatedObserved.length)line(t('أكواد مرتبطة مرجعيًا وظهرت في الفحص','Reference-related codes observed in this scan'),facts.relatedObserved.join(', '));
      const link=node('a',null,'OBDex · CC0-1.0');link.href=reference.source;link.target='_blank';link.rel='noopener noreferrer';body.append(link);
     }else line(t('حدود الشرح','Explanation limits'),referenceFailed?t('تعذر تحميل المرجع المحلي؛ أعد فتح التفاصيل للمحاولة.','Local reference could not be loaded; reopen to retry.'):t('لا يتوفر شرح تفصيلي معتمد لهذا الكود هنا.','No curated detailed explanation available here.'));
     line(t('الخطوة التالية','Next step'),t('احتفظ بنتيجة الفحص واللقطة المتاحة، وراجع بيانات المركبة وإجراءات الفحص الخاصة بها مع فني متخصص قبل تغيير أي قطعة.','Keep the scan and available freeze frame; consult vehicle-specific service information and a technician before replacing parts.'));
     loaded=!referenceFailed;
    });
   }
   if(codes.length>64)assistant.append(node('p',null,t('يعرض المساعد أول 64 كودًا؛ باقي الأكواد موجودة في نتائج الفحص.','Assistant shows the first 64 codes; all codes remain in scan results.')));
   target.replaceChildren(...(title?[title]:[]),list,details,assistant);target.hidden=false;
  }
  const chartWrap=node('section','obd-chart'),chartTitle=node('h3','obd-group-title',t('اتجاه القراءة في الجلسة','Session trend'));
  const chart=doc.createElementNS('http://www.w3.org/2000/svg','svg'),line=doc.createElementNS('http://www.w3.org/2000/svg','polyline'),series=[];
  chart.setAttribute('viewBox','0 0 300 100');chart.setAttribute('role','img');chart.setAttribute('aria-label',t('سجل قراءات الجلسة، ليس قراءة حية','Session history chart, not a live reading'));line.setAttribute('fill','none');line.setAttribute('stroke','currentColor');line.setAttribute('stroke-width','2');line.setAttribute('vector-effect','non-scaling-stroke');chart.append(line);
  const chartMetric=doc.createElement('select'),chartLabel=node('p','obd-chart-caption');chartMetric.setAttribute('aria-label',t('قراءة الرسم البياني','Chart metric'));
  chartWrap.append(chartTitle,chartMetric,chart,chartLabel);results.append(chartWrap);
  const capture=createLiveCapture(),captureBox=node('section','obd-chart'),captureTitle=node('h3','obd-group-title',t('تسجيل القراءات الحية','Live data recording')),
   captureInfo=node('p','obd-dashboard-subtitle',t('تسجيل مؤقت حتى ١٠٠٠ قراءة صالحة. بعد إيقافه، اختار حفظه على الجهاز أو تصديره. مفيش حفظ تلقائي.','Temporary capture of up to 1,000 valid samples. Stop it to save on this device or export. Nothing is saved automatically.')),
   captureStatus=node('p','obd-diagnostic-status'),captureSummary=node('p','obd-dashboard-subtitle'),captureActions=node('div','obd-advanced-tools'),captureFilter=doc.createElement('select'),
   captureStart=node('button',null,t('بدء التسجيل','Start recording')),captureStop=node('button',null,t('إيقاف التسجيل','Stop recording')),captureExport=node('button',null,t('حفظ CSV','Export CSV'));
  const captureSave=node('button',null,t('احفظ التسجيل على الجهاز','Save recording on this device'));
  const savedBox=node('details','obd-advanced'),savedTitle=node('summary',null,t('التسجيلات المحفوظة على هذا الجهاز','Recordings saved on this device'));
  const savedInfo=node('p','obd-dashboard-subtitle',t('التسجيلات مرتبطة بالمركبة النشطة فقط ولا تدخل في المزامنة أو النسخة الاحتياطية. صدّر CSV لو عايز تحتفظ بنسخة خارج الجهاز.','Recordings belong to the active vehicle and are not synced or included in backups. Export CSV to keep an external copy.'));
  const savedStatus=node('p','obd-diagnostic-status'),savedRows=node('ul','obd-readiness');
  savedStatus.setAttribute('role','status');savedBox.append(savedTitle,savedInfo,savedStatus,savedRows);
  let captureVehicle=null,savedBusy=false,savedGeneration=0;
  captureStatus.setAttribute('role','status');let captureSharing=false;const captureFormat=new Intl.NumberFormat(language(),{maximumFractionDigits:2});
  for(const b of [captureStart,captureStop,captureExport,captureSave])b.type='button';
  captureFilter.setAttribute('aria-label',t('الحساسات المراد تسجيلها','Signals to record'));
  const allSignals=node('option',null,t('كل القراءات المتاحة','All available signals'));allSignals.value='';captureFilter.append(allSignals);
  for(const pid of [...PIDS,...EXTRA]){const option=node('option',null,LABELS[pid][language()==='ar'?0:1]);option.value=pid;captureFilter.append(option)}
  captureActions.append(captureFilter,captureStart,captureStop,captureExport,captureSave);captureBox.append(captureTitle,captureInfo,captureStatus,captureActions,captureSummary,savedBox);results.append(captureBox);
  function updateCapture(){
   const state=capture.status(),locked=isDriving()||doc.hidden;
   captureBox.hidden=locked;
   captureStart.disabled=locked||!connected||!live||!sessionVehicle||state.active||captureSharing;
   captureFilter.disabled=locked||state.active||captureSharing;
   captureStop.disabled=locked||!state.active;
   captureExport.disabled=locked||state.active||!state.count||captureSharing;
   captureSave.disabled=captureExport.disabled||savedBusy||!captureVehicle||typeof root.TablohObdProfiles?.saveLiveCapture!=='function';
   if(locked&&savedBox.open)resetSavedCaptures();
   const label=state.active?t('جارٍ التسجيل','Recording'):state.reason==='limit'?t('تم بلوغ الحد؛ التسجيل متوقف','Limit reached; recording stopped'):state.count?t('تسجيل متوقف','Recording stopped'):t('لا يوجد تسجيل','No recording');
   const message=label+' · '+state.count+'/'+state.limit;if(captureStatus.textContent!==message)captureStatus.textContent=message;
   const fuel=state.active||locked?null:capture.fuelEstimate(),fmt=captureFormat;
   const summary=fuel?t('تقدير لفترات التسجيل المغطاة فقط: ','Estimate for covered recording intervals only: ')+fmt.format(fuel.coveredMs/1000)+' s · '+fmt.format(fuel.litres)+' L · '+fmt.format(fuel.distanceKm)+' km'+(fuel.litresPer100Km===null?'':' · '+fmt.format(fuel.litresPer100Km)+' L/100 km'):'';
   if(captureSummary.textContent!==summary)captureSummary.textContent=summary;
  }
  captureStart.onclick=()=>{if(captureStart.disabled||isDriving()||doc.hidden||!live||!connected)return;if(capture.status().count&&!root.confirm(t('استبدال التسجيل المؤقت الحالي؟','Replace the current temporary recording?')))return;capture.start(Date.now(),captureFilter.value||null);captureVehicle=sessionVehicle;updateCapture()};
  captureStop.onclick=()=>{if(isDriving()||doc.hidden)return;capture.stop();updateCapture()};
  captureExport.onclick=async()=>{
   if(captureExport.disabled||isDriving()||doc.hidden)return;
   captureSharing=true;updateCapture();
   try{
    const csv=capture.csv(),name='3al-tabloh-obd-live-'+new Date(capture.status().startedAt).toISOString().slice(0,10)+'.csv';
    await shareCaptureCsv(csv,name);
   }catch{announce(t('تعذر تجهيز ملف التسجيل.','Could not prepare recording file.'))}
   finally{captureSharing=false;updateCapture()}
  };

  function resetSavedCaptures(){
   savedGeneration++;savedRows.replaceChildren();savedStatus.textContent='';savedBox.open=false;
  }
  async function shareCaptureCsv(csv,name){
   const platform=root.TablohPlatform||nativeHost(root)?.TablohPlatform;
   if(nativeHost(root)){if(typeof platform?.shareObdFile!=='function')throw Error('native-share-unavailable');await platform.shareObdFile(csv,name);}
   else{const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=node('a',null);a.href=url;a.download=name;doc.body.append(a);try{a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}}
  }
  function captureNotice(error){
   return error?.message==='capture-storage-full'?t('مساحة التسجيلات المحفوظة وصلت للحد. احذف تسجيلًا تختاره بنفسك.','The recording limit is reached. Delete a recording you choose.'):
    error?.message==='active-vehicle-changed'?t('المركبة النشطة أو حالة الشاشة تغيّرت.','The active vehicle or screen state changed.'):
    t('تعذر الوصول للتسجيل المحلي.','Could not access the local recording.');
  }
  captureSave.onclick=async()=>{
   if(captureSave.disabled||doc.hidden||isDriving()||savedBusy)return;
   const profiles=root.TablohObdProfiles,vehicle=captureVehicle,mark=savedGeneration;
   const active=()=>mark===savedGeneration&&!doc.hidden&&!isDriving()&&captureVehicle===vehicle;
   savedBusy=true;updateCapture();
   try{
    const added=await profiles.saveLiveCapture(vehicle,capture.savedSnapshot(),active);
    if(active())announce(added?t('التسجيل اتحفظ على الجهاز.','Recording saved on this device.'):t('التسجيل ده محفوظ بالفعل.','This recording is already saved.'));
   }catch(error){if(active())announce(captureNotice(error))}
   finally{savedBusy=false;updateCapture();if(savedBox.open)void displaySavedCaptures()}
  };

  function savedMetricLine(metric){
   const fmt=captureFormat;
   return fmt.format(metric.min)+' – '+fmt.format(metric.max)+' '+metric.unit+' · '+t('المتوسط ','Mean ')+fmt.format(metric.mean)+' '+metric.unit+' · '+fmt.format(metric.count)+t(' قراءة',' samples');
  }
  function renderArchivedSummary(target,summary){
   target.replaceChildren();
   if(!summary){target.textContent=t('لا توجد قراءات صالحة للملخص.','No valid samples for a summary.');return}
   const list=node('dl','obd-dtc-grid');
   for(const metric of summary.metrics){
    const item=node('div','obd-dtc-item'),label=LABELS[metric.pid][language()==='ar'?0:1];
    item.append(node('dt',null,label),node('dd',null,savedMetricLine(metric)));list.append(item);
   }
   target.append(list);
   for(const [key,name] of [['zero',t('جهد وحدة التحكم عند RPM = صفر','ECU voltage near zero RPM')],['positive',t('جهد وحدة التحكم مع RPM أعلى من صفر','ECU voltage near positive RPM')]]){
    const metric=summary.voltageByRpm[key];
    if(metric)target.append(node('p',null,name+' · '+savedMetricLine({...metric,unit:'V'})));
   }
   if(summary.voltageByRpm.zero||summary.voltageByRpm.positive)target.append(node('p','obd-dashboard-subtitle',t('المقارنة من قراءات متقاربة في الوقت فقط، ومش اختبار بطارية أو دينامو.','Pairs are matched by time; this is not a battery or alternator test.')));
   const patterns=summary.patterns;
   if(patterns){
    const metric=(ar,en,value)=>target.append(node('p',null,t(ar,en)+' · '+captureFormat.format(value)));
    target.append(node('h4',null,t('أنماط السرعة في التسجيل المحفوظ','Speed patterns in saved capture')));
    metric('عينات سرعة صالحة','Valid speed samples',patterns.samples);
    metric('ثواني مغطاة','Covered seconds',patterns.coveredMs/1000);
    metric('ثواني بين قراءات منخفضة (≤2 كم/س)','Seconds between low-speed readings (≤2 km/h)',patterns.stationaryMs/1000);
    metric('ثواني بين قراءات حركة (≥5 كم/س)','Seconds between moving readings (≥5 km/h)',patterns.movingMs/1000);
    metric('ثواني انتقالية أو غير مصنفة','Transition or unclassified seconds',patterns.transitionMs/1000);
    metric('ثواني غير مغطاة بين العينات','Uncovered seconds between samples',patterns.uncoveredMs/1000);
    metric('فترات زيادة سرعة ≥2.5 م/ث²','Intervals with speed increase ≥2.5 m/s²',patterns.accelerationIntervals);
    metric('فترات انخفاض سرعة ≥2.5 م/ث²','Intervals with speed decrease ≥2.5 m/s²',patterns.decelerationIntervals);
    target.append(node('p','obd-dashboard-subtitle',t('تحليل عينات OBD المحفوظة فقط؛ التغيرات ليست إثباتًا للفرملة أو التسارع العنيف ولا تقييمًا للسائق أو الرحلة بالكامل.','Saved OBD samples only; changes do not establish harsh braking or acceleration, a driver rating, or whole-trip coverage.')));
   }
   const fuel=summary.fuel;
   if(fuel)target.append(node('p','obd-dashboard-subtitle',t('وقود تقديري لفترات مغطاة فقط: ','Estimated fuel for covered intervals only: ')+captureFormat.format(fuel.litres)+' L · '+captureFormat.format(fuel.coveredMs/1000)+' s'));
  }
  function archivedComparison(rows,vehicle,profiles,active){
   const item=node('li',null),panel=node('details','obd-details'),heading=node('summary',null,t('قارن تسجيلين محفوظين','Compare two saved recordings'));
   const before=node('select'),after=node('select'),output=node('div','obd-dashboard-subtitle'),compare=node('button',null,t('قارن القراءات','Compare readings'));
   before.setAttribute('aria-label',t('التسجيل الأقدم','Earlier recording'));after.setAttribute('aria-label',t('التسجيل الأحدث','Later recording'));output.setAttribute('role','status');compare.type='button';
   for(const row of rows)for(const select of [before,after]){
    const option=node('option',null,new Date(row.startedAt).toLocaleString(language()));
    option.value=String(row.startedAt);select.append(option);
   }
   before.value=String(rows[1].startedAt);after.value=String(rows[0].startedAt);
   const allowed=()=>active()&&panel.open;
   compare.onclick=async()=>{
    if(savedBusy||!allowed())return;
    output.replaceChildren();
    const x=Number(before.value),y=Number(after.value);
    if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||x>=y){output.textContent=t('اختار تسجيلين مختلفين، الأقدم أولًا.','Choose different recordings, earlier first.');return}
    savedBusy=true;compare.disabled=before.disabled=after.disabled=true;updateCapture();
    try{
     const [a,b]=await Promise.all([profiles.loadLiveCapture(vehicle,x,allowed),profiles.loadLiveCapture(vehicle,y,allowed)]);
     if(!allowed()||await profiles.current()!==vehicle||!allowed())return;
     const comparison=compareSavedCaptures(a,b);
     if(!comparison?.rows.length){output.textContent=t('مفيش قراءات بوحدات مشتركة للمقارنة.','No readings with matching units to compare.');return}
     const list=node('ul','obd-readiness');
     for(const row of comparison.rows){
      const name=LABELS[row.pid][language()==='ar'?0:1];
      list.append(node('li',null,name+' · '+t('الأقدم: ','Earlier: ')+savedMetricLine(row.before)+' · '+t('الأحدث: ','Later: ')+savedMetricLine(row.after)));
     }
     output.append(list,node('p',null,t('الإحصائيات تخص العينات المسجلة، مش تشخيص ولا مقارنة مؤكدة لنفس ظروف التشغيل.','Statistics describe recorded samples, not a diagnosis or proof of comparable operating conditions.')));
    }catch(error){if(allowed())output.textContent=captureNotice(error)}
    finally{savedBusy=false;compare.disabled=before.disabled=after.disabled=false;updateCapture()}
   };
   for(const select of [before,after])select.onchange=()=>output.replaceChildren();
   panel.append(heading,before,after,compare,output);item.append(panel);return item;
  }
  async function displaySavedCaptures(){
   const mark=++savedGeneration;
   const active=()=>mark===savedGeneration&&savedBox.open&&!doc.hidden&&!isDriving();
   savedRows.replaceChildren();savedStatus.textContent='';
   if(!active())return;
   savedStatus.textContent=t('جارٍ قراءة التسجيلات…','Loading recordings…');
   const profiles=root.TablohObdProfiles;
   try{
    const vehicle=await profiles.current();
    if(!active())return;
    const rows=await profiles.listLiveCaptures(vehicle,active);
    if(!active()||await profiles.current()!==vehicle||!active())return;
    savedStatus.textContent=rows.length?'':t('مفيش تسجيلات محفوظة للمركبة دي.','No saved recordings for this vehicle.');
    if(rows.length>=2)savedRows.append(archivedComparison(rows,vehicle,profiles,active));
    for(const row of rows){
     const li=node('li',null,new Date(row.startedAt).toLocaleString(language())+' · '+row.count+t(' قراءة',' samples'));
     const exportBtn=node('button',null,t('تصدير CSV','Export CSV')),remove=node('button',null,t('احذف التسجيل','Delete recording')),view=node('button',null,t('ملخص التسجيل','Recording summary'));
     const summary=node('div','obd-dashboard-subtitle');summary.setAttribute('role','status');
     for(const button of [exportBtn,remove,view])button.type='button';
     async function run(action){
      if(savedBusy||!active())return;
      savedBusy=true;updateCapture();exportBtn.disabled=remove.disabled=view.disabled=true;
      try{
       if(action==='delete'){
        await profiles.deleteLiveCapture(vehicle,row.startedAt,active);
        return true;
       }else{
        const capture=await profiles.loadLiveCapture(vehicle,row.startedAt,active);
        if(active()&&await profiles.current()===vehicle&&active()){
         if(action==='view')renderArchivedSummary(summary,savedCaptureSummary(capture));
         else await shareCaptureCsv(profiles.liveCaptureCsv(capture),'3al-tabloh-obd-live-'+new Date(row.startedAt).toISOString().slice(0,10)+'.csv');
        }
       }
      }catch(error){if(active())savedStatus.textContent=captureNotice(error);return false}
      finally{savedBusy=false;updateCapture();exportBtn.disabled=remove.disabled=view.disabled=false}
     }
     exportBtn.onclick=()=>void run('export');
     remove.onclick=async()=>{
      if(savedBusy||!active()||!root.confirm(t('تحذف التسجيل ده من الجهاز؟','Delete this recording from this device?')))return;
      if(await run('delete')&&active())void displaySavedCaptures();
     };
     view.onclick=()=>void run('view');li.append(view,exportBtn,remove,summary);savedRows.append(li);
    }
   }catch(error){if(active())savedStatus.textContent=captureNotice(error)}
  }
  savedBox.addEventListener('toggle',()=>{if(savedBox.open)void displaySavedCaptures();else{savedGeneration++;savedRows.replaceChildren();savedStatus.textContent=''}});
  function updateChartMetrics(){
   const old=chartMetric.value;
   const usable=[...PIDS.filter(pid=>!supportedSet||supportedSet.has(pid)),...advertisedOptionalPids(advertisedSet)];
   chartMetric.replaceChildren();
   for(const pid of usable){const option=doc.createElement('option');option.value=pid;option.textContent=LABELS[pid][language()==='ar'?0:1];chartMetric.append(option)}
   chartMetric.value=usable.includes(old)?old:usable.includes('0D')?'0D':usable[0]||'';
   chartMetric.disabled=!usable.length;if(old!==chartMetric.value)resetChart();
  }
  const resetChart=()=>{series.length=0;lastChartStamp=null;line.setAttribute('points','');chartLabel.textContent=t('بانتظار قياسات حديثة','Waiting for fresh samples')};
  chartMetric.onchange=resetChart;updateChartMetrics();resetChart();
  const overviewPanel=el('obd-overview-live'),overviewToggle=el('obd-overview-toggle');
  const quickReadings=new Map(Array.from(doc.querySelectorAll('[data-summary-pid]'),node=>[node.dataset.summaryPid,node]));
  if(overviewToggle)overviewToggle.onclick=()=>liveButton?.click();
  const render=(incoming=[])=>{
   if(connected&&live&&!doc.hidden)capture.add(incoming);updateCapture();
   for(const row of incoming||[]){samples.set(row.pid,row);if(connected&&Number.isFinite(row.reading?.value))observedPids.add(row.pid);}
   publishCapabilities();renderHealth();
   const now=Date.now(),rows=[];renderPowertrain(now);let liveCount=0;
   for(const [pid,{card,value,quality}] of cards){
    const row=samples.get(pid),state=readingState(row,supportedSet?supportedSet.has(pid):null,connected,now);
    card.dataset.quality=state;
    card.hidden=!PIDS.includes(pid)&&!advertisedSet.has(pid);
    if(state==='live'&&!card.hidden)liveCount++;
    const display=state==='live'?row.reading.value+' '+row.reading.unit:'—';
    if(value.textContent!==display)value.textContent=display;
    const label=stateText[state][language()==='ar'?0:1];
    if(quality.textContent!==label)quality.textContent=label;
    const quick=quickReadings.get(pid);if(quick)quick.textContent=state==='live'?display:label;
    if(row)rows.push(state==='live'?row:{...row,reading:null});
   }
   sensorHint.hidden=advertisedSet.size>0;
   coverage.hidden=!connected;
   const discovered=advertisedSet.size?t(' · معلنة من الوحدة: ',' · Advertised by ECU: ')+advertisedSet.size:'';
   const summaryText=t('قراءات حديثة: ','Fresh readings: ')+liveCount+discovered;
   if(coverage.textContent!==summaryText)coverage.textContent=summaryText;
   root.dispatchEvent?.(new CustomEvent('tabloh-obd-readings',{detail:{rows,connected,live,vehicleId:sessionVehicle}}));
   clearTimeout(freshness);const expiries=rows.filter(row=>row.reading).map(row=>row.timestamp+FRESH_MS);
   if(expiries.length)freshness=setTimeout(render,Math.max(1,Math.min(...expiries)-now+1));
   const speed=rows.find(x=>x.pid==='0D'),rpm=rows.find(x=>x.pid==='0C')?.reading?.value;
   const chartRow=rows.find(x=>x.pid===chartMetric.value),sample=chartRow?.reading;
   if(Number.isFinite(sample?.value)&&lastChartStamp!==chartRow.timestamp){
    lastChartStamp=chartRow.timestamp;series.push(sample.value);if(series.length>60)series.shift();
    const {count,min,max,mean}=liveSeriesStats(series),range=Math.max(1,max-min);
    line.setAttribute('points',series.map((v,i)=>(i*300/Math.max(1,series.length-1)).toFixed(2)+','+(100-(v-min)*100/range).toFixed(2)).join(' '));
    const format=new Intl.NumberFormat(language(),{maximumFractionDigits:2});
    chartLabel.textContent=t('آخر ','Last ')+count+t(' قراءة · الأدنى ',' samples · Min ')+format.format(min)+t(' · الأعلى ',' · Max ')+format.format(max)+t(' · المتوسط ',' · Mean ')+format.format(mean)+' '+sample.unit;
   }
   root.dispatchEvent?.(new CustomEvent('tabloh-speed-reading',{detail:{source:'obd',kmh:speed?.reading?.value??null,timestamp:speed?.timestamp??0}}));
   const summary=el('obdSummary');if(summary)summary.textContent=t('سرعة OBD: ','OBD speed: ')+(Number.isFinite(speed?.reading?.value)?speed.reading.value+' km/h':'—')+' · RPM: '+(Number.isFinite(rpm)?rpm:'—');
  };
  const clearDevices=()=>{
   devices.replaceChildren();const empty=doc.createElement('option');empty.value='';
   empty.textContent=t('ابحث أولًا واختر جهازًا','Discover and select an adapter');devices.append(empty);
  };
  const controls=()=>{
   const kind=mode.value,enabled=available(root,kind),onWifi=kind==='wifi';
   wifi.hidden=!onWifi;other.hidden=false;el('obdBaudLabel').hidden=kind!=='usb';
   mode.disabled=busy||connected||closing;
   scan.disabled=busy||connected||closing||!enabled;connect.disabled=busy||connected||closing||!enabled;
   const locked=isDriving();updateCapture();
   powertrainPanels.hidden=locked;
   if(locked)for(const {fold} of powertrainViews.values())fold.open=false;
   detectButton.disabled=diagnosticButton.disabled=!connected||busy||live||closing||locked;
   probeModesButton.disabled=detectButton.disabled;
   const monitorReady=connected&&sessionProtocol?.can&&!!extendedModes.mode06?.ids.length;
   monitorSelect.hidden=monitorRead.hidden=!monitorReady;monitorSelect.disabled=monitorRead.disabled=!monitorReady||detectButton.disabled||doc.hidden;
   if(!monitorReady||locked||doc.hidden){monitorResults.replaceChildren();monitorResults.hidden=true;}
   healthAction.disabled=diagnosticButton.disabled;
   adapterTestButton.disabled=detectButton.disabled||doc.hidden;
   if(locked||doc.hidden||!connected){if(adapterTestRun)adapterTestRun.cancelled=true;adapterTestResult.hidden=true;adapterTestResult.textContent='';}
   vinButton.hidden=!connected||!extendedModes.mode09?.ids.includes('02');
   vinButton.disabled=vinButton.hidden||detectButton.disabled;
   if(locked||doc.hidden||vinButton.hidden)hideVin();
   saveReport.disabled=!latestInspection||!sessionVehicle||detectButton.disabled||inspectionBusy;
   rawRead.disabled=detectButton.disabled||!rawPid.options.length;rawPid.disabled=rawRead.disabled;
   el('obdWifi').classList.toggle('obd-driving',locked);
   connection.dataset.connection=connected?'connected':busy?'busy':'off';
   connection.textContent=TRANSPORT_NAMES[kind]+' · '+(connected?(live?t('بث حي','Live'):t('متصل','Connected')):busy?t('جارٍ العمل','Working'):t('غير متصل','Disconnected'));
   if(locked){scan.disabled=true;connect.disabled=true;mode.disabled=true;}
   read.disabled=!connected||busy||live;
   if(liveButton){liveButton.disabled=!connected||(!live&&busy);liveButton.textContent=live?t('إيقاف القراءات الحية','Stop live readings'):t('قراءات حية','Live readings');}disconnect.disabled=!connected&&!busy;
   if(overviewPanel)overviewPanel.hidden=!connected;
   if(overviewToggle&&liveButton){overviewToggle.disabled=liveButton.disabled;overviewToggle.textContent=liveButton.textContent}
   devices.disabled=busy||connected;baud.disabled=busy||connected;
   el('obdHost').disabled=busy||connected;el('obdPort').disabled=busy||connected;
  };
  const use=kind=>{const host=nativeHost(root);return available(root,kind)?host.Capacitor.registerPlugin(TRANSPORTS[kind]):null};
  // An internal document change can retain the native socket in the same WebView.
  // Android's plugin lifecycle still disconnects when its Activity actually pauses.
  const handoffKey='3at:obd:handoff';
  let internalDestination=null;
  const topView=(()=>{try{return root.top.location.origin===root.location.origin?root.top:root}catch{return root}})();
  function prepareHandoff(event){
   internalDestination=null;
   if(!connected||event.destination.sameDocument||!root.navigator?.locks)return;
   const to=new URL(event.destination.url);
   if(to.origin!==root.location.origin||!(/\/(cockpit|diagnostics)\/index\.html$/.test(to.pathname)||
      (/\/index\.html$/.test(to.pathname)&&to.hash==='#/module/diagnostics')))return;
   internalDestination=to.href;
   event.signal?.addEventListener('abort',()=>{if(internalDestination===to.href)internalDestination=null},{once:true});
  }
  topView.navigation?.addEventListener('navigate',prepareHandoff);
  function leavingScreen(){
   capture.stop('hidden');updateCapture();
   if(!plugin&&!busy)return;
   if(internalDestination&&connected&&sessionVehicle&&!inspectionBusy&&/^[a-f0-9]{64}$/.test(sessionAdapterKey||'')){
    try{
     root.sessionStorage.setItem(handoffKey,JSON.stringify({destination:internalDestination,vehicle:sessionVehicle,
      transport:sessionTransport,key:sessionAdapterKey,live,at:Date.now()}));
     void close(undefined,true);return;
    }catch{/* If storage is unavailable, release the native transport normally. */}
   }
   void close(t('فصل تلقائي عند إخفاء التطبيق.','Disconnected when hidden.'));
  }
  async function resumeHandoff(){
   let saved;
   try{
    saved=JSON.parse(root.sessionStorage.getItem(handoffKey));
    if(!saved||saved.destination!==topView.location.href)return;
    root.sessionStorage.removeItem(handoffKey);
   }catch{return}
   const adapter=Object.hasOwn(TRANSPORTS,saved.transport)&&use(saved.transport);
   if(!adapter||busy||connected||closing)return;
   const mark=++token;busy=true;controls();
   try{
    if(!await claimAdapter(mark)||mark!==token)return;
    plugin=adapter;
    if(!(await adapter.connectionStatus()).connected||mark!==token)return;
    const vehicle=await root.TablohObdProfiles.current(),age=Date.now()-saved.at;
    if(mark!==token)return;
    if(!Number.isFinite(age)||age<0||age>15000||doc.hidden||vehicle!==saved.vehicle){await close();return}
    const bindingOK=await verifyHandoffBinding(saved,vehicle,root.TablohObdProfiles,root.TablohIntelligenceCore);
    if(mark!==token)return;
    if(!bindingOK||doc.hidden||(await adapter.connectionStatus())?.connected!==true||mark!==token){if(mark===token)await close(t('تعذر تأكيد الجلسة السابقة؛ اتصل يدويًا.','Previous session could not be verified; connect manually.'));return}
    sessionVehicle=saved.vehicle;mode.value=sessionTransport=saved.transport;sessionAdapterKey=saved.key;
    connected=true;busy=false;render(null);controls();
    announce(t('تم استكمال جلسة المحوّل.','Adapter session resumed.'));
    if(saved.live===true&&liveButton&&!doc.hidden)liveButton.click();
   }catch{if(mark===token)await close()}
   finally{if(mark===token&&!connected){plugin=null;busy=false;releaseClaim();controls()}}
  }
  async function close(message,retainingNative=false){
   if(closing)return;closing=true;sessionTransport=null;sessionAdapterKey=null;capabilityReport=null;healthScanAt=null;healthScanning=false;extendedModes={};sessionProtocol=null;monitorSelect.replaceChildren();monitorResults.replaceChildren();monitorResults.hidden=true;observedPids.clear();hideVin();rawPid.replaceChildren();supportedSet=null;advertisedSet=new Set();latestInspection=null;samples.clear();extraCursor=0;liveSchedule.cursor=0;advancedResults.hidden=true;advancedResults.textContent='';advancedStatus.textContent='';updateChartMetrics();resetChart();stopLive();token++;const old=plugin;plugin=null;connected=false;busy=false;
   render(null);controls();
   try{if(!retainingNative)await old?.disconnect?.()}catch{}
   finally{releaseClaim();closing=false;controls()}
   if(message)announce(message);
  }
  const idle=()=>announce(available(root,mode.value)?
    t('الوحدة جاهزة للاتصال اليدوي. لا توجد قياسات حية.','Ready for manual connection. No live data.') :
    t('الوسيلة غير مدعومة في هذه النسخة.','Transport unavailable in this build.'));
  function cancelPendingRetry(){clearTimeout(retryTimer);retryCount=0;retrying=false;profileGeneration++}
  mode.addEventListener('change',()=>{cancelPendingRetry();if(busy||connected){void close();return}clearDevices();controls();idle()});
  for(const field of [devices,el('obdHost'),el('obdPort'),baud,reconnect])field.addEventListener('input',cancelPendingRetry);
  scan.addEventListener('click',async()=>{
   const kind=mode.value;if(busy||connected||closing||isDriving())return;cancelPendingRetry();
   const adapter=use(kind);if(!adapter)return idle();
   const mark=++token;busy=true;clearDevices();controls();
   announce(t('البحث عن أجهزة OBD…','Discovering OBD devices…'));
   try {
    if(!await claimAdapter(mark)){if(mark===token)announce(t('المحوّل قيد الاستخدام في شاشة أخرى.','Adapter in use on another screen.'));return}
    if(mark!==token)return;
    plugin=adapter;
    const result=kind==='wifi'?await adapter.discover():kind==='ble'?await adapter.scan():await adapter.listDevices({transport:kind});
    if(mark!==token)return;
    const ids=new Set();
    for(const item of Array.isArray(result?.devices)?result.devices:[]){
     if(typeof item?.id!=='string'||!item.id||ids.has(item.id))continue;
     ids.add(item.id);const option=doc.createElement('option');option.value=item.id;
     option.textContent=String(item.name||'OBD adapter').slice(0,70)+' · '+item.id;if(kind==='wifi'&&root.TablohObdWifiPreview.validHost(item.host)&&root.TablohObdWifiPreview.validPort(item.port)){option.dataset.host=item.host;option.dataset.port=String(item.port)}devices.append(option);
    }
    if(ids.size===1){devices.selectedIndex=1;devices.dispatchEvent(new Event('change'))}
    announce(ids.size?t('اختر الجهاز واضغط اتصال.','Select adapter and connect.'):
     kind==='wifi'?t('لم يظهر محول يعلن mDNS ELM327. أدخل العنوان والمنفذ يدويًا؛ كثير من المحولات لا تعلن خدمة اكتشاف.','No mDNS ELM327 advertiser found. Enter host/port manually; many adapters do not advertise discovery.'):t('لم يُعثر على أجهزة؛ راجع الصلاحيات والاقتران وOTG.','No adapters found; check permission, pairing and OTG.'));
   }catch{if(mark===token)announce(t('تعذر البحث أو رُفضت الصلاحية.','Discovery failed or permission denied.'))}
   finally{if(mark===token){busy=false;if(!connected){plugin=null;releaseClaim()}controls()}}
  });
  devices.addEventListener('change',()=>{if(mode.value!=='wifi')return;const option=devices.selectedOptions?.[0];if(option?.dataset.host){el('obdHost').value=option.dataset.host;el('obdPort').value=option.dataset.port}});
  connect.addEventListener('click',async()=>{
   const automatic=retrying;retrying=false;if(!automatic){retryCount=0;clearTimeout(retryTimer)}
   profileGeneration++;
   if(busy||connected||closing||isDriving())return;
   const kind=mode.value,adapter=use(kind);if(!adapter)return idle();
   if(automatic&&!['classic','ble'].includes(kind))return;
   let opts;
   try{opts=options(kind,{
    host:el('obdHost').value.trim(),port:Number(el('obdPort').value),id:devices.value,baud:Number(baud.value)
   })}catch{announce(t('اختر محولًا أو عنوانًا صحيحًا.','Select a valid adapter or address.'));return}
   busy=true;const mark=++token;controls();
   announce(t('جارٍ الاتصال… احتفظ بالسيارة متوقفة.','Connecting… Keep vehicle parked.'));
   try{
    const vehicle=await root.TablohObdProfiles.current();
    if(mark!==token)return;
    if(doc.hidden||isDriving()){await close();return;}
    if(automatic){
     const at=Date.now();let candidate;
     try{candidate=root.TablohIntelligenceCore?.recognizeVehicle(await root.TablohObdProfiles.adapterBindings(),{kind,id:opts.id,connected:true,at})}catch{}
     if(mark!==token)return;
     if(candidate?.state!=='candidate'||candidate.vehicleId!==vehicle||doc.hidden||isDriving()){cancelPendingRetry();await close(t('أعد الاتصال يدويًا بعد مراجعة ربط المركبة.','Reconnect manually after reviewing the vehicle binding.'));return}
    }
    if(!await claimAdapter(mark)){
     if(mark===token){busy=false;controls();announce(t('المحوّل قيد الاستخدام في شاشة أخرى.','Adapter in use on another screen.'))}
     return;
    }
    if(mark!==token)return;
    plugin=adapter;sessionVehicle=vehicle;
    const r=await adapter.connect(opts);
    if(mark!==token){await adapter.disconnect();return}
    if(r?.connected!==true)throw Error('failed');
    let key=null;try{key=await root.TablohObdProfiles.adapterFingerprint?.(kind,opts)||null}catch{}
    if(mark!==token){await adapter.disconnect();return}
    if(doc.hidden||isDriving()){await close();return;}
    // Evaluate the existing per-vehicle binding after actual connection, before any read/profile write.
    // A matching address is only a candidate; it never identifies the physical car or changes Garage.
    let preserveProfile=false;
    if(['classic','ble'].includes(kind)){
     const observedAt=Date.now();
     let recognition;
     try{recognition=root.TablohIntelligenceCore.recognizeVehicle(await root.TablohObdProfiles.adapterBindings(),{kind,id:opts.id,connected:true,at:observedAt})}
     catch{recognition={state:'unknown',reason:'bindings-unavailable'}}
     if(mark!==token)return;
     if(doc.hidden||isDriving()||await root.TablohObdProfiles.current()!==vehicle||mark!==token){if(mark===token)await close();return}
     if(automatic&&(recognition.state!=='candidate'||recognition.vehicleId!==vehicle)||recognition.state==='ambiguous'||recognition.state==='candidate'&&recognition.vehicleId!==vehicle||recognition.state==='unknown'&&recognition.reason!=='no-binding'){
      preserveProfile=true;
      if(automatic||!root.confirm(t('لم يتم تأكيد تطابق المحوّل مع المركبة المختارة. لو متأكد إنك اخترت المركبة الصحيحة، يمكنك الاتصال دون تغيير الربط المحفوظ. متابعة؟','Adapter binding does not verify the selected vehicle. If you have confirmed the correct vehicle, connect without changing saved bindings. Continue?'))){
       cancelPendingRetry();await close(t('تم إلغاء الاتصال؛ راجع اختيار المركبة والمحوّل.','Connection cancelled; review vehicle and adapter selection.'));return;
      }
     }
     if(doc.hidden||isDriving()||mark!==token){if(mark===token)await close();return}
    }
    if(await root.TablohObdProfiles.current()!==vehicle||doc.hidden||isDriving()||mark!==token){if(mark===token)await close();return}
    sessionAdapterKey=key;sessionTransport=kind;connected=true;busy=false;render(null);controls();
    if(!preserveProfile)void root.TablohObdProfiles.write(sessionVehicle,{kind,...opts,id:devices.value,host:el('obdHost').value,port:el('obdPort').value,baud:baud.value,label:devices.selectedOptions?.[0]?.textContent||'',reconnect:reconnect.checked}).catch(()=>announce(t('متصل، لكن تعذر حفظ المحول للمركبة.','Connected, but adapter profile could not be saved.')));
    announce(t('متصل بالمحول. اضغط قراءة مرة واحدة.','Connected. Press Read once.'));
   }catch{if(mark===token)void close(t('فشل الاتصال؛ راجع الجهاز والصلاحيات.','Connection failed; check adapter and permissions.')).then(scheduleReconnect)}
  });
  async function readOnce(){
   if(!plugin||!connected||busy)return;
   const adapter=plugin,mark=++token,startedLive=live;busy=true;controls();
   const cycleStarted=performance.now();
   announce(t('قراءة القياسات للعرض فقط…','Requesting read-only measurements…'));
   try{
    const rows=await snapshot(adapter,root.TablohObdReadOnly,()=>mark===token,supportedSet,partial=>{if(mark===token)render(partial)},startedLive,startedLive?liveSchedule:null);
    if(mark!==token)return;
    render(rows);
    const optional=advertisedOptionalPids(advertisedSet);
    for(let i=0;i<optional.length&&allowOptionalRead({startedLive,live,driving:isDriving(),hidden:doc.hidden,attempted:i,elapsedMs:performance.now()-cycleStarted});i++){
     const pid=optional[extraCursor++%optional.length];
     const raw=await diagnostic(root.TablohObdReadOnly.command(pid)),reading=root.TablohObdReadOnly.decode(pid,raw);
     if(mark!==token)return;
     render([{pid,reading,timestamp:Date.now()}]);
    }
    announce(live?t('قراءات حية؛ — تعني غير متاح.','Live readings; — means unavailable.'):t('قراءة واحدة؛ — تعني غير متاح.','Single snapshot; — means unavailable.'));
   }catch{if(mark===token)void close(t('تعذرت القراءة؛ تم الفصل.','Read failed; disconnected.')).then(scheduleReconnect)}
   finally{if(mark===token){busy=false;controls()}}
  }
  read.addEventListener('click',()=>void readOnce());
  async function tick(){if(!live||!connected||doc.hidden)return;await readOnce();if(live&&connected&&!doc.hidden)timer=setTimeout(tick,2000);}
  liveButton?.addEventListener('click',()=>{if(live){stopLive();controls();return;}if(!connected||busy||doc.hidden)return;live=true;controls();void tick();});
  disconnect.addEventListener('click',()=>{clearTimeout(retryTimer);sessionVehicle=null;void close(t('تم فصل الاتصال.','Disconnected.'))});
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)leavingScreen()});
  root.addEventListener?.('pagehide',()=>{clearTimeout(freshness);topView.navigation?.removeEventListener('navigate',prepareHandoff);leavingScreen()});
  root.addEventListener?.('pageshow',event=>{
   if(!event.persisted)return;
   internalDestination=null;topView.navigation?.addEventListener('navigate',prepareHandoff);
   void loadProfile().then(resumeHandoff);
  });
  root.addEventListener('tabloh-speed',event=>{
   const kmh=event.detail?.kmh;if(!Number.isFinite(kmh))return;
   const next=kmh>=10?true:kmh<=2?false:moving;
   if(next!==moving){moving=next;controls()}
  });
  if(root.MutationObserver&&doc.body)new root.MutationObserver(controls).observe(doc.body,{attributes:true,attributeFilter:['data-driving-safety']});
  render(null);clearDevices();controls();idle();void loadProfile().then(resumeHandoff);
  root.addEventListener('tabloh-obd-view-leave',()=>{
   cancelPendingRetry();controls();
   const done=()=>root.dispatchEvent(new Event('tabloh-obd-view-overview'));
   if(busy)void close().finally(done);
   else done();
  });
  root.addEventListener('pagehide',()=>clearTimeout(retryTimer));
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)clearTimeout(retryTimer)});
 }
 const api=Object.freeze({savedCaptureSummary,drivingPatternEvidence,compareSavedCaptures,verifyHandoffBinding,TRANSPORTS,PIDS,EXTRA,available,options,snapshot,livePollPlan,allowOptionalRead,advertisedOptionalPids,selfTest,adapterPrecheck,adapterStabilityCheck,readingState,capabilitySnapshot,vehicleHealthSnapshot,powertrainEvidence,liveSeriesStats,recordedFuelEstimate,createLiveCapture,diagnosticAssistantEvidence,probeExtendedModes,scanDiagnostics,init});
 root.TablohObdTransports=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',()=>{
  if(document.documentElement.hasAttribute('data-managed-cockpit-blocked'))return;
  // An active, verified cross-screen handoff keeps the existing resume path.
  let handoff=false;try{
   const value=JSON.parse(root.sessionStorage?.getItem('3at:obd:handoff')||'null');
   handoff=value?.destination===root.location.href&&Date.now()-value.at>=0&&Date.now()-value.at<15000;
  }catch{}
  if(document.body.dataset.runtime!=='autohome'||handoff||!root.TablohSurfaceStartup){init();return}
  root.TablohSurfaceStartup.mountOnDemand({panel:document.getElementById('obdWifi'),start:init});
 });
})(typeof globalThis!=='undefined'?globalThis:this);
