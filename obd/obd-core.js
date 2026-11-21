/* Read-only ELM/STN-compatible OBD-II protocol helpers. No destructive Mode 04. */
(function(root){
'use strict';
const COMMANDS=Object.freeze(['ATZ','ATE0','ATL0','ATS0','ATH0','ATSP0','ATI','0100','0104','0105','010C','010D','010F','03','07','0A']);
const LIVE=Object.freeze([
 {key:'rpm',command:'010C',pid:'0C',bytes:2,unit:'rpm',en:'Engine RPM',ar:'دورات المحرك'},
 {key:'speed',command:'010D',pid:'0D',bytes:1,unit:'km/h',en:'Vehicle speed',ar:'سرعة السيارة'},
 {key:'coolant',command:'0105',pid:'05',bytes:1,unit:'°C',en:'Coolant temperature',ar:'حرارة سائل التبريد'},
 {key:'load',command:'0104',pid:'04',bytes:1,unit:'%',en:'Engine load',ar:'حمل المحرك'},
 {key:'intake',command:'010F',pid:'0F',bytes:1,unit:'°C',en:'Intake air temperature',ar:'حرارة هواء السحب'}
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
 if(typeof pid!=='string'||!['00','04','05','0C','0D','0F'].includes(pid))throw Error('obd-pid-not-allowed');
 const required=pid==='00'?4:pid==='0C'?2:1;
 const data=extract(raw,'41'+pid,required);
 if(data===null)return null;
 const A=data[0],B=data[1];
 if(pid==='00')return data.slice(0,4);
 if(pid==='0C')return Math.round(((A*256+B)/4)*100)/100;
 if(pid==='0D')return A;
 if(pid==='05'||pid==='0F')return A-40;
 return Math.round((A*100/255)*100)/100;
}
function decodeDtc(a,b){
 const systems=['P','C','B','U'];
 return systems[a>>6]+((a>>4)&3).toString(16).toUpperCase()+(a&15).toString(16).toUpperCase()+b.toString(16).toUpperCase().padStart(2,'0');
}
function parseDtc(raw,mode){
 if(!['03','07','0A'].includes(mode))throw Error('obd-mode-not-allowed');
 const marker=mode==='03'?'43':mode==='07'?'47':'4A';
 const payload=extract(raw,marker,0);
 if(payload===null)return Object.freeze({status:'unsupported-or-no-data',codes:[]});
 if(payload.length%2)throw Error('obd-response-incomplete');
 const codes=[];
 for(let i=0;i<payload.length;i+=2){
  if(payload[i]===0&&payload[i+1]===0)continue;
  const code=decodeDtc(payload[i],payload[i+1]);
  if(!codes.includes(code))codes.push(code);
 }
 return Object.freeze({status:'ok',codes:Object.freeze(codes)});
}
const api=Object.freeze({assertCommand,parsePid,parseDtc,LIVE,COMMANDS});
if(typeof module==='object'&&module.exports)module.exports=api;
root.AlTablohOBDCore=api;
})(typeof globalThis!=='undefined'?globalThis:this);
