/* Capacitor Android-only OBD bridge. Browser fallback remains Web Serial/BLE. */
(function(root){
'use strict';
const platform=root.Capacitor;
const installed=Boolean(platform?.isNativePlatform?.() && platform?.getPlatform?.()==='android' && platform?.isPluginAvailable?.('ObdNative'));
let plugin=null;
function client(){
 if(!installed)throw Error('obd-native-unavailable');
 if(plugin)return plugin;
 plugin=platform?.registerPlugin?.('ObdNative')||platform?.Plugins?.ObdNative;
 if(!plugin)throw Error('obd-native-not-installed');
 return plugin;
}
function available(){return installed}
async function list(type){
 const p=client();
 if(type==='classic'||type==='ble'){
  await p.requestBluetooth();
  if(type==='ble')await p.requestBleLegacyLocation();
  return (type==='ble'?p.scanBle():p.listDevices({type})).then(r=>r.devices||[]);
 }
 if(type==='usb')return (await p.listDevices({type})).devices||[];
 if(type==='wifi')return [];
 throw Error('obd-transport-unsupported');
}
async function connect(opts){
 const p=client(),type=opts?.type;
 if(!['classic','ble','usb','wifi'].includes(type))throw Error('obd-transport-unsupported');
 if(type==='classic'||type==='ble')await p.requestBluetooth();
 if(type==='usb')await p.requestUsb({id:String(opts.id||'')});
 const data=await p.connect({
  type,
  id:(type==='classic'||type==='ble'||type==='usb')?String(opts.id||''):'',
  host:type==='wifi'?String(opts.host||''):'',
  port:type==='wifi'?Number(opts.port||35000):35000,
  baud:type==='usb'?Number(opts.baud||38400):38400,
  serialPort:type==='usb'?Number(opts.serialPort||0):0,
  insecure:type==='classic'&&opts.insecure===true
 });
 let closed=false;
 return {
  type:'native',label:data.label||type,
  async query(command,timeout=5000){
   if(closed)throw Error('obd-disconnected');
   root.AlTablohOBDCore.assertCommand(command);
   const out=await p.query({command,timeout});
   if(typeof out?.response!=='string')throw Error('obd-response-invalid');
   return out.response;
  },
  async close(){
   if(closed)return;
   closed=true;
   await p.disconnect();
  }
 };
}
async function cancelConnect(){
 if(!installed)return;
 await client().disconnect();
}
const api=Object.freeze({available,list,connect,cancelConnect});
if(typeof module==='object'&&module.exports)module.exports=api;
root.AlTablohOBDNative=api;
})(typeof globalThis!=='undefined'?globalThis:this);
