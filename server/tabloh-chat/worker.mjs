import {DurableObject} from 'cloudflare:workers';
import {randomBytes,createHash} from 'node:crypto';
import {createState,initialState} from './state.mjs';
import {createChatCore,createWebhook,createTelegramTransport,parseCommand} from './core.mjs';
import {verifyInitData} from './mini-auth.mjs';

const json=(body,status=200,headers={})=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
const sha=s=>createHash('sha256').update(s).digest('hex');
const object=env=>env.CHAT_STATE.get(env.CHAT_STATE.idFromName('tabloh-chat-v1'));
function configured(env){
 try{return new URL(env.TABLOH_APP_ORIGIN).origin===env.TABLOH_APP_ORIGIN&&env.TABLOH_APP_ORIGIN.startsWith('https://')&&/^\d+:[A-Za-z0-9_-]{20,}$/.test(env.TABLOH_BOT_TOKEN||'')&&/^[A-Za-z0-9_-]{32,256}$/.test(env.TABLOH_WEBHOOK_SECRET||'');}catch{return false;}
}
export default {
 async fetch(request,env){
  const path=new URL(request.url).pathname;
  if(path!=='/tabloh-chat-webhook'&&!path.startsWith('/tabloh-chat-api/'))return json({error:'not-found'},404);
  if(!configured(env)||env.TABLOH_ENABLED!=='true')return json({error:'disabled'},503);
  return object(env).fetch(request);
 },
 async scheduled(controller,env,ctx){
  if(configured(env)&&env.TABLOH_ENABLED==='true')ctx.waitUntil(object(env).fetch('https://internal.invalid/_tick',{method:'POST'}));
 }
};
async function body(req,max){
 if(!req.body)throw Error('body');
 const reader=req.body.getReader();let size=0,raw='';const decoder=new TextDecoder();
 while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw Error('size');}raw+=decoder.decode(value,{stream:true});}
 return JSON.parse(raw+decoder.decode());
}
export class ChatState extends DurableObject{
 constructor(ctx,env){
  super(ctx,env);this.ctx=ctx;this.env=env;this.sql=ctx.storage.sql;this.sql.exec('CREATE TABLE IF NOT EXISTS chat_state (id INTEGER PRIMARY KEY, data TEXT NOT NULL)');
  this.limits=new Map();this.busy=false;
  const tx=fn=>ctx.storage.transactionSync(()=>{
   const row=this.sql.exec('SELECT data FROM chat_state WHERE id=1').toArray()[0];
   const old=row?.data||JSON.stringify(initialState()),s=JSON.parse(old),result=fn(s),next=JSON.stringify(s);
   if(next.length>1800000)throw Error('storage-capacity');
   if(next!==old)this.sql.exec('INSERT INTO chat_state (id,data) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',next);
   return result;
  });
  const services=createState({tx,random:n=>randomBytes(n).toString('base64url'),hash:sha});Object.assign(this,services);
  this.handle=createChatCore(services);this.send=createTelegramTransport({token:env.TABLOH_BOT_TOKEN});
  this.webhook=createWebhook({secret:env.TABLOH_WEBHOOK_SECRET,queue:{enqueue:async event=>this.api.enqueueWebhook(event)}});
 }
 limited(key,max=30){
  const t=Date.now();if(this.limits.size>=5000){for(const [k,v] of this.limits)if(v.until<=t)this.limits.delete(k);if(this.limits.size>=5000&&!this.limits.has(key))return true;}
  let v=this.limits.get(key);if(!v||v.until<=t){v={until:t+60000,n:0};this.limits.set(key,v);}return ++v.n>max;
 }
 async arm(at){
  const next=await this.ctx.storage.getAlarm();if(next===null||next>at)await this.ctx.storage.setAlarm(at);
 }
 async drain(){
  if(this.busy)return;
  this.busy=true;
  try{
   this.api.schedule();
   // Bound work per alarm; persistent inbox handles retries and out-of-order updates.
   for(let i=0;i<5;i++){
    const event=this.api.nextWebhook();if(!event)break;
    const link=await this.links.resolve({actorId:event.actorId});const reply=await this.handle(event);
    this.api.recordWebhookReply(event,reply,parseCommand(event.text).kind==='unlink'?null:link?.linkId);
   }
   const message=this.api.peek();if(message){
    let retry=0;try{const result=await this.send({channel:'telegram',actorId:message.actorId,conversationId:message.actorId},message.text);if(result.status==='retry')retry=result.retryAfterSeconds;}catch{retry=60;}
    this.api.finish(message.eventId,retry);
   }
  }finally{
   this.busy=false;
   const next=this.api.nextWorkAt();if(Number.isFinite(next))await this.arm(Math.max(Date.now()+1100,next));
  }
 }
 async alarm(){if(configured(this.env)&&this.env.TABLOH_ENABLED==='true')await this.drain();}
 async fetch(req){
  const path=new URL(req.url).pathname,env=this.env;
  if(!configured(env)||env.TABLOH_ENABLED!=='true')return json({error:'disabled'},503);
  if(path==='/_tick'){await this.drain();return json({ok:true});}
  if(path==='/tabloh-chat-webhook'){
   const response=await this.webhook(req);
   if(response.ok)await this.arm(Date.now()+1100);
   return response;
  }
  const origin=req.headers.get('Origin'),native=env.TABLOH_ANDROID_ENABLED==='true'&&origin==='https://localhost';
  if(origin!==env.TABLOH_APP_ORIGIN&&!native)return json({error:'origin'},403);
  const cors=native?{'Access-Control-Allow-Origin':origin,'Vary':'Origin'}:{};
  const reply=(data,status=200)=>json(data,status,cors);
  if(req.method==='OPTIONS'&&native)return new Response(null,{status:204,headers:{...cors,'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Authorization, Content-Type','Cache-Control':'no-store'}});
  if(req.method!=='POST')return reply({error:'method'},405);
  if(this.limited('ip:'+sha(req.headers.get('CF-Connecting-IP')||'unknown'),120))return reply({error:'rate-limit'},429);
  try{
   if(path==='/tabloh-chat-api/mini-summary'){
    if(native)return reply({error:'origin'},403);
    const b=await body(req,12000),actor=verifyInitData(b.initData,env.TABLOH_BOT_TOKEN);
    if(!actor)return reply({error:'invalid-session'},401);
    if(this.limited('mini:'+actor.actorId))return reply({error:'rate-limit'},429);
    const link=await this.links.resolve(actor);if(!link)return reply({error:'not-linked'},403);
    const reports={};let syncedAt=null;
    for(const operation of ['status','maintenance','fuel','expenses','reports','alerts','trips','diagnostics']){
     const r=await this.gateway.read({...link,actor,operation});if(r.status==='ok'){reports[operation]=r.text;syncedAt=r.syncedAt;}
    }
    return reply({reports,syncedAt});
   }
   const auth=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.get('Authorization')||'');if(!auth)return reply({error:'unauthorized'},401);
   const k=auth[1];if(this.limited('device:'+sha(k)))return reply({error:'rate-limit'},429);
   const b=await body(req,24000);let out;switch(path.slice('/tabloh-chat-api/'.length)){
    case 'start':out=this.api.start(k);break;
    case 'status':out=this.api.status(k);break;
    case 'confirm':out=this.api.confirm(k,b.actorId,b.write,b.serviceWrite);break;
    case 'preferences':out=this.api.preferences(k,b);break;
    case 'auto-policy':out=this.api.autoPolicy(k,b.vehicleId);break;
    case 'sync':out=this.api.sync(k,b);break;
    case 'pending':out=this.api.pending(k);break;
    case 'ack':out=this.api.ack(k,b.id,b.status);break;
    case 'device-invite':out=this.api.deviceInvite(k,b.mode);break;
    case 'device-claim':out=this.api.deviceClaim(k,b.code);break;
    case 'device-confirm':out=this.api.deviceConfirm(k,b.fingerprint);break;
    case 'device-summary':out=this.api.deviceSummary(k);break;
    case 'device-revoke-others':out=this.api.deviceRevokeOthers(k);break;
    case 'revoke':out=this.api.revoke(k);break;
    default:return reply({error:'not-found'},404);
   }
   if(Number.isFinite(this.api.nextWorkAt()))await this.arm(Date.now()+1100);
   return reply(out);
  }catch(e){return reply({error:'request-failed'},e.message==='unauthorized'?401:e.message==='storage-capacity'?503:400);}
 }
}
