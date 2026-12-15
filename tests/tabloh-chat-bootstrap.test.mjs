import test from 'node:test';
import assert from 'node:assert/strict';
import {reconcileWebhook} from '../server/tabloh-chat/bootstrap.mjs';
test('bootstrap verifies bot and registers only its own webhook',async()=>{
 const url='https://example.invalid/tabloh-chat-webhook',secret='s'.repeat(64),now=1000000,fingerprint='f';
 let current='',calls=[];const call=async(method,body)=>{calls.push(method);if(method==='getMe')return {is_bot:true,username:'TablohChatBot'};if(method==='getWebhookInfo')return {url:current};if(method==='setWebhook'){assert.equal(body.secret_token,secret);assert.equal(body.drop_pending_updates,false);current=body.url;return true;}throw Error('unexpected');};
 const args={call,url,secret,now,fingerprint};
 const m=await reconcileWebhook(args);assert.equal(m.status,'ready');assert.deepEqual(calls,['getMe','getWebhookInfo','setWebhook','getWebhookInfo']);
 calls=[];assert.equal(await reconcileWebhook({...args,marker:m}),m);assert.equal(calls.length,0);
 current='https://another.invalid/hook';const conflict=await reconcileWebhook({...args,marker:m,now:now+3600001});assert.equal(conflict.status,'webhook-conflict');assert.equal(calls.includes('setWebhook'),false);
 assert.equal((await reconcileWebhook({...args,call:async()=>({is_bot:true,username:'WrongBot'})})).status,'wrong-bot');
 assert.equal((await reconcileWebhook({...args,call:async()=>{throw Error('secret must not be returned')}})).status,'telegram-unavailable');
});

test('diagnostics identify failure stage and redact exception text',async()=>{
 const args={url:'https://example.invalid/hook',secret:'s'.repeat(64),fingerprint:'f',now:123};
 for(const stage of ['getMe','getWebhookInfo','setWebhook','verifyWebhook']){
  let infos=0;
  const call=async(method)=>{const current=method==='getWebhookInfo'&&++infos>1?'verifyWebhook':method;if(current===stage)throw Object.assign(Error('never expose token'),{telegramCode:401});if(method==='getMe')return {is_bot:true,username:'TablohChatBot'};if(method==='getWebhookInfo')return {url:''};return true;};
  const out=await reconcileWebhook({...args,call});assert.equal(out.status,'telegram-unavailable');assert.deepEqual(out.detail,{stage,reason:'telegram-http',code:401});assert.equal(JSON.stringify(out).includes('never expose'),false);
 }
});

test('Worker bootstrap uses compatible fetch mode and blocks credential redirects',async()=>{
 const {readFile}=await import('node:fs/promises');
 const src=await readFile(new URL('../server/tabloh-chat/worker.mjs',import.meta.url),'utf8');
 assert.equal(src.includes("redirect:'manual'"),true);assert.equal(src.includes("redirect:'error'"),false);
 assert.equal(src.includes('if(r.status>=300&&r.status<400)'),true);
});
