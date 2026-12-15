import {Miniflare,Response,convertV4MiniflareOptions} from 'miniflare';
import {randomBytes,createHmac} from 'node:crypto';
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
// Focused manual probe: npm install --no-save miniflare@5.20261210.0; node tests/tabloh-chat-workerd-probe.mjs
// All credentials and Telegram responses are synthetic; never contacts Telegram.
const root=fileURLToPath(new URL('../server/tabloh-chat/',import.meta.url)),token='123456:'+ 'A'.repeat(35),secret='x'.repeat(40),origin='https://al-tabloh.web.app',publicOrigin='https://tabloh-chat.dr-karimelshenawy.workers.dev';
let webhook='',sent=[];
const mf=new Miniflare(convertV4MiniflareOptions({workers:[{name:"tabloh-chat",
  modules:['worker','state','core','bootstrap','mini-auth'].map(n=>({type:'ESModule',path:path.join(root,n+'.mjs')})),modulesRoot:root,compatibilityDate:'2026-12-01',compatibilityFlags:['nodejs_compat'],
  bindings:{TABLOH_BOT_TOKEN:token,TABLOH_WEBHOOK_SECRET:secret,TABLOH_APP_ORIGIN:origin,TABLOH_PUBLIC_ORIGIN:publicOrigin,TABLOH_ANDROID_ENABLED:'true',TABLOH_ENABLED:'true'},
  durableObjects:{CHAT_STATE:{className:'ChatState',useSQLite:true}},
  outboundService:async req=>{
   assert.equal(new URL(req.url).hostname,'api.telegram.org');
   const method=new URL(req.url).pathname.split('/').pop(),body=await req.json(); let result;
   if(method==='getMe')result={is_bot:true,username:'TablohChatBot'};
   else if(method==='getWebhookInfo')result={url:webhook};
   else if(method==='setWebhook'){webhook=body.url;result=true;}
   else if(method==='sendMessage'){sent.push(body);result={message_id:sent.length};}
   else throw Error('unexpected telegram method '+method);
   return new Response(JSON.stringify({ok:true,result}),{headers:{'Content-Type':'application/json'}});
  }
}]}));
try{
 await mf.ready;
 const ns=await mf.getDurableObjectNamespace('CHAT_STATE'),stub=ns.get(ns.idFromName('tabloh-chat-v1'));
 const tick=async()=>{const r=await stub.fetch('https://internal.invalid/_tick',{method:'POST'});assert.equal(r.status,200);assert.equal((await r.json()).ok,true)};
 await tick();
 const key=randomBytes(32).toString('base64url'),actor=123456789;
 async function api(action,body={},credential=key){const r=await mf.dispatchFetch('https://local.test/tabloh-chat-api/'+action,{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+credential,'Content-Type':'application/json'},body:JSON.stringify(body)});return {status:r.status,body:await r.json()}}
 async function hook(id,text){const r=await mf.dispatchFetch('https://local.test/tabloh-chat-webhook',{method:'POST',headers:{'X-Telegram-Bot-Api-Secret-Token':secret,'Content-Type':'application/json'},body:JSON.stringify({update_id:id,message:{message_id:id,from:{id:actor,is_bot:false},chat:{id:actor,type:'private'},text}})});assert.equal(r.status,200);await tick()}
 const start=await api('start');assert.equal(start.status,200);
 await hook(1,'/start '+start.body.code);
 const claimed=await api('status');assert.equal(claimed.body.claimed,true);
 assert.equal((await api('confirm',{actorId:String(actor),write:true,serviceWrite:true})).status,200);
 const payload={vehicleId:'fixture-car',label:'Fixture vehicle',reports:{status:'TEST ONLY',vehicles:'Fixture vehicle',expenses:'450 EGP',fuel:'20 liters',reports:'Fixture report'},urgent:0,capturedAt:new Date().toISOString()};
 assert.equal((await api('sync',payload)).status,200);
 await hook(2,'/status');
 // Drain queued replies; no calls reach real Telegram.
 for(let i=0;i<4;i++)await tick();
 assert.ok(sent.some(x=>String(x.text).includes('TEST ONLY')),sent.map(x=>x.text));
 const rawUser=JSON.stringify({id:actor,is_bot:false}),stamp=String(Math.floor(Date.now()/1000)),rows='auth_date='+stamp+'\nuser='+rawUser;
 const sig=createHmac('sha256',createHmac('sha256','WebAppData').update(token).digest()).update(rows).digest('hex');
 const initData=new URLSearchParams({auth_date:stamp,user:rawUser,hash:sig}).toString();
 const mini=await api('mini-summary',{initData});assert.equal(mini.status,200);assert.equal(mini.body.reports.expenses,'450 EGP');
 assert.equal((await api('revoke')).status,200);assert.equal((await api('status')).status,401);
 console.log('PASS actual workerd SQLite DO: webhook pairing, authenticated sync, bot report, signed Mini App, revoke; Telegram transport mocked.');
}finally{await mf.dispose()}
