const ENDPOINT='https://firestore.googleapis.com/v1/projects/appcore-2026/databases/(default)/documents/publishedReleases/3al-tabloh';
async function lookupRelease(currentCode,{fetchImpl=globalThis.fetch,timeoutMs=5000}={},pilot=false){
 if(!Number.isSafeInteger(currentCode)||currentCode<0)throw Error('Invalid installed build');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{
  const response=await fetchImpl(pilot?ENDPOINT.replace('/publishedReleases/','/pilotReleases/'):ENDPOINT,{credentials:'omit',redirect:'error',cache:'no-store',signal:controller.signal});
  if(response.status===404)return null;
  if(!response.ok)throw Error('Release lookup unavailable');
  const fields=(await response.json()).fields||{};
  const code=Number(fields.code?.integerValue);
  const version=fields.version?.stringValue;
  const link=new URL(fields.url?.stringValue);
  if(fields.appId?.stringValue!=='3al-tabloh'||fields.mandatory?.booleanValue!==false||
     !Number.isSafeInteger(code)||code<1||code>2100000000||
     typeof version!=='string'||!version.trim()||version.length>50||
     link.protocol!=='https:'||link.username||link.password)throw Error('Invalid release');
  if(pilot&&(code!==2100000000||version!=='PILOT-ONLY'||link.href!=='https://appcore-2026.web.app/'))throw Error('Invalid pilot fixture');
  return code>currentCode?{code,version,url:link.href}:null;
 }finally{clearTimeout(timer);}
}
export function checkOptionalRelease(currentCode,options){return lookupRelease(currentCode,options)}
export function checkPilotRelease(currentCode,options){return lookupRelease(currentCode,options,true)}
export async function checkNativeUpdate(pilot=false){
 const app=globalThis.Capacitor?.Plugins?.App;
 if(!globalThis.Capacitor?.isNativePlatform?.()||!app?.getInfo)throw Error('Native version unavailable');
 const info=await app.getInfo(),code=Number(info.build);
 return pilot===true?checkPilotRelease(code):checkOptionalRelease(code);
}
globalThis.TablohAppCoreUpdate=Object.freeze({check:()=>checkNativeUpdate(false),checkPilot:()=>checkNativeUpdate(true)});
