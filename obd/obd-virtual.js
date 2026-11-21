/* Deterministic LOCAL virtual OBD adapter. Never connects to hardware/network. */
(function(root){
'use strict';
const core=root.AlTablohOBDCore;
const scenarios=Object.freeze({
 healthy:Object.freeze({name:'Healthy CAN demo',protocol:'A6',codes:[],pending:[],permanent:[],mil:false,dtc:0}),
 faults:Object.freeze({name:'Faults CAN demo',protocol:'A6',codes:['P0133','P0420'],pending:['P0300'],permanent:['P0420'],mil:true,dtc:2}),
 legacy:Object.freeze({name:'Legacy ISO demo',protocol:'A3',codes:['P0300'],pending:[],permanent:[],mil:true,dtc:1}),
 noData:Object.freeze({name:'Missing PID demo',protocol:'A6',codes:[],pending:[],permanent:[],mil:false,dtc:0}),
 malformed:Object.freeze({name:'Malformed DTC demo',protocol:'A6',codes:['P0133'],pending:[],permanent:[],mil:true,dtc:1})
});
const supported=Object.freeze(['01','04','05','06','07','0B','0C','0D','0E','0F','10','11','20','2F','40','42']);
const samples=Object.freeze({
 '01':[0x00,0xff,0x00,0x00],'04':[0x80],'05':[0x78],'06':[0x90],'07':[0x70],
 '0B':[0x65],'0C':[0x1a,0xf8],'0D':[0x28],'0E':[0x80],'0F':[0x50],
 '10':[0x12,0x34],'11':[0x80],'2F':[0xcc],'42':[0x30,0x39]
});
function hex(x){return x.toString(16).toUpperCase().padStart(2,'0')}
function mask(base){
 const out=[0,0,0,0];
 for(const pid of supported){
  const offset=parseInt(pid,16)-base-1;
  if(offset>=0&&offset<32)out[Math.floor(offset/8)]|=1<<(7-offset%8);
 }
 return out;
}
function encodeCode(code){
 if(!/^[PBCU][0-3][0-9A-F]{3}$/.test(code))throw Error('obd-invalid-dtc');
 const system={P:0,C:1,B:2,U:3}[code[0]];
 return [(system<<6)|(parseInt(code[1],16)<<4)|parseInt(code[2],16),parseInt(code.slice(3),16)];
}
function response(cmd,scenario){
 const s=scenarios[scenario];
 if(!s)throw Error('obd-demo-scenario-unknown');
 if(['ATZ','ATE0','ATL0','ATS0','ATH0','ATSP0'].includes(cmd))return cmd==='ATZ'?'ELM327 SIMULATION ONLY':'OK';
 if(cmd==='ATI')return 'SIMULATED ELM327 - NOT HARDWARE';
 if(cmd==='ATDPN')return s.protocol;
 if(['0100','0120','0140'].includes(cmd)){
  const base=parseInt(cmd.slice(-2),16);
  return '41'+cmd.slice(-2)+' '+mask(base).map(hex).join(' ');
 }
 if(cmd.startsWith('01')){
  const pid=cmd.slice(2);
  if(!supported.includes(pid))return 'NO DATA';
  if(scenario==='noData'&&['0C','10'].includes(pid))return 'NO DATA';
  const bytes=[...(samples[pid]||[])];
  if(pid==='01')bytes[0]=(s.mil?0x80:0)|s.dtc;
  return '41'+pid+' '+bytes.map(hex).join(' ');
 }
 const mode={ '03':['43',s.codes],'07':['47',s.pending],'0A':['4A',s.permanent]}[cmd];
 if(mode){
  if(scenario==='malformed'&&cmd==='03')return '004\r0: 43 01 01 33\r2: 00 00';
  const bytes=mode[1].flatMap(encodeCode);
  return mode[0]+' '+(s.protocol==='A6'?[mode[1].length,...bytes]:bytes.length?bytes:[0,0]).map(hex).join(' ');
 }
 return 'NO DATA';
}
function connect(scenario='healthy'){
 if(!scenarios[scenario])throw Error('obd-demo-scenario-unknown');
 let closed=false;
 const log=[];
 return Object.freeze({
  type:'demo',
  label:'SIMULATED / محاكاة · '+scenarios[scenario].name,
  scenario,
  requests:log,
  async query(command){
   core.assertCommand(command);
   if(closed)throw Error('obd-disconnected');
   log.push(command);
   return response(command,scenario)+'\r>';
  },
  async close(){closed=true}
 });
}
const api=Object.freeze({connect,response,scenarios,mask,encodeCode});
if(typeof module==='object'&&module.exports)module.exports=api;
root.AlTablohOBDVirtual=api;
})(typeof globalThis!=='undefined'?globalThis:this);
