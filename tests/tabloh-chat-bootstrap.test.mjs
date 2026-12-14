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
