/* Shared explicit PWA update gate; usable from Window, ServiceWorker and Node. */
(function(root){
'use strict';
const endpoint='https://firestore.googleapis.com/v1/projects/appcore-2026/databases/(default)/documents/simpleReleases/altabloh_web_production';
const markerUrl='https://al-tabloh.web.app/version.json';
function marker(versionName){
 if(typeof versionName!=='string'||!/^(0|[1-9]\d?)(\.(0|[1-9]\d?)){2,3}$/.test(versionName))throw Error('Invalid version');
 const [a,b,c,d=0]=versionName.split('.').map(Number),versionCode=a*1000000+b*10000+c*100+d;
 if(versionCode<1)throw Error('Invalid version code');
 return {schemaVersion:2,projectId:'altabloh',platform:'web',versionCode,versionName};
}
function cacheMarker(cache){
 const m=/^3al-tabloh-v([\d.]+)-r\d+$/.exec(cache);
 if(!m)throw Error('Invalid worker cache version');
 return marker(m[1]);
}
function validMarker(m){
 try{const expected=marker(m.versionName);return Object.keys(expected).every(k=>m[k]===expected[k]);}catch{return false}
}
function same(a,b){return validMarker(a)&&validMarker(b)&&a.versionCode===b.versionCode&&a.versionName===b.versionName}
function approved(fields,current,waiting,now){
 if(!validMarker(current)||!validMarker(waiting)||waiting.versionCode<=current.versionCode)return false;
 const s=k=>fields?.[k]?.stringValue;
 const n=k=>{const v=fields?.[k]?.integerValue;return typeof v==='string'&&/^(0|[1-9]\d*)$/.test(v)&&Number.isSafeInteger(Number(v))?Number(v):NaN};
 return n('schemaVersion')===2&&s('projectId')==='altabloh'&&s('platform')==='web'&&s('channel')==='production'&&s('state')==='published'&&n('revision')>0&&fields?.stopped?.booleanValue===false
 &&s('mode')==='optional'&&n('minimumVersion')>=0&&n('minimumVersion')<=current.versionCode&&n('availableAt')>=0&&n('availableAt')<=now&&n('mandatoryAt')>=0
 &&n('versionCode')===waiting.versionCode&&s('versionName')===waiting.versionName&&s('url')===markerUrl&&s('sha256')===''&&s('signerSha256')===''&&n('size')===0;
}
async function canActivate(current,waiting,{fetchImpl=root.fetch,now=Date.now(),signal}={}){
 try{
  const opts={credentials:'omit',redirect:'error',cache:'no-store',signal};
  const policy=await fetchImpl(endpoint,opts);
  if(!policy.ok||!approved((await policy.json()).fields,current,waiting,now))return false;
  const deployed=await fetchImpl(markerUrl,opts);
  return deployed.ok&&same(await deployed.json(),waiting);
 }catch{return false}
}
const api=Object.freeze({marker,cacheMarker,validMarker,same,approved,canActivate});
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.TablohWebUpdatePolicy=api;
})(globalThis);
