const platform=globalThis.Capacitor?.isNativePlatform?.()?'android':'web';
const baseKey='appcore:v1:altabloh:'+platform;
export function pilotScope(){try{return platform==='android'&&/^[a-f0-9]{64}$/.test(localStorage.getItem('appcore:pilot:token')||'')}catch{return false}}
const storageKey=pilot=>baseKey+(pilot?':pilot':'');
const defaults=()=>({revision:0,maintenance:false,flags:{},source:'local'});
function validate(v,pilot=pilotScope(),now=Date.now()){
 if(!v||Object.keys(v).sort().join(',')!=='expiresAt,flags,maintenance,platform,projectId,revision,schemaVersion'||v.schemaVersion!==1||v.projectId!=='altabloh'||v.platform!==platform||!Number.isSafeInteger(v.revision)||v.revision<1||!Number.isSafeInteger(v.expiresAt)||(!(!pilot&&v.expiresAt===0)&&(v.expiresAt<=now||v.expiresAt>now+86400000))||typeof v.maintenance!=='boolean'||!v.flags||typeof v.flags!=='object'||Array.isArray(v.flags)||Object.keys(v.flags).length>50||Object.entries(v.flags).some(([k,b])=>!/^[a-z][a-z0-9_]{0,39}$/.test(k)||['constructor','prototype'].includes(k)||typeof b!=='boolean'))throw Error('Invalid configuration');
 return v;
}
let current=defaults(),currentPilot=null,pending=null,pendingPilot=null;
export function config(){if(currentPilot!==pilotScope())return defaults();try{validate(Object.fromEntries(Object.entries(current).filter(([k])=>k!=='source')));return structuredClone(current);}catch{return defaults();}}
export function refresh(){const pilot=pilotScope();if(pending){if(pendingPilot===pilot)return pending;return pending.then(()=>refresh())}pendingPilot=pilot;pending=load(pilot).then(v=>{announce();return v}).finally(()=>{pending=null;pendingPilot=null});return pending;}
async function load(pilot){
 const key=storageKey(pilot);
 let cached,revision=0;
 try{revision=Number(localStorage.getItem(key+':revision'))||0;cached=validate(JSON.parse(localStorage.getItem(key)),pilot);if(cached.revision<revision)cached=undefined;}catch{}
 if(pilotScope()!==pilot)return defaults();currentPilot=pilot;current=cached?{...cached,source:'cache'}:defaults();
 try{
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5000);
 try{const r=await fetch('https://appcore-poc.dr-karimelshenawy.workers.dev/api/v1/'+(pilot?'pilot/':'')+'apps/altabloh/'+platform+'/config'+(pilot?'':'?persistent=1'),{credentials:'omit',redirect:'error',cache:'no-store',signal:controller.signal});
 if(!r.ok)throw Error('Unavailable');const raw=await r.text();if(raw.length>16384)throw Error('Oversized');const v=validate(JSON.parse(raw),pilot);if(v.revision<Math.max(revision,cached?.revision||0)||(cached&&v.revision===cached.revision&&(v.maintenance!==cached.maintenance||JSON.stringify(Object.entries(v.flags).sort())!==JSON.stringify(Object.entries(cached.flags).sort()))))throw Error('Rollback');
 if(pilotScope()!==pilot)return defaults();currentPilot=pilot;current={...v,source:'network'};try{localStorage.setItem(key,JSON.stringify(v));localStorage.setItem(key+':revision',String(v.revision));}catch{}
 }finally{clearTimeout(timer);}
 }catch{}
 return config();
}
function announce(){try{globalThis.dispatchEvent?.(new Event('appcore-config-change'))}catch{}}
globalThis.AppCoreConfig=Object.freeze({get:config,refresh,maintenance:()=>config().maintenance,flag:key=>Object.hasOwn(config().flags,key)&&config().flags[key]===true});
// Refresh on foreground return and network recovery without blocking local features.
function refreshWhenVisible(){
 if(globalThis.document?.visibilityState==='visible')void refresh();
}
globalThis.document?.addEventListener('visibilitychange',refreshWhenVisible);
globalThis.addEventListener?.('online',refreshWhenVisible);
globalThis.addEventListener?.('appcore-pilot-change',()=>{current=defaults();currentPilot=null;announce();void refresh()});
if(typeof document!=='undefined')void refresh();
