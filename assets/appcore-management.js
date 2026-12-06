/* Published operating settings only. The public endpoint sends no user data. */
(function(root){'use strict';
 const endpoint='https://appcore-poc.dr-karimelshenawy.workers.dev/api/v1/apps/altabloh/management';
 const key='3al-tabloh:appcore-management:v1';
 const names=['petrol80','petrol92','petrol95','diesel','cng'];
 const defaults=Object.freeze({assistant:'beta',drive:'on',autohome:'on'});
 const allowed={assistant:['hidden','off','beta','final'],drive:['hidden','off','on'],autohome:['hidden','off','on']};
 const safeInt=value=>Number.isSafeInteger(value)&&value>=0;
 const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
 function decode(raw){
  if(!object(raw)||raw.schemaVersion!==1||!safeInt(raw.revision)||!object(raw.features))return null;
  const features={};
  for(const section of Object.keys(defaults)){
   const state=raw.features[section];if(!allowed[section].includes(state))return null;features[section]=state;
  }
  let fuel=null;
  if(raw.fuel!==null){
   const row=raw.fuel;
   if(!object(row)||!safeInt(row.revision)||row.revision<1||!safeInt(row.publishedAt)||row.publishedAt<1||
    !safeInt(row.effectiveAt)||row.effectiveAt<1||!object(row.prices))return null;
   const prices={};
   for(const name of names){
    const amount=row.prices[name];
    if(typeof amount!=='number'||!Number.isFinite(amount)||amount<=0||amount>99999)return null;
    prices[name]=amount;
   }
   fuel=Object.freeze({revision:row.revision,publishedAt:row.publishedAt,effectiveAt:row.effectiveAt,prices:Object.freeze(prices)});
  }
  return Object.freeze({schemaVersion:1,revision:raw.revision,fuel,features:Object.freeze(features)});
 }
 let value=null,pending=null,lastAttempt=0;
 function accept(next,{persist=false,announce=false}={}){
  if(!next||value&&next.revision<=value.revision)return;
  // A feature change must never roll the independent tariff revision back.
  if(value?.fuel&&(!next.fuel||next.fuel.revision<value.fuel.revision))return;
  if(value?.fuel&&next.fuel.revision===value.fuel.revision&&JSON.stringify(next.fuel)!==JSON.stringify(value.fuel))return;
  value=next;
  if(persist)try{root.localStorage.setItem(key,JSON.stringify(next))}catch{}
  if(announce)root.dispatchEvent(new Event('tabloh-management-change'));
 }
 function loadCache(announce=false){
  try{accept(decode(JSON.parse(root.localStorage.getItem(key)||'null')),{announce})}catch{}
 }
 loadCache();
 async function fetchLatest(){
  try{
   const r=await root.fetch(endpoint,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(4500)});
   if(!r.ok)return value;
   const raw=await r.text();if(raw.length>16384)return value;
   loadCache(true);accept(decode(JSON.parse(raw)),{persist:true,announce:true});
  }catch{}return value;
 }
 function refresh({force=false}={}){
  if(pending)return pending;
  const now=Date.now();if(!force&&lastAttempt&&now-lastAttempt<30000)return Promise.resolve(value);
  lastAttempt=now;pending=fetchLatest().finally(()=>{pending=null});return pending;
 }
 function status(section){
  return Object.hasOwn(defaults,section)?(value?.features[section]??defaults[section]):'hidden';
 }
 root.TablohManagement=Object.freeze({get:()=>value,refresh,status,allowed(section){return ['on','beta','final'].includes(status(section))}});
 root.addEventListener('storage',event=>{if(event.key===key)loadCache(true)});
 root.addEventListener('online',()=>void refresh({force:true}));
 root.addEventListener('pageshow',event=>{if(event.persisted)void refresh({force:true})});
 root.document.addEventListener('visibilitychange',()=>{if(root.document.visibilityState==='visible')void refresh()});
 // Keep an already open, foreground dashboard current even when OS push is unavailable.
 root.setInterval?.(()=>{if(root.document.visibilityState==='visible')void refresh()},300000);
 void refresh();
})(window);
