/* Explicit-user-action OBD transports. Data stays in this browser tab. */
(function(root){
'use strict';
const BLE_PROFILES=Object.freeze([
 {name:'vLinker 18F0',service:0x18f0,rx:0x2af0,tx:0x2af1},
 {name:'FFF0 serial',service:0xfff0,rx:0xfff1,tx:0xfff2},
 {name:'FFE0 serial',service:0xffe0,rx:0xffe1,tx:0xffe1},
 {name:'Nordic UART',service:'6e400001-b5a3-f393-e0a9-e50e24dcca9e',rx:'6e400003-b5a3-f393-e0a9-e50e24dcca9e',tx:'6e400002-b5a3-f393-e0a9-e50e24dcca9e'}
]);
const decode=new TextDecoder(),encode=new TextEncoder();
class PromptChannel{
 constructor(link){this.link=link;this.pending=null;this.closed=false;this.failed=false;this.stray='';}
 receive(bytes){
  if(this.closed)return;
  const chunk=typeof bytes==='string'?bytes:decode.decode(bytes,{stream:true});
  if(!this.pending){this.stray=(this.stray+chunk).slice(-512);return;}
  const p=this.pending;p.raw+=chunk;
  if(p.raw.length>16384)return this.fail(Error('obd-response-too-large'));
  const end=p.raw.indexOf('>');
  if(end>=0){this.pending=null;clearTimeout(p.timer);p.resolve(p.raw.slice(0,end));this.stray=p.raw.slice(end+1).slice(-512);}
 }
 fail(error){
  if(this.closed)return;this.closed=true;this.failed=true;
  const p=this.pending;this.pending=null;
  if(p){clearTimeout(p.timer);p.reject(error||Error('obd-disconnected'));}
  Promise.resolve(this.link.close()).catch(()=>{});
 }
 async query(cmd,timeoutMs=4500){
  root.AlTablohOBDCore.assertCommand(cmd);
  if(this.closed)throw Error('obd-disconnected');
  if(this.pending)throw Error('obd-busy');
  if(!Number.isFinite(timeoutMs)||timeoutMs<500||timeoutMs>35000)throw Error('obd-timeout-invalid');
  const wait=new Promise((resolve,reject)=>{
   const p={resolve,reject,raw:'',timer:null};
   p.timer=setTimeout(()=>this.fail(Error('obd-timeout')),timeoutMs);
   this.pending=p;
  });
  try{await this.link.write(encode.encode(cmd+'\r'));}
  catch(error){this.fail(error);}
  return wait;
 }
 async disconnect(){
  this.fail(Error('obd-disconnected'));
 }
}
async function serialLink(baud=38400){
 if(![9600,19200,38400,57600,115200,230400].includes(baud))throw Error('obd-invalid-baud-rate');
 if(!root.isSecureContext||!root.navigator?.serial?.requestPort)throw Error('obd-serial-unavailable');
 // Browser picker must remain directly inside an explicit click handler.
 const port=await root.navigator.serial.requestPort();
 try{await port.open({baudRate:baud});}
 catch(error){try{await port.close();}catch{}throw error;}
 let onData=()=>{},onFailure=()=>{},reader=null,closing=false;
 const pump=(async()=>{
  try{
   reader=port.readable.getReader();
   while(!closing){const {value,done}=await reader.read();if(done)break;if(value)onData(value);}
   if(!closing)onFailure(Error('obd-disconnected'));
  }catch(error){if(!closing)onFailure(error)}
  finally{try{reader?.releaseLock()}catch{}}
 })();
 return {
  type:'serial',label:'Bluetooth Classic / USB serial',
  setReceiver(fn,fail){onData=fn;onFailure=fail},
  async write(bytes){const writer=port.writable.getWriter();try{await writer.write(bytes)}finally{writer.releaseLock()}},
  async close(){
   if(closing)return;closing=true;
   try{await reader?.cancel()}catch{}
   try{await pump}catch{}
   try{await port.close()}catch{}
  }
 };
}
async function bleLink(){
 if(!root.isSecureContext||!root.navigator?.bluetooth?.requestDevice)throw Error('obd-ble-unavailable');
 const device=await root.navigator.bluetooth.requestDevice({acceptAllDevices:true,optionalServices:BLE_PROFILES.map(x=>x.service)});
 let onData=()=>{},onFailure=()=>{},rx=null,tx=null,profile=null,closed=false;
 const onDisconnect=()=>{if(!closed)onFailure(Error('obd-disconnected'))};
 device.addEventListener('gattserverdisconnected',onDisconnect);
 try{
  const server=await device.gatt.connect();
  for(const candidate of BLE_PROFILES){
   try{
    const service=await server.getPrimaryService(candidate.service);
    const receiver=await service.getCharacteristic(candidate.rx);
    const transmitter=await service.getCharacteristic(candidate.tx);
    if(!(receiver.properties.notify||receiver.properties.indicate))continue;
    if(!(transmitter.properties.write||transmitter.properties.writeWithoutResponse))continue;
    await receiver.startNotifications();
    rx=receiver;tx=transmitter;profile=candidate;break;
   }catch{/* Try next explicitly documented GATT profile. */}
  }
  if(!profile)throw Error('obd-ble-profile-unsupported');
  const notification=e=>{
   const v=e.target.value;onData(new Uint8Array(v.buffer,v.byteOffset,v.byteLength));
  };
  rx.addEventListener('characteristicvaluechanged',notification);
  return {
   type:'ble',label:device.name||profile.name,
   setReceiver(fn,fail){onData=fn;onFailure=fail},
   async write(bytes){
    // Common BLE ELM devices accept small command packets only.
    if(bytes.length>20)throw Error('obd-ble-packet-too-long');
    if(tx.properties.write&&tx.writeValueWithResponse)await tx.writeValueWithResponse(bytes);
    else if(tx.properties.writeWithoutResponse&&tx.writeValueWithoutResponse)await tx.writeValueWithoutResponse(bytes);
    else await tx.writeValue(bytes);
   },
   async close(){
    if(closed)return;closed=true;
    rx.removeEventListener('characteristicvaluechanged',notification);
    device.removeEventListener('gattserverdisconnected',onDisconnect);
    try{await rx.stopNotifications()}catch{}
    if(device.gatt.connected)device.gatt.disconnect();
   }
  };
 }catch(error){
  device.removeEventListener('gattserverdisconnected',onDisconnect);
  if(device.gatt?.connected)device.gatt.disconnect();
  throw error;
 }
}
async function connect(type,options={}){
 const link=type==='serial'?await serialLink(options?.baud):type==='ble'?await bleLink():null;
 if(!link)throw Error('obd-transport-unsupported');
 const channel=new PromptChannel(link);
 link.setReceiver(data=>channel.receive(data),error=>channel.fail(error));
 return {label:link.label,type:link.type,
  query:(cmd,timeout)=>channel.query(cmd,timeout),
  close:()=>channel.disconnect()};
}
const api=Object.freeze({connect,PromptChannel,BLE_PROFILES});
if(typeof module==='object'&&module.exports)module.exports=api;
root.AlTablohOBDTransport=api;
})(typeof globalThis!=='undefined'?globalThis:this);
