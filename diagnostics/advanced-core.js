(function(root){'use strict';
 function payloadEntries(raw,prefix,bytes){
  if(typeof raw!=='string'||raw.length>4096)return [];
  const lines=[];let assembled=null,sequence=0,expected=null;
  function flush(){
   if(assembled!==null&&sequence>0)lines.push({hex:assembled,counted:expected!==null,truncated:expected!==null&&assembled.length!==expected*2});
   assembled=null;sequence=0;expected=null;
  }
  for(const line of raw.toUpperCase().split(/[\r\n>]+/)){
   const compact=line.replace(/[ \t]+/g,'');if(!compact)continue;
   const numbered=/^([0-9A-F]):((?:[0-9A-F]{2})+)$/.exec(compact);
   if(numbered){
    const part=parseInt(numbered[1],16);
    if(part===0){if(assembled!==null)flush();assembled=numbered[2];sequence=1;continue}
    if(assembled!==null&&part===sequence&&sequence<16){assembled+=numbered[2];sequence++;continue}
    if(assembled!==null)lines.push({hex:assembled,counted:expected!==null,truncated:true});
    assembled=null;sequence=0;expected=null;continue;
   }
   flush();
   if(/^[0-9A-F]{3}$/.test(compact)){const count=parseInt(compact,16);if(count>=8&&count<=512)expected=count;continue}
   const frame=/^(7E[89A-F]|18DAF1[0-9A-F]{2})(0[1-7])([0-9A-F]{1,14})$/.exec(compact);
   if(frame){
    const size=parseInt(frame[2],16);
    lines.push({hex:frame[3].slice(0,size*2),source:frame[1],counted:true,truncated:frame[3].length<size*2||frame[3].length%2!==0});continue;
   }
   lines.push({hex:compact});
  }
  flush();
  const result=[];
  for(const entry of lines){
   const {hex}=entry;
   if(!/^[0-9A-F]+$/.test(hex)||!hex.startsWith(prefix))continue;
   const value=hex.slice(prefix.length);
   if(bytes!==undefined&&value.length<bytes*2)continue;
   result.push({...entry,truncated:!!entry.truncated||value.length%2!==0,value:value.match(/../g)?.map(x=>parseInt(x,16))||[]});
  }
  return result;
 }
 function payloads(raw,prefix,bytes){return payloadEntries(raw,prefix,bytes).filter(entry=>!entry.truncated).map(entry=>entry.value)}
 function payload(raw,prefix,bytes){return payloads(raw,prefix,bytes)[0]??null}

 function supportedEvidence(raw,base=0){
  if(!Number.isInteger(base)||base<0||base>224||base%32)return null;
  const entries=payloadEntries(raw,'41'+base.toString(16).padStart(2,'0').toUpperCase());
  const valid=entries.filter(e=>!e.truncated&&e.value.length===4);
  if(!valid.length)return null;
  const pids=[];
  for(let i=0;i<32;i++)if(valid.some(e=>e.value[Math.floor(i/8)]&(1<<(7-i%8))))pids.push((base+i+1).toString(16).padStart(2,'0').toUpperCase());
  return {pids,partial:entries.length!==valid.length};
 }
 function supported(raw,base=0){return supportedEvidence(raw,base)?.pids??null}

 // Protocol identifier reported by the adapter after a verified ECU response.
 const PROTOCOLS=Object.freeze({'1':'SAE J1850 PWM','2':'SAE J1850 VPW','3':'ISO 9141-2','4':'ISO 14230-4 KWP 5 baud','5':'ISO 14230-4 KWP fast init','6':'ISO 15765-4 CAN 11 bit 500 kbit/s','7':'ISO 15765-4 CAN 29 bit 500 kbit/s','8':'ISO 15765-4 CAN 11 bit 250 kbit/s','9':'ISO 15765-4 CAN 29 bit 250 kbit/s'});
 function adapterProtocol(raw){
  if(typeof raw!=='string'||raw.length>256)return null;
  const lines=raw.toUpperCase().split(/[\r\n>]+/).map(s=>s.replace(/[ \t]+/g,'')).filter(Boolean);
  if(lines[0]==='ATDPN')lines.shift();
  if(lines.length!==1||!/^A?[1-9]$/.test(lines[0]))return null;
  const id=lines[0].slice(-1);
  return {id,name:PROTOCOLS[id],can:/^[6-9]$/.test(id)};
 }
 // Standard supported-ID bitmap; the last bit advertises the next page.
 function modeSupport(raw,mode,base=0){
  const service=mode==='mode06'?'46':mode==='mode09'?'49':null;
  if(!service||!Number.isInteger(base)||base<0||base>224||base%32||(mode==='mode09'&&base!==0))return null;
  const entries=payloadEntries(raw,service+base.toString(16).padStart(2,'0').toUpperCase()),valid=entries.filter(e=>!e.truncated&&e.value.length===4);
  const pages=valid.map(e=>e.value);
  if(!pages.length)return null;
  const ids=[];
  for(let id=1;id<32;id++)if(pages.some(page=>page[(id-1)>>3]&(1<<(7-((id-1)%8)))))
   ids.push((base+id).toString(16).padStart(2,'0').toUpperCase());
  const next=pages.some(page=>(page[3]&1)!==0);
  return {ids,hasNextPage:next&&base<224,...(entries.length!==valid.length||next&&base===224?{partial:true}:{})};
 }
 // ISO 15765-4 layout only. Raw words are displayed as hex: no guessed scaling or pass/fail.
 function mode06Tests(raw,mid){
  if(typeof mid!=='string'||!/^[0-9A-F]{2}$/.test(mid)||parseInt(mid,16)%32===0)return null;
  const entries=payloadEntries(raw,'46'+mid);
  if(!entries.length)return null;
  const tests=[];let partial=false;
  const h=(n,width=2)=>n.toString(16).toUpperCase().padStart(width,'0');
  for(const e of entries){
   const values=[parseInt(mid,16),...e.value];
   if(e.truncated||values.length%9!==0||values.length<9||values.length>9*64){partial=true;continue}
   if(values.some((v,i)=>i%9===0&&v!==parseInt(mid,16))){partial=true;continue}
   for(let i=0;i<values.length;i+=9){
    const v=values.slice(i,i+9);
    tests.push({mid,tid:h(v[1]),uasid:h(v[2]),rawValue:h(v[3]*256+v[4],4),rawMin:h(v[5]*256+v[6],4),rawMax:h(v[7]*256+v[8],4),source:e.source??null});
   }
  }
  if(!tests.length)return null;
  if(tests.length>64)partial=true;
  return {tests:tests.slice(0,64),partial};
 }

 // ELM327 CAN automatic formatting (ATH0): 014 byte count, then 6+7+7
 // bytes split over exactly 0:, 1:, 2:. Reject every ambiguous/truncated form.
 function readVin(raw){
  if(typeof raw!=='string'||raw.length>512)return null;
  const lines=raw.toUpperCase().split(/[\r\n>]+/).map(line=>line.replace(/[ \t]+/g,'')).filter(Boolean);
  if(lines[0]==='0902')lines.shift();
  if(lines.length!==4||lines[0]!=='014'||!/^0:490201[0-9A-F]{6}$/.test(lines[1])||
    !/^1:[0-9A-F]{14}$/.test(lines[2])||!/^2:[0-9A-F]{14}$/.test(lines[3]))return null;
  const hex=lines[1].slice(8)+lines[2].slice(2)+lines[3].slice(2);
  const vin=String.fromCharCode(...hex.match(/../g).map(value=>parseInt(value,16)));
  return /^[A-HJ-NPR-Z0-9]{17}$/.test(vin)?vin:null;
 }

 function dtcEvidence(raw,mode='43'){
  if(!['43','47','4A'].includes(mode))return null;
  const responses=payloadEntries(raw,mode);if(!responses.length)return null;
  const byController=new Map();let valid=0,malformed=false;
  for(const {value:payload,source:address,counted,truncated} of responses){
   if(truncated||!payload.length){malformed=true;continue}
   let pairBytes=payload;
   // ISO 15765-4 places a code-count byte before complete pairs. Legacy
   // headerless replies have code pairs only. Never decode a truncated count.
   if(counted||payload.length%2){
    const count=payload[0],end=1+count*2;
    if(end>payload.length||payload.slice(end).some(b=>b!==0)){malformed=true;continue}
    pairBytes=payload.slice(1,end);
    let countMatches=true;for(let i=0;i<pairBytes.length;i+=2)if(pairBytes[i]===0&&pairBytes[i+1]===0)countMatches=false;
    if(!countMatches){malformed=true;continue}
   }
   valid++;
   const source=address??null;
   const codes=byController.get(source)||new Set();
   byController.set(source,codes);
   for(let i=0;i<pairBytes.length;i+=2){const a=pairBytes[i],b=pairBytes[i+1];if(a===0&&b===0)continue;
    codes.add('PCBU'[a>>6]+((a>>4)&3).toString()+((a&15)*256+b).toString(16).toUpperCase().padStart(3,'0'))}
  }
  const controllers=[...byController].map(([source,codes])=>({source,codes:[...codes]}));
  const codes=[...new Set(controllers.flatMap(controller=>controller.codes))];
  if(!valid||(malformed&&!codes.length))return malformed?{codes:null,controllers:[],partial:true}:null;
  return {codes,controllers,partial:malformed};
 }
 function dtc(raw,mode='43'){return dtcEvidence(raw,mode)?.codes??null}
 function decodeReadiness(p){const [a,b,c,d]=p,compression=!!(b&8);
  const names=compression?['NMHC catalyst','NOx/SCR','Reserved','Boost pressure','Reserved','Exhaust gas sensor','PM filter','EGR/VVT']:['Catalyst','Heated catalyst','Evaporative system','Secondary air','A/C refrigerant','Oxygen sensor','Oxygen heater','EGR/VVT'];
  const monitors=['Misfire','Fuel system','Comprehensive components'].map((name,i)=>({name,supported:!!(b&(1<<i)),complete:!(b&(1<<(i+4)))}));
  names.forEach((name,i)=>{if(name!=='Reserved')monitors.push({name,supported:!!(c&(1<<i)),complete:!(d&(1<<i))})});
  return {mil:!!(a&128),dtcCount:a&127,ignition:compression?'compression':'spark',monitors};
 }
 function readiness(raw){
  const entries=payloadEntries(raw,'4101'),valid=entries.filter(e=>!e.truncated&&e.value.length===4);
  const reports=valid.map(e=>decodeReadiness(e.value));if(!reports.length)return null;
  const partial=entries.length!==valid.length;
  if(reports.length===1)return {...reports[0],...(partial?{partial:true}:{})};
  const monitors=new Map();for(const report of reports)for(const item of report.monitors){const prior=monitors.get(item.name)||{name:item.name,supported:false,complete:true};if(item.supported){prior.supported=true;prior.complete=prior.complete&&item.complete}monitors.set(item.name,prior)}
  return {mil:reports.some(r=>r.mil),dtcCount:Math.max(...reports.map(r=>r.dtcCount)),reportedDtcCounts:reports.map(r=>r.dtcCount),ignition:[...new Set(reports.map(r=>r.ignition))].join('/'),monitors:[...monitors.values()],responseCount:reports.length,...(partial?{partial:true}:{})};
 }
 // Do not select a value from incomplete or disagreeing replies.
 const FREEZE_BYTES=Object.freeze({'02':2,'05':1,'0C':2,'0D':1});
 function freezeEvidence(pid,raw){
  if(typeof pid!=='string'||!Object.hasOwn(FREEZE_BYTES,pid))return {state:'unavailable',reading:null};
  const entries=payloadEntries(raw,'42'+pid+'00');
  if(!entries.length)return {state:'unavailable',reading:null};
  if(entries.some(entry=>entry.truncated||entry.value.length!==FREEZE_BYTES[pid]))return {state:'partial',reading:null};
  const p=entries[0].value;
  if(entries.some(entry=>entry.value.some((value,index)=>value!==p[index])))return {state:'conflicting',reading:null};
  const reading=pid==='02'?{dtc:dtc('43 '+p.map(value=>value.toString(16).padStart(2,'0')).join(' '))}:
   pid==='05'?{value:p[0]-40,unit:'°C'}:pid==='0C'?{value:(p[0]*256+p[1])/4,unit:'rpm'}:{value:p[0],unit:'km/h'};
  return {state:'verified',reading};
 }
 function freeze(pid,raw){return freezeEvidence(pid,raw).reading}
 const api={payload,payloads,supported,supportedEvidence,adapterProtocol,modeSupport,mode06Tests,readVin,dtc,dtcEvidence,readiness,freeze,freezeEvidence};root.TablohAdvancedObd=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
