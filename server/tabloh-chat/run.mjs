import {createServer} from 'node:http';
import {readFileSync,writeFileSync,renameSync,mkdirSync,openSync,closeSync,fsyncSync,unlinkSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {randomBytes,createHash} from 'node:crypto';
import {createState,initialState} from './state.mjs';
import {createChatCore,telegramUpdate,createTelegramTransport} from './core.mjs';
import {verifyInitData} from './mini-auth.mjs';
const token=process.env.TABLOH_BOT_TOKEN;
if(!token||!/^\d+:[A-Za-z0-9_-]{20,}$/.test(token))throw Error('TABLOH_BOT_TOKEN missing');
const origin=new URL(process.env.TABLOH_APP_ORIGIN||'https://invalid.invalid');
if(origin.protocol!=='https:'||origin.origin!==process.env.TABLOH_APP_ORIGIN)throw Error('Set exact HTTPS TABLOH_APP_ORIGIN');
const dir=resolve(process.env.TABLOH_STATE_DIR||'./tabloh-chat-state');mkdirSync(dir,{recursive:true,mode:0o700});
const file=join(dir,'state.json'),lock=join(dir,'instance.lock');const fd=openSync(lock,'wx',0o600);writeFileSync(fd,String(process.pid));closeSync(fd);
// Only this process created the lock; release it on normal startup failure or shutdown.
process.once('exit',()=>{try{unlinkSync(lock);}catch{}});
let state;try{state=JSON.parse(readFileSync(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;state=initialState();}
function tx(fn){const copy=structuredClone(state),value=fn(copy),data=JSON.stringify(copy);if(data!==JSON.stringify(state)){const temp=file+'.tmp',f=openSync(temp,'w',0o600);try{writeFileSync(f,data);fsyncSync(f);}finally{closeSync(f);}renameSync(temp,file);const d=openSync(dir,'r');try{fsyncSync(d);}finally{closeSync(d);}state=copy;}return value;}
const {api,links,gateway,intents}=createState({tx,random:n=>randomBytes(n).toString('base64url'),hash:s=>createHash('sha256').update(s).digest('hex')});
const handle=createChatCore({links,gateway,intents}),send=createTelegramTransport({token});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function telegram(method,body){let res;try{res=await fetch('https://api.telegram.org/bot'+token+'/'+method,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(35000)});}catch{throw Error('telegram-unavailable');}const x=await res.json();if(!res.ok||x.ok!==true)throw Error('telegram-request-failed');return x.result;}
let running=true;
async function poll(){while(running){try{
 api.schedule();
 const msg=api.peek();if(msg){let retry=0;try{const r=await send({channel:'telegram',actorId:msg.actorId,conversationId:msg.actorId},msg.text);retry=r.status==='retry'?r.retryAfterSeconds:0;}catch{retry=60;}api.finish(msg.eventId,retry);await sleep(1100);}
 const updates=await telegram('getUpdates',{offset:api.offset(),timeout:msg?0:20,limit:20,allowed_updates:['message']});
 for(const u of updates){if(!running)break;const e=telegramUpdate(u);if(!e){if(Number.isSafeInteger(u.update_id)&&u.update_id>=0)api.nextOffset(u.update_id+1);continue;}const l=await links.resolve({actorId:e.actorId});const reply=await handle(e);api.recordReply(e,reply,e.text.trim().startsWith('/unlink')?null:l?.linkId);}
 }catch{await sleep(5000);}}}
const limits=new Map();
function limited(key,maximum=30){const now=Date.now();if(limits.size>5000)for(const [k,v] of limits)if(v.until<now)limits.delete(k);if(limits.size>10000&&!limits.has(key))return true;let v=limits.get(key);if(!v||v.until<now){v={until:now+60000,n:0};limits.set(key,v);}return ++v.n>maximum;}
const server=createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json');res.setHeader('X-Content-Type-Options','nosniff');
 const respond=(code,obj)=>{res.writeHead(code);res.end(JSON.stringify(obj));};
 if(!req.url?.startsWith('/tabloh-chat-api/'))return respond(404,{error:'not-found'});
 const requestOrigin=req.headers.origin;
 const nativeAllowed=process.env.TABLOH_ANDROID_ENABLED==='true'&&requestOrigin==='https://localhost';
 if(requestOrigin!==origin.origin&&!nativeAllowed)return respond(403,{error:'origin'});
 if(nativeAllowed){res.setHeader('Access-Control-Allow-Origin','https://localhost');res.setHeader('Vary','Origin');}
 if(req.method==='OPTIONS'&&nativeAllowed){res.setHeader('Access-Control-Allow-Methods','POST');res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');res.writeHead(204);res.end();return;}
 if(req.method!=='POST')return respond(405,{error:'method'});
 if(limited('ip:'+req.socket.remoteAddress,300))return respond(429,{error:'rate-limit'});
 if(req.url==='/tabloh-chat-api/mini-summary'){
  if(requestOrigin!==origin.origin)return respond(403,{error:'origin'});
  try{let chunks=[],size=0;for await(const part of req){size+=part.length;if(size>12000)return respond(413,{error:'size'});chunks.push(part);}
   const b=JSON.parse(Buffer.concat(chunks).toString('utf8'));const actor=verifyInitData(b.initData,token);
   if(!actor)return respond(401,{error:'invalid-telegram-session'});
   if(limited('mini:'+actor.actorId))return respond(429,{error:'rate-limit'});
   const link=await links.resolve(actor);if(!link)return respond(403,{error:'not-linked'});
   const operations=['status','maintenance','fuel','expenses','reports','alerts','trips','diagnostics'];
   const reports={};let syncedAt=null;for(const operation of operations){const r=await gateway.read({...link,actor,operation});if(r.status==='ok'){reports[operation]=r.text;syncedAt=r.syncedAt;}}
   return respond(200,{reports,syncedAt});
  }catch{return respond(400,{error:'request-failed'});}
 }
 const auth=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization||'');if(!auth)return respond(401,{error:'unauthorized'});
 if(limited('device:'+createHash('sha256').update(auth[1]).digest('hex')))return respond(429,{error:'rate-limit'});
 try{let chunks=[],size=0;for await(const part of req){size+=part.length;if(size>24000){res.writeHead(413);res.end();return;}chunks.push(part);}const b=JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}'),k=auth[1],p=req.url.slice('/tabloh-chat-api/'.length);
 let out;switch(p){case 'start':out=api.start(k);break;case 'status':out=api.status(k);break;case 'confirm':out=api.confirm(k,b.actorId,b.write,b.serviceWrite);break;case 'preferences':out=api.preferences(k,b);break;case 'auto-policy':out=api.autoPolicy(k,b.vehicleId);break;case 'sync':out=api.sync(k,b);break;case 'pending':out=api.pending(k);break;case 'ack':out=api.ack(k,b.id,b.status);break;case 'device-invite':out=api.deviceInvite(k,b.mode);break;case 'device-claim':out=api.deviceClaim(k,b.code);break;case 'device-confirm':out=api.deviceConfirm(k,b.fingerprint);break;case 'device-summary':out=api.deviceSummary(k);break;case 'device-revoke-others':out=api.deviceRevokeOthers(k);break;case 'revoke':out=api.revoke(k);break;default:return respond(404,{error:'not-found'});}return respond(200,out);
 }catch(e){return respond(e.message==='unauthorized'?401:400,{error:'request-failed'});}
});
server.requestTimeout=15000;server.headersTimeout=10000;
const me=await telegram('getMe',{});if(me.username?.toLowerCase()!=='tablohchatbot')throw Error('Unexpected bot identity');
const webhook=await telegram('getWebhookInfo',{});if(webhook.url)throw Error('Remove existing webhook explicitly before polling');
server.listen(Number(process.env.PORT||8788),'127.0.0.1',()=>{console.log('Tabloh Chat local gateway listening');void poll();});
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>{running=false;server.close(()=>{process.exit(0);});});
