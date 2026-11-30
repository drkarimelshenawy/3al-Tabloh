(function(root){'use strict';
 function payloads(raw,prefix,bytes){
  if(typeof raw!=='string'||raw.length>4096)return [];
  const lines=[];let assembled='';
  for(const line of raw.toUpperCase().split(/[\r\n>]+/)){
   const numbered=/^\s*(\d+):\s*([0-9A-F\s]+)$/.exec(line);
   if(numbered){if(numbered[1]==='0'&&assembled){lines.push(assembled);assembled=''}assembled+=numbered[2].replace(/\s+/g,'');continue}
   if(assembled){lines.push(assembled);assembled=''}lines.push(line.replace(/\s+/g,''));
  }
  if(assembled)lines.push(assembled);
  const result=[];
  for(const line of lines){if(!/^[0-9A-F]+$/.test(line)||!line.startsWith(prefix))continue;const value=line.slice(prefix.length);if(bytes!==undefined&&value.length<bytes*2||value.length%2)continue;result.push(value.match(/../g)?.map(x=>parseInt(x,16))||[])}
  return result;
 }
 function payload(raw,prefix,bytes){return payloads(raw,prefix,bytes)[0]??null}

 function supported(raw,base=0){if(!Number.isInteger(base)||base<0||base>224||base%32)return null;const responses=payloads(raw,'41'+base.toString(16).padStart(2,'0').toUpperCase(),4);if(!responses.length)return null;const out=[];for(let i=0;i<32;i++)if(responses.some(p=>p[Math.floor(i/8)]&(1<<(7-i%8))))out.push((base+i+1).toString(16).padStart(2,'0').toUpperCase());return out}

 function dtc(raw,mode='43'){
  const responses=payloads(raw,mode);if(!responses.length)return null;const codes=[];
  for(const p of responses)for(let i=0;i+1<p.length;i+=2){const a=p[i],b=p[i+1];if(a===0&&b===0)continue;codes.push('PCBU'[a>>6]+((a>>4)&3).toString()+((a&15)*256+b).toString(16).toUpperCase().padStart(3,'0'))}
  return [...new Set(codes)];
 }
 function decodeReadiness(p){const [a,b,c,d]=p,compression=!!(b&8);
  const names=compression?['NMHC catalyst','NOx/SCR','Reserved','Boost pressure','Reserved','Exhaust gas sensor','PM filter','EGR/VVT']:['Catalyst','Heated catalyst','Evaporative system','Secondary air','A/C refrigerant','Oxygen sensor','Oxygen heater','EGR/VVT'];
  const monitors=['Misfire','Fuel system','Comprehensive components'].map((name,i)=>({name,supported:!!(b&(1<<i)),complete:!(b&(1<<(i+4)))}));
  names.forEach((name,i)=>{if(name!=='Reserved')monitors.push({name,supported:!!(c&(1<<i)),complete:!(d&(1<<i))})});
  return {mil:!!(a&128),dtcCount:a&127,ignition:compression?'compression':'spark',monitors};
 }
 function readiness(raw){
  const reports=payloads(raw,'4101',4).map(decodeReadiness);if(!reports.length)return null;if(reports.length===1)return reports[0];
  const monitors=new Map();for(const report of reports)for(const item of report.monitors){const prior=monitors.get(item.name)||{name:item.name,supported:false,complete:true};if(item.supported){prior.supported=true;prior.complete=prior.complete&&item.complete}monitors.set(item.name,prior)}
  return {mil:reports.some(r=>r.mil),dtcCount:Math.max(...reports.map(r=>r.dtcCount)),reportedDtcCounts:reports.map(r=>r.dtcCount),ignition:[...new Set(reports.map(r=>r.ignition))].join('/'),monitors:[...monitors.values()],responseCount:reports.length};
 }
 function freeze(pid,raw){
  const p=payload(raw,'42'+pid+'00',pid==='0C'||pid==='02'?2:1);if(!p)return null;
  if(pid==='02')return {dtc:dtc('43 '+p.map(x=>x.toString(16).padStart(2,'0')).join(' '))};
  if(pid==='05')return {value:p[0]-40,unit:'°C'};
  if(pid==='0C')return {value:(p[0]*256+p[1])/4,unit:'rpm'};
  if(pid==='0D')return {value:p[0],unit:'km/h'};
  return null;
 }
 const api={payload,payloads,supported,dtc,readiness,freeze};root.TablohAdvancedObd=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
