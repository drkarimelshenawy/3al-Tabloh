'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),obd=require('../cockpit/obd-transports.js');
const clock=(start=0)=>{let t=start;return {now:()=>t,advance:ms=>{t+=ms}}};
const decoder={supported:raw=>/^41 00/.test(String(raw))?['0C','0D']:null};
const NOW=1700000000000;
const mode01=(pid,value,unit,age=0,source='obd-mode01-response')=>({pid,reading:{pid,value,unit,source},timestamp:NOW-age});

test('live poll plan keeps speed, rpm and coolant first and rotates only the rest',()=>{
 assert.deepEqual(obd.livePollPlan(null,0),{priority:['0D','0C','05'],secondary:['0F','11','2F','42']});
 assert.deepEqual(obd.livePollPlan(null,1).secondary,['11','2F','42','0F']);
 assert.deepEqual(obd.livePollPlan(null,3).secondary,['42','0F','11','2F']);
 assert.deepEqual(obd.livePollPlan(null,4).secondary,['0F','11','2F','42'],'the cursor wraps at the length of the rotating list');
 assert.deepEqual(obd.livePollPlan(null,3).priority,['0D','0C','05'],'rotation never reorders the priority reads');
});

test('live poll plan only schedules PIDs the vehicle actually advertises',()=>{
 assert.deepEqual(obd.livePollPlan(new Set(['0C','0D','42']),0),{priority:['0D','0C'],secondary:['42']});
 assert.deepEqual(obd.livePollPlan(new Set(),0),{priority:[],secondary:[]},'a vehicle that advertises nothing gets an empty plan, not a guessed one');
 assert.deepEqual(obd.livePollPlan(new Set(['0F','2F']),1),{priority:[],secondary:['2F','0F']},'the cursor rotates within the filtered list');
});

test('live poll plan treats a broken cursor as the start of the rotation',()=>{
 for(const cursor of [-1,1.5,NaN,Infinity,'2',null,undefined]){
  assert.deepEqual(obd.livePollPlan(null,cursor).secondary,['0F','11','2F','42'],'cursor '+String(cursor));
 }
});

test('adapter precheck never touches the adapter when the screen is not active',async()=>{
 let calls=0;
 const result=await obd.adapterPrecheck(async()=>{calls++;return {connected:true}},async()=>{calls++;return '41 00'},decoder,()=>false,clock().now);
 assert.deepEqual(result,{state:'cancelled'});
 assert.equal(calls,0);
});

test('adapter precheck reports an unusable link instead of inventing a reading',async()=>{
 const run=(checkConnection,readDiagnostic)=>obd.adapterPrecheck(checkConnection,readDiagnostic,decoder,()=>true,clock().now);
 assert.deepEqual(await run(async()=>{throw Error('no-lock')},async()=>'41 00'),{state:'link-unknown'});
 assert.deepEqual(await run(async()=>({connected:false}),async()=>'41 00'),{state:'disconnected'});
 assert.deepEqual(await run(async()=>({}),async()=>'41 00'),{state:'link-unknown'});
 assert.deepEqual(await run(async()=>({connected:true}),async()=>{throw Error('timeout')}),{state:'request-failed'});
});

test('adapter precheck times one approved Mode 01 request with the injected clock',async()=>{
 const c=clock(100);
 const result=await obd.adapterPrecheck(async()=>({connected:true}),async command=>{assert.equal(command,'0100');c.advance(40);return '41 00 98 3A 80 01'},decoder,()=>true,c.now);
 assert.deepEqual(result,{state:'ecu-responded',elapsedMs:40});
});

test('adapter precheck refuses to call a reply verified when the decoder cannot read it',async()=>{
 const result=await obd.adapterPrecheck(async()=>({connected:true}),async()=>'NO DATA',{supported:()=>null},()=>true,clock().now);
 assert.deepEqual(result,{state:'ecu-unverified',elapsedMs:0});
 const backwards=await obd.adapterPrecheck(async()=>({connected:true}),async()=>'41 00',decoder,()=>true,(()=>{const t=[500,400];let i=0;return ()=>t[Math.min(i++,1)]})());
 assert.deepEqual(backwards,{state:'ecu-responded',elapsedMs:null},'a clock that ran backwards cannot report a duration');
});

test('adapter precheck discards a reply that arrived after the screen closed',async()=>{
 let active=true;
 const result=await obd.adapterPrecheck(async()=>({connected:true}),async()=>{active=false;return '41 00'},decoder,()=>active,clock().now);
 assert.deepEqual(result,{state:'cancelled'});
});

test('adapter stability check runs three serial reads and averages the verified timings',async()=>{
 const c=clock(1000);let inFlight=0,peak=0,reads=0;
 const checkConnection=async()=>{inFlight++;peak=Math.max(peak,inFlight);await new Promise(resolve=>setImmediate(resolve));inFlight--;return {connected:true}};
 const read=async()=>{reads++;c.advance(30);return '41 00'};
 const result=await obd.adapterStabilityCheck(checkConnection,read,decoder,()=>true,c.now);
 assert.equal(reads,3);
 assert.equal(peak,1,'the adapter is leased for one request at a time');
 assert.deepEqual(result,{state:'ecu-responded',attempted:3,verified:3,failed:0,elapsedMs:30});
});

test('adapter stability check separates a partial result from a verified one',async()=>{
 const c=clock();let reads=0;
 const result=await obd.adapterStabilityCheck(async()=>({connected:true}),async()=>{reads++;if(reads===2)throw Error('timeout');return '41 00'},decoder,()=>true,c.now);
 assert.deepEqual(result,{state:'ecu-partial',attempted:3,verified:2,failed:1,elapsedMs:0});
});

test('adapter stability check stops at the first lost link instead of retrying blindly',async()=>{
 let links=0;
 const result=await obd.adapterStabilityCheck(async()=>{links++;return {connected:links<2}},async()=>'41 00',decoder,()=>true,clock().now);
 assert.equal(links,2);
 assert.deepEqual(result,{state:'disconnected',attempted:1,verified:1});
});

test('adapter stability check reports cancellation without a verdict',async()=>{
 assert.deepEqual(await obd.adapterStabilityCheck(async()=>({connected:true}),async()=>'41 00',decoder,()=>false,clock().now),{state:'cancelled'});
 let active=true;
 const stopping=await obd.adapterStabilityCheck(async()=>({connected:true}),async()=>{active=false;return '41 00'},decoder,()=>active,clock().now);
 assert.deepEqual(stopping,{state:'cancelled'},'a check cancelled after its first reply reports nothing');
});

test('capability snapshot records nothing while the adapter is not connected',()=>{
 const snapshot=obd.capabilitySnapshot({vehicleId:'car-1',transport:'wifi',connected:false,advertised:['0C','0D'],observed:['0C'],pidDiscoveryComplete:true,report:{readiness:{mil:true}},observedAt:NOW});
 assert.equal(snapshot.version,1);
 assert.equal(snapshot.scope,'standard-obd-ii');
 assert.equal(snapshot.connected,false);
 assert.equal(snapshot.vehicleId,null);
 assert.equal(snapshot.adapter,null);
 assert.equal(snapshot.transport,null);
 assert.equal(snapshot.mil,null);
 assert.equal(snapshot.storedDtcCount,null);
 assert.equal(snapshot.observedAt,null);
 assert.equal(snapshot.pidDiscoveryComplete,false);
 assert.deepEqual(snapshot.supportedPids,[]);
 assert.deepEqual(snapshot.observedPids,[]);
 assert.deepEqual(snapshot.states,{mode01:'unknown',readiness:'unknown',storedCodes:'unknown',pendingCodes:'unknown',permanentCodes:'unknown',freezeFrame:'unknown',mode05:'unknown',mode06:'unknown',mode09:'unknown',clearCodes:'disabled'});
});

test('capability snapshot refuses a connection it cannot name',()=>{
 assert.equal(obd.capabilitySnapshot({vehicleId:'car-1',transport:'obd',connected:true}).connected,false);
 assert.equal(obd.capabilitySnapshot({vehicleId:'',transport:'wifi',connected:true}).connected,false);
 assert.equal(obd.capabilitySnapshot({transport:'wifi',connected:true}).connected,false);
});

test('capability snapshot separates advertised support from observed evidence',()=>{
 const snapshot=obd.capabilitySnapshot({vehicleId:'car-1',transport:'ble',connected:true,
  advertised:['0D','0C','0D','zz',12],observed:['0C'],protocol:'ISO 15765-4 CAN 11/500',observedAt:NOW,
  report:{readiness:{mil:false,monitors:[]},storedDtc:['P0300'],pendingDtc:[],permanentDtc:null,freezeFrame:{'05':{value:83,unit:'°C'}}},
  extraModes:{mode06:{ids:['01']},mode09:{ids:[]}}});
 assert.equal(snapshot.connected,true);
 assert.equal(snapshot.vehicleId,'car-1');
 assert.equal(snapshot.adapter,'ELM327-compatible');
 assert.equal(snapshot.transport,'ble');
 assert.equal(snapshot.protocol,'ISO 15765-4 CAN 11/500');
 assert.equal(snapshot.observedAt,NOW);
 assert.deepEqual(snapshot.supportedPids,['0C','0D'],'only two-hex PIDs survive and duplicates collapse');
 assert.deepEqual(snapshot.observedPids,['0C']);
 assert.equal(snapshot.mil,false);
 assert.equal(snapshot.storedDtcCount,1);
 assert.equal(snapshot.states.mode01,'supported');
 assert.equal(snapshot.states.readiness,'supported');
 assert.equal(snapshot.states.storedCodes,'supported');
 assert.equal(snapshot.states.pendingCodes,'supported','an empty list is evidence that the mode answered');
 assert.equal(snapshot.states.permanentCodes,'unknown','a mode that never answered is unknown, not supported');
 assert.equal(snapshot.states.freezeFrame,'supported');
 assert.equal(snapshot.states.mode06,'supported');
 assert.equal(snapshot.states.mode09,'unknown');
 assert.equal(snapshot.states.mode05,'unknown');
 assert.equal(snapshot.states.clearCodes,'disabled','connection evidence never grants permission to change ECU state');
});

test('capability snapshot refuses to claim a clean MIL from partial readiness',()=>{
 assert.equal(obd.capabilitySnapshot({vehicleId:'car-1',transport:'usb',connected:true,report:{readiness:{mil:false,partial:true}}}).mil,null);
 assert.equal(obd.capabilitySnapshot({vehicleId:'car-1',transport:'usb',connected:true,report:{readiness:{mil:true,partial:true}}}).mil,true,'a reported fault is still a fault when the rest of the reply was partial');
});

test('capability snapshot caps a reported code count instead of trusting the list length',()=>{
 const many=Array.from({length:1200},(_,index)=>'P0'+String(100+index).slice(-3));
 assert.equal(obd.capabilitySnapshot({vehicleId:'car-1',transport:'wifi',connected:true,report:{storedDtc:many}}).storedDtcCount,999);
});

test('vehicle health stays disconnected without inventing a status',()=>{
 const health=obd.vehicleHealthSnapshot({connected:false,report:{storedDtc:[]},now:NOW});
 assert.equal(health.status,'disconnected');
 assert.equal(health.mil,null);
 assert.deepEqual(health.scan,[]);
 assert.equal(health.scanAt,null);
 assert.equal(health.readings.length,6);
 assert.ok(health.readings.every(row=>row.state==='disconnected'&&row.value===null));
});

test('vehicle health reports scanning instead of the previous scan while a scan runs',()=>{
 const health=obd.vehicleHealthSnapshot({connected:true,scanning:true,report:{storedDtc:['P0300']},scanAt:NOW,now:NOW});
 assert.equal(health.status,'scanning');
 assert.equal(health.mil,null);
 assert.deepEqual(health.scan,[]);
 assert.equal(health.scanAt,null);
});

test('vehicle health calls a clean scan no-codes-observed only when every mode answered empty',()=>{
 const health=obd.vehicleHealthSnapshot({connected:true,report:{storedDtc:[],pendingDtc:[],permanentDtc:[],readiness:{mil:false}},scanAt:NOW,now:NOW});
 assert.equal(health.status,'no-codes-observed');
 assert.equal(health.mil,false);
 assert.equal(health.scanAt,NOW);
 assert.deepEqual(health.scan.map(row=>[row.key,row.state]),[['storedDtc','empty'],['pendingDtc','empty'],['permanentDtc','empty']]);
});

test('vehicle health asks for review when the MIL is on or a mode reported codes',()=>{
 assert.equal(obd.vehicleHealthSnapshot({connected:true,now:NOW,report:{storedDtc:[],pendingDtc:[],permanentDtc:[],readiness:{mil:true}}}).status,'review');
 assert.equal(obd.vehicleHealthSnapshot({connected:true,now:NOW,report:{storedDtc:['P0300'],pendingDtc:[],permanentDtc:[],readiness:{mil:false}}}).status,'review');
 assert.equal(obd.vehicleHealthSnapshot({connected:true,now:NOW,report:{storedDtc:[],pendingDtc:[],permanentDtc:[],readiness:{mil:false}}}).status,'no-codes-observed');
});

test('vehicle health marks an unreadable mode incomplete instead of clean',()=>{
 const health=obd.vehicleHealthSnapshot({connected:true,now:NOW,report:{storedDtc:[],pendingDtc:null,permanentDtc:[],readiness:{mil:false},dtcEvidence:{storedDtc:{partial:true}}}});
 assert.equal(health.status,'incomplete');
 assert.deepEqual(health.scan.map(row=>[row.key,row.state]),[['storedDtc','partial'],['pendingDtc','unverified'],['permanentDtc','empty']]);
 const malformed=obd.vehicleHealthSnapshot({connected:true,now:NOW,report:{storedDtc:['P0300','not-a-code'],pendingDtc:[],permanentDtc:[],readiness:{mil:false}}});
 assert.equal(malformed.scan[0].state,'partial');
 assert.deepEqual(malformed.scan[0].codes,['P0300']);
 assert.equal(malformed.status,'review');
});

test('vehicle health keeps stale, missing and unsupported readings out of the live cards',()=>{
 const health=obd.vehicleHealthSnapshot({connected:true,now:NOW,report:null,supported:new Set(['05','0C','2F','04']),samples:[
  mode01('05',83,'°C'),mode01('0C',800,'rpm',6000),{pid:'2F',reading:null,timestamp:NOW},mode01('42',14,'V')
 ]});
 const byPid=Object.fromEntries(health.readings.map(row=>[row.pid,row]));
 assert.deepEqual(byPid['05'],{pid:'05',state:'live',value:83,unit:'°C'});
 assert.deepEqual(byPid['0C'],{pid:'0C',state:'stale',value:null,unit:null});
 assert.deepEqual(byPid['2F'],{pid:'2F',state:'missing',value:null,unit:null});
 assert.equal(byPid['42'].state,'unsupported','a PID the vehicle never advertised is not a missing reading');
 assert.equal(byPid['04'].state,'waiting','an advertised PID with no sample yet is waiting, not missing');
 assert.equal(byPid['0F'].state,'unsupported');
 assert.equal(health.status,'not-scanned');
});

test('powertrain evidence accepts a reading only when it matches the requested PID and unit',()=>{
 const result=obd.powertrainEvidence({connected:true,now:NOW,samples:[
  mode01('0C',800,'rpm'),mode01('05',83,'°C'),mode01('42',14,'V',0,'cached'),mode01('2F',25.1,'%',9000)
 ]});
 const engine=Object.fromEntries(result.engine.readings.map(row=>[row.pid,row]));
 assert.deepEqual(engine['0C'],{pid:'0C',state:'live',value:800,unit:'rpm',timestamp:NOW,source:'obd-mode01-response'});
 assert.equal(engine['05'].state,'live');
 assert.equal(engine['04'].state,'waiting');
 assert.equal(engine['04'].value,null);
 assert.equal(result.battery.scope,'control-module-voltage-only');
 assert.equal(result.battery.readings[0].state,'missing','a reading from an unverified source is not live evidence');
 assert.equal(result.fuel.readings.find(row=>row.pid==='2F').state,'stale');
 assert.equal(result.fuel.readings.find(row=>row.pid==='2F').value,null);
 assert.equal(result.fuel.efficiency.state,'missing-input');
});

test('powertrain evidence keeps the newest sample for each PID',()=>{
 const result=obd.powertrainEvidence({connected:true,now:NOW,samples:[mode01('0C',800,'rpm',1000),mode01('0C',900,'rpm',0),mode01('0C',700,'rpm',4000)]});
 const rpm=result.engine.readings.find(row=>row.pid==='0C');
 assert.equal(rpm.value,900);
 assert.equal(rpm.timestamp,NOW);
});

test('powertrain efficiency is calculated only from aligned live speed and fuel rate',()=>{
 const rate=(value,at)=>({pid:'5E',reading:{pid:'5E',value,unit:'L/h',source:'obd-mode01-response'},timestamp:at});
 const speed=(value,at)=>({pid:'0D',reading:{pid:'0D',value,unit:'km/h',source:'obd-mode01-response'},timestamp:at});
 assert.deepEqual(obd.powertrainEvidence({connected:true,now:NOW,samples:[rate(2.5,NOW),speed(50,NOW-500)]}).fuel.efficiency,
  {state:'calculated',value:5,unit:'L/100 km',source:'calculated-from-obd-speed-and-fuel-rate',timestamp:NOW-500});
 assert.equal(obd.powertrainEvidence({connected:true,now:NOW,samples:[rate(2.5,NOW),speed(50,NOW-4000)]}).fuel.efficiency.state,'unaligned-input');
 assert.equal(obd.powertrainEvidence({connected:true,now:NOW,samples:[rate(0.8,NOW),speed(0,NOW)]}).fuel.efficiency.state,'stationary');
 assert.equal(obd.powertrainEvidence({connected:true,now:NOW,samples:[speed(50,NOW)]}).fuel.efficiency.state,'missing-input');
 assert.equal(obd.powertrainEvidence({connected:false,now:NOW}).fuel.efficiency.state,'disconnected');
});

test('recorded fuel estimate covers only intervals bounded by real fuel flow and speed',()=>{
 const near=(actual,expected)=>Math.abs(actual-expected)<1e-9;
 const estimate=obd.recordedFuelEstimate([
  {pid:'5E',unit:'L/h',value:2,at:0},{pid:'5E',unit:'L/h',value:4,at:2000},
  {pid:'0D',unit:'km/h',value:40,at:0},{pid:'0D',unit:'km/h',value:60,at:2000}]);
 assert.equal(estimate.coveredMs,2000);
 assert.equal(estimate.intervals,1);
 assert.ok(near(estimate.litres,3*2000/3600000),'litres: '+estimate.litres);
 assert.ok(near(estimate.distanceKm,50*2000/3600000),'distance: '+estimate.distanceKm);
 assert.ok(near(estimate.litresPer100Km,6),'consumption: '+estimate.litresPer100Km);
 assert.equal(obd.recordedFuelEstimate([]),null);
 assert.equal(obd.recordedFuelEstimate([{pid:'5E',unit:'L/h',value:2,at:0}]),null,'a single sample covers no interval');
 assert.equal(obd.recordedFuelEstimate([
  {pid:'5E',unit:'L/h',value:2,at:0},{pid:'5E',unit:'L/h',value:2,at:9000},
  {pid:'0D',unit:'km/h',value:40,at:0},{pid:'0D',unit:'km/h',value:40,at:9000}]),null,'a gap longer than five seconds is never extrapolated');
 assert.equal(obd.recordedFuelEstimate([
  {pid:'5E',unit:'L/h',value:2,at:0},{pid:'5E',unit:'L/h',value:2,at:1000},
  {pid:'0D',unit:'km/h',value:40,at:-9000},{pid:'0D',unit:'km/h',value:40,at:9000}]),null,'speed outside the two-second alignment window is not used');
 assert.equal(obd.recordedFuelEstimate([
  {pid:'5E',unit:'L/h',value:2,at:0},{pid:'5E',unit:'L/h',value:2,at:1000},
  {pid:'0D',unit:'km/h',value:40,at:1000},{pid:'0D',unit:'km/h',value:40,at:2000}]),null,'an interval with no speed reading on both ends is skipped');
 const twoIntervals=obd.recordedFuelEstimate([
  {pid:'5E',unit:'L/h',value:2,at:0},{pid:'5E',unit:'L/h',value:2,at:1000},{pid:'5E',unit:'L/h',value:2,at:2000},
  {pid:'0D',unit:'km/h',value:50,at:0},{pid:'0D',unit:'km/h',value:50,at:1000},{pid:'0D',unit:'km/h',value:50,at:2000}]);
 assert.equal(twoIntervals.intervals,2);
 assert.equal(twoIntervals.coveredMs,2000);
 assert.ok(near(twoIntervals.litresPer100Km,4),'consumption: '+twoIntervals.litresPer100Km);
});
