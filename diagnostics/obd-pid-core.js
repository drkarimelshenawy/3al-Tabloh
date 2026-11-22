/* Safe ELM327 Mode 01 PID decoding only. NO transport and NO ECU-write commands.
 * The Android app currently reports obdRead=false until an actual native
 * transport, permissions and supported hardware have been verified. */
(function(root){'use strict';
const PIDS=Object.freeze({
 '05':Object.freeze({name:'coolant',bytes:1,unit:'°C'}),
 '0C':Object.freeze({name:'rpm',bytes:2,unit:'rpm'}),
 '0D':Object.freeze({name:'speed',bytes:1,unit:'km/h'}),
 '0F':Object.freeze({name:'intake',bytes:1,unit:'°C'}),
 '11':Object.freeze({name:'throttle',bytes:1,unit:'%'}),
 '2F':Object.freeze({name:'fuelLevel',bytes:1,unit:'%'}),
 '42':Object.freeze({name:'voltage',bytes:2,unit:'V'})
});
function command(pid){if(!Object.hasOwn(PIDS,pid))throw Error('unsupported-readonly-pid');return '01'+pid;}
function decode(pid,raw){
 if(!Object.hasOwn(PIDS,pid))throw Error('unsupported-readonly-pid');
 if(typeof raw!=='string'||raw.length>4096)throw Error('invalid-obd-response');
 const spec=PIDS[pid],needle='41'+pid;
 for(const line of raw.toUpperCase().split(/[\r\n>]+/)){
  const plain=line.replace(/\s+/g,'');
  if(!/^[0-9A-F]+$/.test(plain))continue;
  const i=plain.indexOf(needle);
  if(i<0)continue;
  const part=plain.slice(i+needle.length,i+needle.length+spec.bytes*2);
  if(part.length!==spec.bytes*2||!/^[0-9A-F]+$/.test(part))continue;
  const a=parseInt(part.slice(0,2),16),b=spec.bytes===2?parseInt(part.slice(2,4),16):0;
  const value=pid==='0C'?(a*256+b)/4:
   pid==='0D'?a:pid==='05'||pid==='0F'?a-40:
   pid==='11'||pid==='2F'?Math.round(a*1000/255)/10:
   (a*256+b)/1000;
  return Object.freeze({pid,metric:spec.name,value,unit:spec.unit,source:'obd-mode01-response'});
 }
 return null; // Missing/incomplete response is never displayed as 0.
}
const api=Object.freeze({PIDS,command,decode});
root.TablohObdReadOnly=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
