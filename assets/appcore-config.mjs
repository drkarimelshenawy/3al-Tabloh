const platform=globalThis.Capacitor?.isNativePlatform?.()?'android':'web';
const key='appcore:v1:altabloh:'+platform;
const defaults=()=>({revision:0,maintenance:false,flags:{},source:'local'});
function validate(v,now=Date.now()){
 if(!v||v.schemaVersion!==1||v.projectId!=='altabloh'||v.platform!==platform||!Number.isSafeInteger(v.revision)||v.revision<1||!Number.isSafeInteger(v.expiresAt)||v.expiresAt<=now||v.expiresAt>now+86400000||typeof v.maintenance!=='boolean'||!v.flags||typeof v.flags!=='object'||Array.isArray(v.flags)||Object.keys(v.flags).length>50||Object.entries(v.flags).some(([k,b])=>!/^[a-z][a-z0-9_]{0,39}$/.test(k)||['constructor','prototype'].includes(k)||typeof b!=='boolean'))throw Error('Invalid configuration');
 return v;
}
let current=defaults();
export function config(){try{return structuredClone(validate(current));}catch{return defaults();}}
export async function refresh(){
 let cached,revision=0;
 try{revision=Number(localStorage.getItem(key+':revision'))||0;cached=validate(JSON.parse(localStorage.getItem(key)));if(cached.revision<revision)cached=undefined;}catch{}
 current=cached?{...cached,source:'cache'}:defaults();
 try{
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5000);
 try{const r=await fetch('https://appcore-poc.dr-karimelshenawy.workers.dev/api/v1/apps/altabloh/'+platform+'/config',{credentials:'omit',redirect:'error',cache:'no-store',signal:controller.signal});
 if(!r.ok)throw Error('Unavailable');const raw=await r.text();if(raw.length>16384)throw Error('Oversized');const v=validate(JSON.parse(raw));if(v.revision<Math.max(revision,cached?.revision||0))throw Error('Rollback');
 current={...v,source:'network'};try{localStorage.setItem(key,JSON.stringify(v));localStorage.setItem(key+':revision',String(v.revision));}catch{}
 }finally{clearTimeout(timer);}
 }catch{}
 return config();
}
globalThis.AppCoreConfig=Object.freeze({get:config,refresh});
void refresh();
