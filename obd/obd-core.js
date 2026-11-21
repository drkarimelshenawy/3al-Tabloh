/* Read-only ELM/STN-compatible OBD-II protocol helpers. No destructive Mode 04. */
(function(root){
'use strict';
const COMMANDS=Object.freeze(['ATZ','ATE0','ATL0','ATS0','ATH0','ATSP0','ATI','ATDPN','0100','0120','0140','0101','010C','010D','0105','0104','010F','010B','0111','0106','0107','010E','0110','012F','0142','03','07','0A']);
const LIVE=Object.freeze([
 {key:'rpm',command:'010C',pid:'0C',bytes:2,unit:'rpm',en:'Engine RPM',ar:'دورات المحرك'},
 {key:'speed',command:'010D',pid:'0D',bytes:1,unit:'km/h',en:'Vehicle speed',ar:'سرعة السيارة'},
 {key:'coolant',command:'0105',pid:'05',bytes:1,unit:'°C',en:'Coolant temperature',ar:'حرارة سائل التبريد'},
 {key:'load',command:'0104',pid:'04',bytes:1,unit:'%',en:'Calculated engine load',ar:'حمل المحرك'},
 {key:'intake',command:'010F',pid:'0F',bytes:1,unit:'°C',en:'Intake air temperature',ar:'حرارة هواء السحب'},
 {key:'map',command:'010B',pid:'0B',bytes:1,unit:'kPa',en:'Intake manifold pressure',ar:'ضغط مجمع السحب'},
 {key:'throttle',command:'0111',pid:'11',bytes:1,unit:'%',en:'Throttle position',ar:'فتحة صمام الخانق'},
 {key:'shortTrim',command:'0106',pid:'06',bytes:1,unit:'%',en:'Short-term fuel trim bank 1',ar:'تصحيح الوقود قصير المدى 1'},
 {key:'longTrim',command:'0107',pid:'07',bytes:1,unit:'%',en:'Long-term fuel trim bank 1',ar:'تصحيح الوقود طويل المدى 1'},
 {key:'ignition',command:'010E',pid:'0E',bytes:1,unit:'°',en:'Ignition advance',ar:'تقديم الإشعال'},
 {key:'maf',command:'0110',pid:'10',bytes:2,unit:'g/s',en:'Mass air flow',ar:'تدفق الهواء'},
 {key:'fuel',command:'012F',pid:'2F',bytes:1,unit:'%',en:'Fuel tank level',ar:'مستوى الوقود'},
 {key:'moduleVoltage',command:'0142',pid:'42',bytes:2,unit:'V',en:'Control module voltage',ar:'جهد وحدة التحكم'}
]);
function assertCommand(cmd){
 if(typeof cmd!=='string'||!COMMANDS.includes(cmd))throw Error('obd-command-not-allowed');
 return cmd;
}
function lines(raw){
 if(typeof raw!=='string'||raw.length>16384)throw Error('obd-response-invalid');
 return raw.toUpperCase().replace(/[>\r]/g,'\n').split('\n').map(x=>x.trim()).filter(Boolean)
  .filter(x=>!COMMANDS.includes(x)&&!x.startsWith('SEARCHING')&&!x.startsWith('BUS INIT'));
}
function status(raw){
 const x=lines(raw).join(' ');
 if(/UNABLE TO CONNECT|CAN ERROR|BUS ERROR|STOPPED|ERROR|DATA ERROR/.test(x))throw Error('obd-ecu-unavailable');
 if(/NO DATA/.test(x))return 'no-data';
 if(/\?/.test(x))throw Error('obd-adapter-rejected');
 return 'ok';
}
function extract(raw,marker,minBytes){
 if(status(raw)==='no-data')return null;
 for(let line of lines(raw)){
  line=line.replace(/^(?:[0-9A-F]{3}|[0-9A-F]{8})\s+/,'').replace(/^[0-9A-F]:\s*/,'');
  const compact=line.replace(/\s+/g,'');
  const start=compact.indexOf(marker);
  if(start<0)continue;
  // The hex response may carry CAN length preceding 41/43, but never infer missing bytes.
  const suffix=compact.slice(start+marker.length);
  const hex=(suffix.match(/^[0-9A-F]+/)||[''])[0];
  if(hex.length>=minBytes*2&&hex.length%2===0)
   return Array.from({length:hex.length/2},(_,i)=>parseInt(hex.slice(i*2,i*2+2),16));
  if(hex.length<minBytes*2)throw Error('obd-response-incomplete');
 }
 throw Error('obd-response-unrecognized');
}
function parsePid(raw,pid){
 const defs=Object.freeze({'00':4,'20':4,'40':4,'01':4,'04':1,'05':1,'06':1,'07':1,'0B':1,'0C':2,'0D':1,'0E':1,'0F':1,'10':2,'11':1,'2F':1,'42':2});
 if(!Object.prototype.hasOwnProperty.call(defs,pid))throw Error('obd-pid-not-allowed');
 const data=extract(raw,'41'+pid,defs[pid]);
 if(data===null)return null;
 const A=data[0],B=data[1];
 const round=x=>Math.round(x*100)/100;
 if(['00','20','40'].includes(pid))return data.slice(0,4);
 if(pid==='01')return Object.freeze({milOn:!!(A&0x80),reportedDtcCount:A&0x7f,readinessBytes:Object.freeze(data.slice(1,4))});
 if(pid==='0C')return round((A*256+B)/4);
 if(pid==='0D'||pid==='0B')return A;
 if(pid==='05'||pid==='0F')return A-40;
 if(pid==='06'||pid==='07')return round((A-128)*100/128);
 if(pid==='0E')return A/2-64;
 if(pid==='10')return round((A*256+B)/100);
 if(pid==='42')return round((A*256+B)/1000);
 return round(A*100/255);
}
function supportsPid(mask,base,pid){
 if(!Array.isArray(mask)||mask.length!==4||mask.some(n=>!Number.isInteger(n)||n<0||n>255))throw Error('obd-pid-mask-invalid');
 if(!Number.isInteger(base)||![0,32,64].includes(base))throw Error('obd-pid-base-invalid');
 if(typeof pid!=='string'||!/^[0-9A-F]{2}$/.test(pid))throw Error('obd-pid-invalid');
 const n=parseInt(pid,16),offset=n-base;
 if(offset<1||offset>32)return false;
 const position=offset-1;
 return (mask[Math.floor(position/8)]&(1<<(7-position%8)))!==0;
}
function decodeDtc(a,b){
 const systems=['P','C','B','U'];
 return systems[a>>6]+((a>>4)&3).toString(16).toUpperCase()+(a&15).toString(16).toUpperCase()+b.toString(16).toUpperCase().padStart(2,'0');
}
function parseProtocol(raw){
 const value=lines(raw).find(x=>/^A?[0-9A-C]$/.test(x));
 if(!value)return null;
 const n=value.slice(-1);
 if('6789'.includes(n))return true;
 if('12345'.includes(n))return false;
 return null;
}
// Strict ELM ATH0 segmented reply: declared length and ordered numbered frames.
function dtcPayload(raw,marker,can){
 if(status(raw)==='no-data')return null;
 const records=lines(raw);
 const frames=records.filter(x=>/^[0-9A-F]:\s*/.test(x));
 if(frames.length){
  if(!can)throw Error('obd-response-unrecognized');
  const idx=records.indexOf(frames[0]),header=records[idx-1];
  if(!/^[0-9A-F]{3}$/.test(header||''))throw Error('obd-response-incomplete');
  const size=parseInt(header,16);
  if(size<2||size>1024||records.length!==idx+frames.length)throw Error('obd-response-incomplete');
  let joined='',number=0;
  for(const frame of frames){
   const match=frame.match(/^([0-9A-F]):\s*([0-9A-F\s]+)$/);
   if(!match||parseInt(match[1],16)!==number%16)throw Error('obd-frame-sequence');
   joined+=match[2].replace(/\s+/g,'');number++;
  }
  if(joined.length<size*2)throw Error('obd-response-incomplete');
  const hex=joined.slice(0,size*2);
  if(!hex.startsWith(marker))throw Error('obd-response-unrecognized');
  const bytes=hex.slice(marker.length);
  if(bytes.length%2)throw Error('obd-response-incomplete');
  return Array.from({length:bytes.length/2},(_,i)=>parseInt(bytes.slice(i*2,i*2+2),16));
 }
 // With CAN headers off, two simultaneous ECU responses are ambiguous.
 const hits=records.filter(line=>line.replace(/\s+/g,'').startsWith(marker));
 if(hits.length>1)throw Error('obd-multiple-ecu-unresolved');
 return extract(raw,marker,can?1:2);
}
function parseDtc(raw,mode,canProtocol=false){
 if(!['03','07','0A'].includes(mode))throw Error('obd-mode-not-allowed');
 if(typeof canProtocol!=='boolean')throw Error('obd-protocol-unverified');
 const marker=mode==='03'?'43':mode==='07'?'47':'4A';
 const payload=dtcPayload(raw,marker,canProtocol);
 if(payload===null)return Object.freeze({status:'unsupported-or-no-data',codes:[]});
 let pairs=payload;
 if(canProtocol){
  const count=payload[0];
  if(!Number.isInteger(count)||count>80||payload.length<1+count*2)throw Error('obd-response-incomplete');
  pairs=payload.slice(1,1+count*2);
  if(payload.slice(1+count*2).some(x=>x!==0))throw Error('obd-response-incomplete');
 }else if(payload.length%2)throw Error('obd-response-incomplete');
 const codes=[];
 for(let i=0;i<pairs.length;i+=2){
  if(pairs[i]===0&&pairs[i+1]===0){if(canProtocol)throw Error('obd-response-incomplete');continue}
  const code=decodeDtc(pairs[i],pairs[i+1]);if(!codes.includes(code))codes.push(code);
 }
 return Object.freeze({status:'ok',codes:Object.freeze(codes)});
}
const api=Object.freeze({assertCommand,parsePid,supportsPid,parseProtocol,parseDtc,LIVE,COMMANDS});
if(typeof module==='object'&&module.exports)module.exports=api;
root.AlTablohOBDCore=api;
})(typeof globalThis!=='undefined'?globalThis:this);
