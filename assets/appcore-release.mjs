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
  if(pilot&&(version!=='PILOT-ONLY'||link.href!=='https://appcore-2026.web.app/'))throw Error('Invalid pilot fixture');
  return code>currentCode?{code,version,url:link.href}:null;
 }finally{clearTimeout(timer);}
}
export function checkOptionalRelease(currentCode,options){return lookupRelease(currentCode,options)}
export function checkPilotRelease(currentCode,options){return lookupRelease(currentCode,options,true)}
export async function readSimpleRelease(currentCode,{fetchImpl=globalThis.fetch,timeoutMs=5000,now=Date.now()}={}){
 if(!Number.isSafeInteger(currentCode)||currentCode<1||currentCode>2100000000)throw Error('Invalid installed build');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{
  const response=await fetchImpl('https://firestore.googleapis.com/v1/projects/appcore-2026/databases/(default)/documents/simpleReleases/altabloh_android_production',{credentials:'omit',redirect:'error',cache:'no-store',signal:controller.signal});
  if(response.status===404)return {kind:'absent'};
  if(!response.ok)throw Error('SIMPLE release lookup unavailable');
  const f=(await response.json())?.fields;
  const str=k=>f?.[k]?.stringValue;
  const int=k=>{const v=f?.[k]?.integerValue;return typeof v==='string'&&/^(0|[1-9]\d*)$/.test(v)&&Number.isSafeInteger(Number(v))?Number(v):NaN};
  const bool=k=>f?.[k]?.booleanValue;
  const revision=int('revision'),code=int('versionCode'),minimum=int('minimumVersion'),available=int('availableAt'),mandatory=int('mandatoryAt'),size=int('size'),version=str('versionName'),sha256=str('sha256'),signerSha256=str('signerSha256'),mode=str('mode');
  if(int('schemaVersion')!==2||str('projectId')!=='altabloh'||str('platform')!=='android'||str('channel')!=='production'||str('state')!=='published'||!(revision>0)||!(code>0&&code<=2100000000)||!(minimum>=0&&minimum<=code)||!(available>=0&&mandatory>=0)||!(size>0)||typeof version!=='string'||!version.trim()||version.length>50||typeof sha256!=='string'||!/^[a-f0-9]{64}$/.test(sha256)||typeof signerSha256!=='string'||!/^[a-f0-9]{64}$/.test(signerSha256)||typeof bool('stopped')!=='boolean'||!['optional','required','deadline','scheduled'].includes(mode))throw Error('Invalid SIMPLE release');
  // A stopped policy is authoritative; never fall back to an old publication.
  if(bool('stopped')||code<=currentCode||available>now)return {kind:'none'};
  // Until the verified native installer is implemented, expose optional manual downloads only.
  if(mode!=='optional'||currentCode<minimum)throw Error('Verified native update required');
  const url=new URL(str('url'));
  if(url.origin!=='https://github.com'||url.username||url.password||url.search||url.hash||!/^\/drkarimelshenawy\/(?:3al-Tabloh|AppCore)\/releases\/download\/[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+\.apk$/i.test(url.pathname))throw Error('Invalid SIMPLE APK URL');
  return {kind:'available',release:{code,version,url:url.href,sha256,signerSha256,size,revision}};
 }finally{clearTimeout(timer)}
}
export async function checkNativeUpdate(pilot=false){
 const app=globalThis.Capacitor?.Plugins?.App;
 if(!globalThis.Capacitor?.isNativePlatform?.()||!app?.getInfo)throw Error('Native version unavailable');
 const info=await app.getInfo(),code=Number(info.build);
 if(pilot===true)return checkPilotRelease(code);
 const result=await readSimpleRelease(code);
 // Compatibility only when the new document is explicitly absent. Errors or stopped policies never fall back.
 if(result.kind==='absent')return checkOptionalRelease(code);
 return result.kind==='available'?result.release:null;
}
globalThis.TablohAppCoreUpdate=Object.freeze({check:()=>checkNativeUpdate(false),checkPilot:()=>checkNativeUpdate(true)});
