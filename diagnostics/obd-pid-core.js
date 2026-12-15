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
 '42':Object.freeze({name:'voltage',bytes:2,unit:'V'}),
 // Optional standardized, decoded signals. A car must advertise them before polling.
 '06':Object.freeze({name:'shortFuelTrim1',bytes:1,unit:'%'}),
 '07':Object.freeze({name:'longFuelTrim1',bytes:1,unit:'%'}),
 '08':Object.freeze({name:'shortFuelTrim2',bytes:1,unit:'%'}),
 '09':Object.freeze({name:'longFuelTrim2',bytes:1,unit:'%'}),
 '0A':Object.freeze({name:'fuelPressure',bytes:1,unit:'kPa'}),
 '0E':Object.freeze({name:'timingAdvance',bytes:1,unit:'°'}),
 '14':Object.freeze({name:'oxygenSensor1Voltage',bytes:2,unit:'V'}),
 '04':Object.freeze({name:'load',bytes:1,unit:'%'}),
 '0B':Object.freeze({name:'manifoldPressure',bytes:1,unit:'kPa'}),
 '10':Object.freeze({name:'airMass',bytes:2,unit:'g/s'}),
 '1F':Object.freeze({name:'runTime',bytes:2,unit:'s'}),
 '46':Object.freeze({name:'ambient',bytes:1,unit:'°C'}),
 '5C':Object.freeze({name:'oil',bytes:1,unit:'°C'}),
 '33':Object.freeze({name:'barometricPressure',bytes:1,unit:'kPa'}),
 '45':Object.freeze({name:'relativeThrottle',bytes:1,unit:'%'}),
 '49':Object.freeze({name:'acceleratorPedalD',bytes:1,unit:'%'}),
 '5E':Object.freeze({name:'fuelRate',bytes:2,unit:'L/h'})
});
function command(pid){if(!Object.hasOwn(PIDS,pid))throw Error('unsupported-readonly-pid');return '01'+pid;}
function decode(pid,raw){
 if(!Object.hasOwn(PIDS,pid))throw Error('unsupported-readonly-pid');
 if(typeof raw!=='string'||raw.length>4096)throw Error('invalid-obd-response');
 const spec=PIDS[pid],needle='41'+pid;
 let agreed=null,reading=null;
 for(const line of raw.toUpperCase().split(/[\r\n>]+/)){
  const plain=line.replace(/\s+/g,'');
  // Adapters normally honor ATH0. Also accept an actual single-frame CAN
  // envelope, never a matching hex substring in a different service/PID.
  let payload=plain;
  if(!plain.startsWith(needle)){
   const frame=/^(?:18DAF1[0-9A-F]{2}|[0-7][0-9A-F]{2})([0-9A-F]{2})([0-9A-F]*)$/.exec(plain);
   if(!frame||!frame[2].startsWith(needle))continue;
   const length=parseInt(frame[1],16);
   if(length<spec.bytes+2||length>7||frame[2].length<length*2||frame[2].length>14||frame[2].length%2!==0)return null;
   payload=frame[2].slice(0,length*2);
  }
  if(!payload.startsWith(needle))continue;
  if(!/^(?:[0-9A-F]{2})+$/.test(payload))return null;
  const part=payload.slice(needle.length,needle.length+spec.bytes*2);
  if(part.length!==spec.bytes*2||!/^[0-9A-F]+$/.test(part))return null;
  // Reject conflicting data rather than picking whichever controller replied first.
  if(agreed!==null&&agreed!==part)return null;
  agreed=part;
  const a=parseInt(part.slice(0,2),16),b=spec.bytes===2?parseInt(part.slice(2,4),16):0;
  const word=a*256+b;
  const value=pid==='0C'?word/4:
   ['0D','0B','33'].includes(pid)?a:pid==='0A'?a*3:pid==='0E'?(a-128)/2:pid==='14'?a/200:['06','07','08','09'].includes(pid)?Math.round((a-128)*1000/128)/10:['05','0F','46','5C'].includes(pid)?a-40:
   ['04','11','2F','45','49'].includes(pid)?Math.round(a*1000/255)/10:
   pid==='10'?word/100:pid==='1F'?word:pid==='5E'?word/20:word/1000;
  reading=Object.freeze({pid,metric:spec.name,value,unit:spec.unit,source:'obd-mode01-response'});
 }
 return reading; // Missing, incomplete or conflicting response is never displayed as 0.
}
const api=Object.freeze({PIDS,command,decode});
root.TablohObdReadOnly=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
