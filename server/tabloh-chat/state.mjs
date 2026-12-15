// Persistent state contract; tx must commit synchronously before returning.
import {normalizeServiceWrite} from './core.mjs';
function createState({tx,random,hash,clock=Date.now}){
 const cairoClock=new Intl.DateTimeFormat("en-GB",{timeZone:"Africa/Cairo",year:"numeric",month:"2-digit",day:"2-digit",weekday:"short",hour:"2-digit",hourCycle:"h23"});
 const day=86400000,reads=["vehicles","status","maintenance","fuel","expenses","reports","alerts","trips","diagnostics"];
 const scopeMap={vehicles:"vehicles:read",status:"vehicles:read",maintenance:"maintenance:read",fuel:"fuel:read",expenses:"expenses:read",reports:"reports:read",alerts:"alerts:read",trips:"trips:read",diagnostics:"diagnostics:read"};
 const validToken=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{43}$/.test(x);
 const validActor=x=>typeof x==="string"&&/^[1-9]\d{0,15}$/.test(x);
 const cleanText=(x,max)=>typeof x==="string"&&x.length<=max&&!/[\u0000-\u0008\u000b-\u001f]/.test(x);
 function prune(s,t){
  for(const [k,a] of Object.entries(s.accounts)){
   if(a.expires<=t){delete s.accounts[k];continue;}
   if(a.pair?.expires<=t)delete a.pair;
   if(a.deviceInvite?.expires<=t)delete a.deviceInvite;
   if(a.snapshot?.expires<=t)delete a.snapshot;
   a.intents=a.intents.filter(i=>i.expires>t);
  }
  s.outbox=s.outbox.filter(m=>m.expires>t);
  s.inbox=(s.inbox||[]).filter(m=>m.expires>t);
  s.seen=(s.seen||[]).filter(m=>m.expires>t);
 }
 function transact(fn){return tx(s=>{const t=clock();prune(s,t);return fn(s,t);});}
 function locate(s,token){
  if(!validToken(token))throw Error("unauthorized");const h=hash(token);
  for(const [key,a] of Object.entries(s.accounts)){
   if((a.primaryHash||key)===h)return {key,a,h,role:"primary"};
   if((a.devices||[]).includes(h))return {key,a,h,role:"secondary"};
   if(a.deviceInvite?.claim===h)return {key,a,h,role:"pending"};
  }return null;
 }
 function byToken(s,token,primary=true){const found=locate(s,token);if(!found||(primary&&found.role!=="primary")||found.role==="pending")throw Error("unauthorized");return [found.key,found.a,found.role];}
 function linked(s,c){const a=s.accounts[c.accountId];if(!a||a.actor!==c.actor?.actorId||a.linkId!==c.linkId)throw Error("unauthorized");return a;}
 function scopes(a){return [...new Set(reads.map(k=>scopeMap[k]).concat(a.write?["expenses:write"]:[],a.serviceWrite?["fuel:write","maintenance:write"]:[]))];}
 function allowed(a,kind){return kind==="refuel"||kind==="repair"?a.serviceWrite===true:a.write===true;}
 function remove(s,key){const a=s.accounts[key];if(a?.actor)s.outbox=s.outbox.filter(m=>m.actorId!==a.actor);delete s.accounts[key];}
 const api={
  start(token){return transact((s,t)=>{
   if(!validToken(token))throw Error("unauthorized");const key=hash(token);
   if(s.accounts[key]?.actor||locate(s,token)?.role==="secondary"||locate(s,token)?.role==="pending"||(locate(s,token)?.a?.actor))throw Error("already-linked");
   if(!s.accounts[key]&&Object.keys(s.accounts).length>=200)throw Error("capacity");
   const a=s.accounts[key]||{intents:[]};const code=random(32);
   a.pair={hash:hash(code),expires:t+600000};a.expires=t+day;s.accounts[key]=a;
   return {code,expiresAt:a.pair.expires};
  });},
  status(token){return transact(s=>{
   const f=locate(s,token);if(!f)throw Error("unauthorized");const {a,role}=f;
   if(role==="pending")return {linked:false,role,deviceFingerprint:f.h.slice(0,12)};
   return {linked:!!a.actor,role,actorId:a.actor||a.pair?.actor||null,claimed:role==="primary"&&!!a.pair?.actor,write:role==="primary"&&a.write===true,serviceWrite:role==="primary"&&a.serviceWrite===true,notify:role==="primary"&&a.notify===true,digest:role==="primary"?(a.digest||"off"):"off",digestHour:a.digestHour??9,deviceClaim:role==="primary"?a.deviceInvite?.claim?.slice(0,12)||null:null,secondaryCount:(a.devices||[]).length};
  });},
  deviceInvite(token,mode){return transact((s,t)=>{
   const [,a]=byToken(s,token);if(!a.actor||!["secondary","transfer"].includes(mode))throw Error("invalid-device-invite");
   if(mode==="secondary"&&(a.devices||[]).length>=3)throw Error("device-capacity");
   const code=random(32);a.deviceInvite={hash:hash(code),mode,expires:t+600000};return {code,mode,expiresAt:a.deviceInvite.expires};
  });},
  deviceClaim(token,code){return transact(s=>{
   if(!validToken(token)||!validToken(code)||locate(s,token)||s.accounts[hash(token)])throw Error("invalid-device");
   const a=Object.values(s.accounts).find(x=>x.actor&&x.deviceInvite?.hash===hash(code));
   const h=hash(token);if(!a||a.deviceInvite.claim&&a.deviceInvite.claim!==h)throw Error("invalid-device-invite");
   a.deviceInvite.claim=h;return {pending:true,deviceFingerprint:h.slice(0,12)};
  });},
  deviceConfirm(token,fingerprint){return transact((s,t)=>{
   const [key,a]=byToken(s,token),i=a.deviceInvite;if(!a.actor||!i?.claim||i.claim.slice(0,12)!==fingerprint)throw Error("invalid-device-confirmation");
   if(i.mode==="secondary"){
    if((a.devices||[]).length>=3)throw Error("device-capacity");a.devices=[...(a.devices||[]),i.claim];
   }else{
    // Never hand over pending financial changes or stale snapshots.
    if(a.intents.some(x=>["prepared","queued"].includes(x.status)))throw Error("pending-writes");
    a.primaryHash=i.claim;a.devices=[];delete a.snapshot;delete a.autoSync;a.intents=[];a.write=false;a.serviceWrite=false;a.notify=false;a.digest="off";delete a.lastNotice;delete a.lastDigestDate;
    s.outbox=s.outbox.filter(x=>x.linkId!==a.linkId);a.linkId=random(24);
   }
   const mode=i.mode;delete a.deviceInvite;a.expires=t+30*day;return {confirmed:true,mode};
  });},
  deviceSummary(token){return transact(s=>{
   const [,a]=byToken(s,token,false);if(!a.actor)throw Error("unauthorized");
   return {reports:a.snapshot?.reports||{},syncedAt:a.snapshot?.syncedAt||null};
  });},
  deviceRevokeOthers(token){return transact(s=>{const [,a]=byToken(s,token);a.devices=[];delete a.deviceInvite;return {revoked:true};});},
  confirm(token,actor,write,serviceWrite=false){return transact((s,t)=>{
   const [,a]=byToken(s,token);if(!validActor(actor)||a.actor||a.pair?.actor!==actor)throw Error("pair-mismatch");
   if(Object.values(s.accounts).some(b=>b.actor===actor))throw Error("actor-already-linked");
   a.actor=actor;a.linkId=random(24);a.write=write===true;a.serviceWrite=serviceWrite===true;a.expires=t+30*day;delete a.pair;return {linked:true};
  });},
  preferences(token,body){return transact((s,t)=>{const [,a]=byToken(s,token);if(!a.actor||typeof body?.notify!=="boolean")throw Error("invalid-preferences");a.notify=body.notify;if(typeof body.serviceWrite==="boolean"){a.serviceWrite=body.serviceWrite;if(!a.serviceWrite)a.intents=a.intents.filter(i=>!["refuel","repair"].includes(i.kind)||i.status==="applied");}if(typeof body.write==="boolean"){a.write=body.write;if(!a.write)a.intents=a.intents.filter(i=>["refuel","repair"].includes(i.kind)||i.status==="applied");}
   if(Object.hasOwn(body,"digest")||Object.hasOwn(body,"digestHour")){
    if(!["off","daily","weekly"].includes(body.digest)||!Number.isInteger(body.digestHour)||body.digestHour<0||body.digestHour>23)throw Error("invalid-digest");
    if(a.digest!==body.digest||a.digestHour!==body.digestHour){s.outbox=s.outbox.filter(m=>m.linkId!==a.linkId||!m.digest);a.digest=body.digest;a.digestHour=body.digestHour;}
   }
   if(!a.notify)s.outbox=s.outbox.filter(m=>m.linkId!==a.linkId||!m.notice);
   return {notify:a.notify,write:a.write===true,serviceWrite:a.serviceWrite===true,digest:a.digest||"off",digestHour:a.digestHour??9};});},
  autoPolicy(token,vehicleId){return transact(s=>{
   const [,a]=byToken(s,token);if(!a.actor)throw Error("unauthorized");
   if(vehicleId===null){delete a.autoSync;return {enabled:false};}
   if(typeof vehicleId!=="string"||a.snapshot?.vehicleId!==vehicleId)throw Error("share-vehicle-first");
   const id=random(24);a.autoSync={vehicleId,id};return {enabled:true,id};
  });},
  sync(token,body){return transact((s,t)=>{
   const [,a]=byToken(s,token);if(!a.actor)throw Error("not-linked");
   if(!body||!cleanText(body.vehicleId,200)||!/^[A-Za-z0-9_.:-]+$/.test(body.vehicleId)||!cleanText(body.label,120)||!body.label.trim()||!body.reports||typeof body.reports!=="object"||Array.isArray(body.reports))throw Error("invalid-snapshot");
   const auto=body.autoId!==undefined;
   if(auto&&(!a.autoSync||a.autoSync.id!==body.autoId||a.autoSync.vehicleId!==body.vehicleId||typeof body.capturedAt!=="string"))throw Error("auto-policy-changed");
   const captured=body.capturedAt===undefined?t:Date.parse(body.capturedAt);
   if(!Number.isFinite(captured)||captured>t+30000||t-captured>day)throw Error("invalid-capture");
   const stamp=Math.min(captured,t);
   if(a.snapshot&&(stamp<Date.parse(a.snapshot.syncedAt)||(auto&&stamp===Date.parse(a.snapshot.syncedAt)))){if(a.snapshot.vehicleId!==body.vehicleId)throw Error("stale-vehicle-switch");return {syncedAt:a.snapshot.syncedAt,stale:true};}
   if(auto&&a.snapshot&&a.snapshot.vehicleId!==body.vehicleId)throw Error("auto-policy-changed");
   if(!auto&&a.autoSync?.vehicleId!==body.vehicleId)delete a.autoSync;
   const reports={};for(const k of reads){if(Object.hasOwn(body.reports,k)){if(!cleanText(body.reports[k],1500)||!body.reports[k].trim())throw Error("invalid-report");reports[k]=body.reports[k];}}
   if(!reports.status||!reports.vehicles)throw Error("invalid-snapshot");
   const urgent=Number.isSafeInteger(body.urgent)&&body.urgent>=0&&body.urgent<=10000?body.urgent:null;
   const previous=a.snapshot;
   if(a.notify&&urgent!==null&&urgent>0&&(!previous||previous.vehicleId!==body.vehicleId||previous.urgent!==urgent)&&(!a.lastNotice||t-a.lastNotice>=3600000)&&s.outbox.length<1000){s.outbox.push({actorId:a.actor,eventId:"notice:"+random(24),text:body.label+"\nتنبيهات عاجلة أو متأخرة: "+urgent+"\nراجع /alerts أو افتح التطبيق. البيانات من آخر مزامنة وليست مراقبة لحظية.",linkId:a.linkId,notice:true,vehicleId:body.vehicleId,urgent,expires:t+3600000,attempts:0,next:t});a.lastNotice=t;}
   a.snapshot={vehicleId:body.vehicleId,label:body.label,reports,urgent,syncedAt:new Date(stamp).toISOString(),expires:stamp+7*day};a.expires=t+30*day;return {syncedAt:a.snapshot.syncedAt};
  });},
  schedule(){return transact((s,t)=>{
   const parts=Object.fromEntries(cairoClock.formatToParts(new Date(t)).filter(p=>p.type!=="literal").map(p=>[p.type,p.value]));
   const date=parts.year+"-"+parts.month+"-"+parts.day;let queued=0;
   for(const a of Object.values(s.accounts)){
    if(!a.actor||!["daily","weekly"].includes(a.digest)||Number(parts.hour)!==a.digestHour||(a.digest==="weekly"&&parts.weekday!=="Fri")||a.lastDigestDate===date||s.outbox.length>=1000)continue;
    const snap=a.snapshot;if(!snap||!snap.reports.reports||t-Date.parse(snap.syncedAt)>=2*day)continue;
    const text="عَ التابلوه — "+(a.digest==="weekly"?"التقرير الأسبوعي المجدول":"التقرير اليومي المجدول")+"\n"+snap.label+"\n"+snap.reports.reports+(snap.reports.alerts?"\n"+snap.reports.alerts:"")+"\nآخر مزامنة: "+snap.syncedAt+"\nإجماليات السجل المحفوظة، وليست مصروفات الفترة أو بيانات حية.";
    s.outbox.push({actorId:a.actor,eventId:"digest:"+random(24),text,linkId:a.linkId,digest:true,vehicleId:snap.vehicleId,snapshotAt:snap.syncedAt,expires:Math.min(t+3600000,Date.parse(snap.syncedAt)+2*day,snap.expires),attempts:0,next:t});a.lastDigestDate=date;queued++;
   }return queued;
  });},
  pending(token){return transact(s=>{const [,a]=byToken(s,token);if(!a.actor)return [];return a.intents.filter(i=>i.status==="queued"&&allowed(a,i.kind)).map(({id,vehicleId,amount,description,createdAt,kind,odometer,fuelCode,quantity,price,partsCost,laborCost})=>({id,vehicleId,amount,description,createdAt,kind:kind||"expense",odometer,fuelCode,quantity,price,partsCost,laborCost}));});},
  ack(token,id,status){return transact((s,t)=>{const [,a]=byToken(s,token);if(!a.actor||!["applied","rejected"].includes(status))throw Error("unauthorized");const i=a.intents.find(x=>x.id===id);if(!i||!allowed(a,i.kind))throw Error("missing-intent");if(i.status===status)return {status};if(i.status!=="queued")throw Error("invalid-state");i.status=status;i.expires=t+7*day;if(s.outbox.length<1000)s.outbox.push({actorId:a.actor,eventId:"ack:"+i.id,text:status==="applied"?(i.kind==="refuel"||i.kind==="repair"?"تم تأكيد حفظ العملية في عَ التابلوه.":"تم تأكيد حفظ المصروف في عَ التابلوه."):"تم رفض الطلب؛ لم يُحفظ.",linkId:a.linkId,expires:t+day,attempts:0,next:t});return {status};});},
  revoke(token){return transact(s=>{if(!validToken(token))throw Error("unauthorized");const f=locate(s,token);if(f?.role==="primary")remove(s,f.key);else if(f?.role==="secondary")f.a.devices=f.a.devices.filter(x=>x!==f.h);else if(f?.role==="pending")delete f.a.deviceInvite;return {revoked:true};});},
  enqueueWebhook(event){return transact((s,t)=>{
   if(!event||event.channel!=="telegram"||!validActor(event.actorId)||event.conversationId!==event.actorId||!/^\d{1,16}$/.test(event.eventId)||typeof event.text!=="string")return false;
   if(s.seen.some(x=>x.id===event.eventId)||s.inbox.some(x=>x.eventId===event.eventId))return true;
   if(s.inbox.length>=200||s.seen.length+s.inbox.length>=10000)return false;
   s.inbox.push({...event,text:event.text.slice(0,501),expires:t+day});return true;
  });},
  nextWebhook(){return transact(s=>s.outbox.length<1000?s.inbox[0]||null:null);},
  recordWebhookReply(event,text,expectedLink){return transact((s,t)=>{
   if(!s.inbox.some(x=>x.eventId===event.eventId))return;
   const a=Object.values(s.accounts).find(a=>a.actor===event.actorId);
   if(text&&(!expectedLink||a?.linkId===expectedLink)){
    if(s.outbox.length>=1000)throw Error("outbox-capacity");
    s.outbox.push({actorId:event.actorId,eventId:"webhook:"+event.eventId,text,linkId:expectedLink||null,expires:t+day,attempts:0,next:t});
   }
   s.inbox=s.inbox.filter(x=>x.eventId!==event.eventId);s.seen.push({id:event.eventId,expires:t+2*day});
  });},
  nextWorkAt(){return transact((s,t)=>s.inbox.length&&s.outbox.length<1000?t:Math.min(Infinity,...s.outbox.map(x=>x.next)));},
  offset(){return transact(s=>s.offset);},
  nextOffset(n){return transact(s=>{if(!Number.isSafeInteger(n)||n<0)throw Error("invalid-offset");s.offset=Math.max(s.offset,n);});},
  recordReply(event,text,expectedLink){return transact((s,t)=>{
   const n=Number(event.eventId)+1;if(n<=s.offset)return;
   const a=Object.values(s.accounts).find(a=>a.actor===event.actorId);
   if(expectedLink&&a?.linkId!==expectedLink){s.offset=n;return;}
   if(text){if(s.outbox.length>=1000)throw Error("outbox-capacity");s.outbox.push({actorId:event.actorId,eventId:event.eventId,text,linkId:expectedLink||null,expires:t+day,attempts:0,next:t});}s.offset=n;
  });},
  peek(){return transact((s,t)=>{s.outbox=s.outbox.filter(m=>!m.linkId||Object.values(s.accounts).some(a=>a.actor===m.actorId&&a.linkId===m.linkId&&(!m.digest||(["daily","weekly"].includes(a.digest)&&a.snapshot?.vehicleId===m.vehicleId))&&(!m.notice||(a.notify===true&&a.snapshot?.vehicleId===m.vehicleId&&a.snapshot?.urgent===m.urgent))));return s.outbox.find(m=>m.next<=t)||null;});},
  finish(eventId,retry){return transact((s,t)=>{const m=s.outbox.find(x=>x.eventId===eventId);if(!m)return;if(retry&&m.attempts<8){m.attempts++;m.next=t+Math.min(day,Math.max(1,retry)*1000);}else s.outbox=s.outbox.filter(x=>x.eventId!==eventId);});}
 };
 const links={
  claim({actor,code}){return transact((s,t)=>{if(!validActor(actor?.actorId)||!validToken(code))return false;const a=Object.values(s.accounts).find(x=>x.pair?.hash===hash(code)&&x.pair.expires>t);if(!a||a.actor||Object.values(s.accounts).some(x=>x.actor===actor.actorId))return false;if(a.pair.actor&&a.pair.actor!==actor.actorId)return false;a.pair.actor=actor.actorId;return {status:"pending"};});},
  resolve(actor){return transact(s=>{const row=Object.entries(s.accounts).find(([,a])=>a.actor===actor.actorId);return row?{accountId:row[0],linkId:row[1].linkId,scopes:scopes(row[1])}:null;});},
  revoke(c){return transact(s=>{linked(s,c);remove(s,c.accountId);return true;});}
 };
 const gateway={read(c){return transact(s=>{const a=linked(s,c);if(!scopes(a).includes(scopeMap[c.operation]))throw Error("unauthorized");const text=a.snapshot?.reports[c.operation];return text?{status:"ok",text,syncedAt:a.snapshot.syncedAt}:{status:"unavailable"};});}};
 const intents={
  prepare(c){return transact((s,t)=>{
   const a=linked(s,c),kind=c.kind||"expense";if(!allowed(a,kind)||!a.snapshot||c.currency!=="EGP")return null;
   let data;if(kind==="expense"){if(!Number.isFinite(c.amount)||c.amount<=0||c.amount>9999999.99||Math.abs(Math.round(c.amount*100)-c.amount*100)>1e-5||!cleanText(c.description,100)||!c.description.trim())return null;data={kind,amount:c.amount,description:c.description};}else{data=normalizeServiceWrite(c);if(!data)return null;}
   const old=a.intents.find(i=>i.eventId===c.eventId);if(old)return null;
   if(a.intents.length>=50)return null;
   const code=random(24);a.intents.push({id:random(24),hash:hash(code),eventId:c.eventId,vehicleId:a.snapshot.vehicleId,...data,createdAt:new Date(t).toISOString(),expires:t+600000,status:"prepared"});return {code,vehicleLabel:a.snapshot.label};
  });},
  commit(c){return transact((s,t)=>{const a=linked(s,c);const i=a.intents.find(x=>x.hash===hash(c.code));if(!i||!allowed(a,i.kind))return null;if(i.status==="prepared"){if(a.snapshot?.vehicleId!==i.vehicleId)return null;i.status="queued";i.expires=t+7*day;}return {status:i.status};});},
  cancel(c){return transact(s=>{const a=linked(s,c);a.intents=a.intents.filter(i=>i.status!=="prepared");return true;});}
 };
 return {api,links,gateway,intents};
}
export const initialState=()=>({accounts:{},outbox:[],offset:0});
export {createState};
