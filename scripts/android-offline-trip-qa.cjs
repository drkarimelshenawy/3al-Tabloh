'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {execFileSync} = require('node:child_process');
const pkg = 'com.altabloh.app', port = 18769, id = 'cairo-suez-balanced-v1';
const dir = path.resolve('offline-data',id);
const manifest = JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')));
const names = new Set(manifest.chunks.map(chunk=>chunk.file));
const adb = (...args)=>execFileSync('adb',args,{encoding:'utf8',timeout:args[0]==='install'?120000:25000}).trim();
const wait = ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(label,probe,ms=45000) {
 const end=Date.now()+ms;
 let last;
 while(Date.now()<end){try{const value=await probe();if(value)return value}catch(e){last=e}await wait(350)}
 throw Error(label+' timed out'+(last?' · '+last.message:''));
}
function network(enabled){
 for(const type of ['wifi','data'])adb('shell','svc',type,enabled?'enable':'disable');
}
async function connect(){
 const name=await until('WebView',()=>{
  const pid=adb('shell','pidof','-s',pkg);
  const socket='webview_devtools_remote_'+pid;
  return /^\d+$/.test(pid)&&adb('shell','cat','/proc/net/unix').includes('@'+socket)&&socket;
 });
 const local=adb('forward','tcp:0','localabstract:'+name);
 const target=await until('Drive Mode document',async()=>{
  const response=await fetch('http://127.0.0.1:'+local+'/json/list',{signal:AbortSignal.timeout(2000)});
  return (await response.json()).find(t=>t.type==='page'&&t.url.includes('cockpit/index.html?mode=drive'));
 });
 const ws=new WebSocket(target.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
 let seq=0;
 const pending=new Map();
 ws.onmessage=({data})=>{
  const message=JSON.parse(data);
  if(message.method==='Page.javascriptDialogOpening')void call('Page.handleJavaScriptDialog',{accept:true});
  const handler=pending.get(message.id);
  if(handler){pending.delete(message.id);handler(message)}
 };
 function call(method,params={}){
  const id=++seq;
  return new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>{pending.delete(id);reject(Error(method+' timed out'))},150000);
   pending.set(id,m=>{clearTimeout(timeout);if(m.error)reject(Error(m.error.message));else resolve(m.result)});
   ws.send(JSON.stringify({id,method,params}));
  });
 }
 await call('Page.enable');
 return {
  command:call,
  async evaluate(expression){
   const result=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
   if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);
   return result.result.value;
  },
  close(){ws.close();adb('forward','--remove','tcp:'+local)}
 };
}
async function main(){
 assert.equal(adb('shell','getprop','ro.kernel.qemu'),'1');
 console.log('[offline-trip] install debug APK');
 adb('install','--no-streaming','-r','-g','android/app/build/outputs/apk/debug/app-debug.apk');
 console.log('[offline-trip] launch Drive Mode');
 adb('shell','settings','put','secure','immersive_mode_confirmations','confirmed');
 adb('shell','input','keyevent','82');
 adb('shell','am','start','-W','-a',pkg+'.action.OPEN_DRIVE','-n',pkg+'/.MainActivity');
 const cdp=await connect();
 const calls=[],cutAfter=manifest.chunks[2].file;
 let interrupt=true;
 const server=http.createServer((req,res)=>{
  const prefix='/offline-data/'+id+'/';
  const filename=req.url.startsWith(prefix)&&req.url.slice(prefix.length);
  if(!names.has(filename)){res.writeHead(404);res.end();return}
  calls.push(filename);
  if(interrupt&&filename===cutAfter){
   res.destroy();
   return;
  }
  const file=path.join(dir,filename);
  res.writeHead(200,{'Content-Length':fs.statSync(file).size,'Content-Type':'application/octet-stream'});
  fs.createReadStream(file).pipe(res);
 });
 try{
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve)});
  adb('reverse','tcp:'+port,'tcp:'+port);
  await until('native offline plugin',()=>cdp.evaluate("!!(window.Capacitor?.isPluginAvailable('TablohOfflineTrip') && window.TablohDriveNative?.plugin)"));
  await cdp.evaluate("window.tripQA = window.TablohDriveNative.plugin('TablohOfflineTrip'); true");
  const info=()=>cdp.evaluate('tripQA.info().then(result=>result.packages['+JSON.stringify(id)+'])');
  assert.equal((await info()).installed,false);
  console.log('[offline-trip] start first transfer');
  // Stop the forwarding tunnel and device radios at the first unverified chunk.
  const first=cdp.evaluate('tripQA.download('+JSON.stringify({packageId:id})+').then(()=>true,()=>false)');
  await until('verified prefix transfer',()=>calls.includes(cutAfter));
  adb('reverse','--remove','tcp:'+port);
  network(false);
  assert.equal(await first,false);
  const partial=await info();
  assert.ok(partial.received>=manifest.chunks[0].bytes && partial.received<partial.total);
  assert.equal(partial.installed,false);
  console.log('[offline-trip] verified partial bytes',partial.received);
  network(true);
  adb('reverse','tcp:'+port,'tcp:'+port);
  interrupt=false;
  const resumeAt=calls.length;
  await cdp.evaluate('tripQA.download('+JSON.stringify({packageId:id})+')');
  assert.equal(calls[resumeAt],cutAfter,'resume at first missing chunk');
  assert.equal(calls.filter(name=>name===manifest.chunks[0].file).length,1);
  const installed=await info();
  assert.equal(installed.installed,true);
  assert.equal(installed.received,54920954);
  adb('reverse','--remove','tcp:'+port);
  network(false);
  await until('offline Android WebView',()=>cdp.evaluate('!navigator.onLine'));
  const getRoute=async from=>{
   const start=Date.now();
   const result=await cdp.evaluate('(async()=>{const r=await tripQA.route('+JSON.stringify({packageId:id,from,to:[32.5498,29.9668],alternatives:false})+');const route=r.routes[0];return {code:r.code,meters:route.distance,vertices:route.geometry.coordinates.length,steps:route.legs[0].steps.length,origin:route.geometry.coordinates[0]}})()');
   assert.equal(result.code,'Ok');assert.ok(result.vertices>500&&result.steps>5);
   return {...result,milliseconds:Date.now()-start};
  };
  const route=await getRoute([31.2357,30.0444]);
  const reroute=await getRoute([31.233334,30.05]);
  assert.ok(Math.abs(route.meters-142644)<300);
  assert.ok(Math.abs(reroute.meters-142286)<300);
  assert.notDeepEqual(route.origin,reroute.origin);
  console.log('ANDROID_VALHALLA_OFFLINE '+JSON.stringify({partial:partial.received,bytes:installed.received,resumedAt:calls[resumeAt],route,reroute}));
  fs.writeFileSync('android-valhalla-route-result.json',JSON.stringify({route,reroute,partial:partial.received,bytes:installed.received,offline:true}));
  network(true);
  adb('reverse','tcp:'+port,'tcp:'+port);
  const profileStart=calls.length;
  await require('./android-offline-trip-navigation.cjs').downloadExtended({cdp,until});
  const extraChunks=calls.slice(profileStart);
  assert.ok(extraChunks.length>0 && extraChunks.every(n=>n.startsWith('map-extended.pmtiles.')),'wider map reuses verified graph');
  adb('reverse','--remove','tcp:'+port);
  network(false);
  await until('network disconnected again',()=>cdp.evaluate('!navigator.onLine'));
  await require('./android-offline-trip-navigation.cjs').driveOffline({adb,cdp,until});
  await cdp.evaluate("window.tripQA = window.TablohDriveNative.plugin('TablohOfflineTrip'); true");
  await cdp.evaluate('tripQA.remove('+JSON.stringify({packageId:id})+')');
  const removed=await info();
  assert.equal(removed.installed,false);
  assert.equal(removed.received,0);
  assert.equal(await cdp.evaluate('tripQA.download('+JSON.stringify({packageId:id,wifiOnly:true})+').then(()=>null,e=>e.message)'),'trip-wifi-unavailable');
  const evidence={device:adb('shell','getprop','ro.product.model'),sdk:adb('shell','getprop','ro.build.version.sdk'),partial:partial.received,bytes:installed.received,resumedAt:calls[resumeAt],route,reroute,offline:true,deleted:true,wifiOnlyWithoutWifi:true};
  fs.writeFileSync('android-offline-trip-result.json',JSON.stringify(evidence));
  console.log('ANDROID_OFFLINE_TRIP '+JSON.stringify(evidence));
 } catch (error) {
  console.error('[offline-trip] first failure; chunks requested: '+calls.length,error);
  try{console.error(adb('devices','-l'))}catch{}
  throw error;
 } finally {
  try{network(true)}catch(error){console.error('[offline-trip] emulator network cleanup unavailable: '+error.message)}
  try{adb('reverse','--remove','tcp:'+port)}catch{}
  try{cdp.close()}catch{}
  server.closeAllConnections();
  server.close();
 }
}
main().catch(error=>{console.error(error);process.exitCode=1});
