import {controlScope} from './appcore-scope.mjs';
const platform=globalThis.Capacitor?.isNativePlatform?.()?'android':'web';
const baseKey='appcore:v1:altabloh:'+platform;
export function pilotScope(){return controlScope({native:platform==='android'})==='pilot'}
const storageKey=pilot=>baseKey+(pilot?':pilot':'');
const defaults=()=>({revision:0,maintenance:false,flags:{},source:'local'});
function validate(v,now=Date.now()){
 if(!v||Object.keys(v).sort().join(',')!=='expiresAt,flags,maintenance,platform,projectId,revision,schemaVersion'||v.schemaVersion!==1||v.projectId!=='altabloh'||v.platform!==platform||!Number.isSafeInteger(v.revision)||v.revision<1||!Number.isSafeInteger(v.expiresAt)||v.expiresAt<=now||v.expiresAt>now+86400000||typeof v.maintenance!=='boolean'||!v.flags||typeof v.flags!=='object'||Array.isArray(v.flags)||Object.keys(v.flags).length>50||Object.entries(v.flags).some(([k,b])=>!/^[a-z][a-z0-9_]{0,39}$/.test(k)||['constructor','prototype'].includes(k)||typeof b!=='boolean'))throw Error('Invalid configuration');
 return v;
}
let current=defaults(),currentPilot=null,pending=null,epoch=0;
function observeScope(force=false){
 const pilot=pilotScope();
 if(force||currentPilot!==pilot){epoch++;pending?.controller.abort();pending=null;currentPilot=pilot;current=defaults()}
 return pilot;
}
function isCurrent(ticket,pilot){return observeScope()===pilot&&ticket===epoch}
export function config(){observeScope();try{validate(Object.fromEntries(Object.entries(current).filter(([k])=>k!=='source')));return structuredClone(current);}catch{return defaults();}}
export function refresh(){
 const pilot=observeScope();if(pending)return pending.promise;
 const request={ticket:epoch,controller:new AbortController(),promise:null};
 pending=request;
 request.promise=Promise.resolve().then(()=>load(pilot,request)).finally(()=>{if(pending===request)pending=null});
 return request.promise;
}
async function load(pilot,{ticket,controller}){
 if(!isCurrent(ticket,pilot))return defaults();
 const key=storageKey(pilot);let cached,revision=0;
 try{revision=Number(localStorage.getItem(key+':revision'))||0;cached=validate(JSON.parse(localStorage.getItem(key)));if(cached.revision<revision)cached=undefined;}catch{}
 current=cached?{...cached,source:'cache'}:defaults();
 const timer=setTimeout(()=>controller.abort(),5000);
 try{
  const r=await fetch('https://appcore-poc.dr-karimelshenawy.workers.dev/api/v1/'+(pilot?'pilot/':'')+'apps/altabloh/'+platform+'/config',{credentials:'omit',redirect:'error',cache:'no-store',signal:controller.signal});
  if(!r.ok)throw Error('Unavailable');const raw=await r.text();if(raw.length>16384)throw Error('Oversized');const v=validate(JSON.parse(raw));if(v.revision<Math.max(revision,cached?.revision||0))throw Error('Rollback');
  if(controller.signal.aborted||!isCurrent(ticket,pilot))return defaults();current={...v,source:'network'};try{localStorage.setItem(key,JSON.stringify(v));localStorage.setItem(key+':revision',String(v.revision));}catch{}
 }catch{}finally{clearTimeout(timer)}
 return isCurrent(ticket,pilot)?config():defaults();
}
globalThis.AppCoreConfig=Object.freeze({get:config,refresh,maintenance:()=>config().maintenance,flag:key=>Object.hasOwn(config().flags,key)&&config().flags[key]===true});
// Auto-start only in the application, never on a server/test module import.
if(typeof document!=='undefined'){
 const refreshWhenVisible=()=>{if(document.visibilityState==='visible')void refresh()};
 document.addEventListener('visibilitychange',refreshWhenVisible);
 globalThis.addEventListener?.('online',refreshWhenVisible);
 globalThis.addEventListener?.('appcore-pilot-change',()=>{observeScope(true);void refresh()});
 void refresh();
}
