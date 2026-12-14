import test from 'node:test';import assert from 'node:assert/strict';import {createState,initialState} from '../server/tabloh-chat/state.mjs';
test('webhook inbox persists and accepts out-of-order unique updates',()=>{
 let s=initialState(),i=0,t=1000;const {api}=createState({tx:fn=>{const c=structuredClone(s);const r=fn(c);s=c;return r;},random:n=>String(++i).padStart(n===32?43:32,'x'),hash:x=>'h'+x,clock:()=>t});
 const event=id=>({channel:'telegram',actorId:'123',conversationId:'123',eventId:String(id),text:'/help'});
 assert.equal(api.enqueueWebhook(event(10)),true);assert.equal(api.enqueueWebhook(event(10)),true);assert.equal(api.enqueueWebhook(event(9)),true);assert.equal(s.inbox.length,2);
 const first=api.nextWebhook();api.recordWebhookReply(first,'hello',null);assert.equal(api.enqueueWebhook(event(10)),true);assert.equal(api.nextWebhook().eventId,'9');assert.equal(api.peek().eventId,'webhook:10');api.recordWebhookReply(api.nextWebhook(),'second',null);assert.equal(s.inbox.length,0);assert.equal(s.seen.length,2);assert.equal(api.enqueueWebhook({...event(11),conversationId:'999'}),false);t+=2*86400000+1;assert.equal(api.enqueueWebhook(event(10)),true);
});
