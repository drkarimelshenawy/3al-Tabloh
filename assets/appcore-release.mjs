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
// Require the same current V2 policy before and after native download. No legacy fallback.
export function sameRelease(a,b){
 return !!a&&!!b&&['code','version','url','sha256','signerSha256','size','revision'].every(k=>a[k]===b[k]);
}
export async function downloadVerifiedRelease(release,onProgress=()=>{}){
 const cap=globalThis.Capacitor,app=cap?.Plugins?.App,plugin=cap?.Plugins?.TablohAppCore;
 if(!cap?.isNativePlatform?.()||!app?.getInfo||!plugin?.downloadVerifiedUpdate||!plugin?.addListener)throw Error('Native download unavailable');
 const code=Number((await app.getInfo()).build);
 const latest=async()=>{const r=await readSimpleRelease(code);if(r.kind!=='available'||!sameRelease(r.release,release))throw Error('Release policy changed');return r.release};
 const approved=await latest();
 const listener=await plugin.addListener('updateDownloadProgress',e=>{
  if(e?.sha256===approved.sha256&&e.total===approved.size&&Number.isSafeInteger(e.downloaded)&&e.downloaded>=0&&e.downloaded<=e.total){
   try{onProgress(e.downloaded,e.total)}catch{}
  }
 });
 try{
  const result=await plugin.downloadVerifiedUpdate({...approved,confirm:true});
  if(result?.verified!==true||result.sha256!==approved.sha256||result.code!==approved.code||result.size!==approved.size)throw Error('Native verification failed');
  await latest();
  return result;
 }finally{try{await listener?.remove()}catch{}}
}
// Read only a snapshot for the selected V2 release. This never starts a transfer.
export async function verifiedReleaseDownloadStatus(release){
 const plugin=globalThis.Capacitor?.Plugins?.TablohAppCore;
 if(!plugin?.verifiedUpdateDownloadStatus||!release?.sha256||!Number.isSafeInteger(release.size))return null;
 const r=await plugin.verifiedUpdateDownloadStatus({sha256:release.sha256,code:release.code,size:release.size,revision:release.revision});
 if(r?.sha256!==release.sha256||r.total!==release.size||!Number.isSafeInteger(r.downloaded)||
    r.downloaded<0||r.downloaded>r.total||!['idle','downloading','waiting','verifying','ready','partial','failed'].includes(r.status)||
    (['ready','verifying'].includes(r.status)&&r.downloaded!==r.total))return null;
 return r;
}
// Explicit install action only; Android must still ask the user to confirm.
export async function installVerifiedRelease(release){
 const cap=globalThis.Capacitor,app=cap?.Plugins?.App,plugin=cap?.Plugins?.TablohAppCore;
 if(!cap?.isNativePlatform?.()||!app?.getInfo||!plugin?.installVerifiedUpdate)throw Error('Native installer unavailable');
 const code=Number((await app.getInfo()).build);
 const r=await readSimpleRelease(code);
 if(r.kind!=='available'||!sameRelease(r.release,release))throw Error('Release policy changed');
 const result=await plugin.installVerifiedUpdate({...r.release,confirm:true});
 if(!['permission_required','installer_opened'].includes(result?.status))throw Error('Invalid installer response');
 return result.status;
}
// A notice must resolve to that exact active V2 build; never fall back to legacy.
export async function checkNativeForegroundRelease(options){
 const cap=globalThis.Capacitor,app=cap?.Plugins?.App;
 if(!cap?.isNativePlatform?.()||!app?.getInfo)return null;
 const installed=Number((await app.getInfo()).build);
 const result=await readSimpleRelease(installed,options);
 return result.kind==='available'?result.release:null;
}
export async function checkNativeNotice(code,options){
 const cap=globalThis.Capacitor,app=cap?.Plugins?.App;
 if(!cap?.isNativePlatform?.()||!app?.getInfo||!Number.isSafeInteger(code)||code<1||code>2100000000)return null;
 const installed=Number((await app.getInfo()).build);
 const result=await readSimpleRelease(installed,options);
 return result.kind==='available'&&result.release.code===code?result.release:null;
}
globalThis.TablohAppCoreUpdate=Object.freeze({checkNotice:checkNativeNotice,checkForeground:checkNativeForegroundRelease,check:()=>checkNativeUpdate(false),checkPilot:()=>checkNativeUpdate(true),download:downloadVerifiedRelease,downloadStatus:verifiedReleaseDownloadStatus,install:installVerifiedRelease});
