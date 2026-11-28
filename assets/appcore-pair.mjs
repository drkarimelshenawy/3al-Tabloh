import {previewWeb} from './appcore-scope.mjs';
const key='appcore:pilot:token';
const pattern=/^[a-f0-9]{64}$/;
export function heartbeatRequest(token,code){
 if(!pattern.test(token)||!Number.isSafeInteger(code)||code<1||code>2100000000)throw Error('Invalid pilot credentials');
 return {writes:[{update:{name:'projects/appcore-2026/databases/(default)/documents/pairedDevices/altabloh/items/'+token,fields:{versionCode:{integerValue:String(code)}}},updateMask:{fieldPaths:['versionCode']},currentDocument:{exists:true},updateTransforms:[{fieldPath:'lastSeen',setToServerValue:'REQUEST_TIME'}]}]};
}
export function versionCode(version){
 if(typeof version!=='string'||!/^\d{1,2}(\.\d{1,2}){3}$/.test(version))throw Error('Invalid four-part version');
 const [a,b,c,d]=version.split('.').map(Number),code=a*1000000+b*10000+c*100+d;
 if(code<1)throw Error('Invalid version');return code;
}
// Reusable, injected state machine: only a successful server response suppresses an hour of requests.
export function createPilotHeartbeat({getToken,getCode,send,visible=()=>true,clock=()=>Date.now()}){
 let busy=false,next=0,generation=0,status='idle';
 const reset=()=>{generation++;next=0;status='idle'};
 async function run(){
  if(busy||clock()<next||!visible())return false;
  let token;try{token=getToken()}catch{return false}if(!pattern.test(token||''))return false;
  busy=true;const ticket=generation;status='pending';let ok=false;
  try{const code=await getCode();if(ticket!==generation)return false;ok=Boolean(await send(heartbeatRequest(token,code)));return ok;}
  catch{return false}
  finally{busy=false;if(ticket===generation){next=clock()+(ok?3660000:60000);status=ok?'accepted':'retry'}else void run()}
 }
 return Object.freeze({run,reset,status:()=>status});
}
// This marker is synchronized with package.json by the guarded installation script.
const webVersion='1.0.3.1';
const runner=createPilotHeartbeat({
 getToken:()=>previewWeb()?null:localStorage.getItem(key),visible:()=>document.visibilityState==='visible',
 getCode:async()=>globalThis.Capacitor?.isNativePlatform?.()?Number((await globalThis.Capacitor.Plugins.App.getInfo()).build):versionCode(webVersion),
 send:async body=>{const r=await fetch('https://firestore.googleapis.com/v1/projects/appcore-2026/databases/(default)/documents:commit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)});return r.ok}
});
export function setPilotToken(token){
 if(previewWeb())throw Error('Pairing is disabled on Web preview');
 if(typeof token!=='string'||(token!==''&&!pattern.test(token)))throw Error('Invalid pilot token');
 if(token)localStorage.setItem(key,token);else localStorage.removeItem(key);
 runner.reset();if(typeof document!=='undefined'){globalThis.dispatchEvent(new Event('appcore-pilot-change'));void runner.run()}
 return Boolean(token);
}
export function isPaired(){try{return !previewWeb()&&pattern.test(localStorage.getItem(key)||'')}catch{return false}}
globalThis.TablohPilot=Object.freeze({setToken:setPilotToken,isPaired,status:runner.status});
if(typeof document!=='undefined'){
 document.addEventListener('visibilitychange',runner.run);
 globalThis.addEventListener('online',runner.run);
 // No network requests without a valid locally stored owner-issued token.
 globalThis.setInterval(()=>{void runner.run()},60000);
 void runner.run();
}
