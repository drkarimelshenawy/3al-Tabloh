const key='appcore:pilot:token';
export function heartbeatRequest(token,code){
 if(!/^[a-f0-9]{64}$/.test(token)||!Number.isSafeInteger(code)||code<1||code>2100000000)throw Error('Invalid pilot credentials');
 return {writes:[{update:{name:'projects/appcore-2026/databases/(default)/documents/pairedDevices/altabloh/items/'+token,fields:{versionCode:{integerValue:String(code)}}},updateMask:{fieldPaths:['versionCode']},currentDocument:{exists:true},updateTransforms:[{fieldPath:'lastSeen',setToServerValue:'REQUEST_TIME'}]}]};
}
let busy=false,last=0;
async function heartbeat(){
 if(busy||Date.now()-last<3660000||document.visibilityState!=='visible')return;
 let token;try{token=localStorage.getItem(key)}catch{return}if(!token)return;
 busy=true;last=Date.now();
 try{
 const native=globalThis.Capacitor?.isNativePlatform?.();
 const code=native?Number((await globalThis.Capacitor.Plugins.App.getInfo()).build):1;
 const r=await fetch('https://firestore.googleapis.com/v1/projects/appcore-2026/databases/(default)/documents:commit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(heartbeatRequest(token,code)),credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)});
 return r.ok;
 }catch{return false}finally{busy=false}
}
if(typeof document!=='undefined'){
 const button=document.createElement('button');button.textContent='AppCore Pilot';button.style.cssText='position:fixed;bottom:90px;right:8px;z-index:1000';
 button.onclick=()=>{const token=prompt('Owner-issued pilot token (empty to disconnect)');if(token===null)return;if(token&&!/^[a-f0-9]{64}$/.test(token)){alert('Invalid token');return}try{if(token)localStorage.setItem(key,token);else localStorage.removeItem(key);last=0;void heartbeat()}catch{alert('Storage unavailable')}};
 document.body.append(button);document.addEventListener('visibilitychange',heartbeat);globalThis.addEventListener('online',heartbeat);void heartbeat();
}
