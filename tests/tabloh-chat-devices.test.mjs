import test from 'node:test';import assert from 'node:assert/strict';import {createState,initialState} from '../server/tabloh-chat/state.mjs';
test('secondary read-only link and primary transfer are explicit and isolated',()=>{
 let s=initialState(),i=0;const {api,links,intents}=createState({tx:fn=>{const c=structuredClone(s);const r=fn(c);s=c;return r;},random:n=>String(++i).padStart(n===32?43:32,'x'),hash:x=>x,clock:()=>1000000});
 const a='a'.repeat(43),b='b'.repeat(43),c='c'.repeat(43),actor={actorId:'123'};const code=api.start(a).code;links.claim({actor,code});api.confirm(a,'123',true);api.sync(a,{vehicleId:'v1',label:'Car',reports:{vehicles:'Car',status:'OK'}});
 const invite=api.deviceInvite(a,'secondary');assert.equal(api.deviceClaim(b,invite.code).pending,true);assert.equal(api.status(b).role,'pending');assert.throws(()=>api.deviceSummary(b));assert.throws(()=>api.deviceClaim(c,invite.code));assert.throws(()=>api.deviceConfirm(a,'wrong'));api.deviceConfirm(a,api.status(a).deviceClaim);
 assert.equal(api.status(b).role,'secondary');assert.equal(api.deviceSummary(b).reports.status,'OK');assert.throws(()=>api.sync(b,{}));assert.throws(()=>api.pending(b));assert.throws(()=>api.deviceInvite(b,'transfer'));
 const context={...links.resolve(actor),actor,eventId:'1',currency:'EGP',amount:20,description:'test'};const intent=intents.prepare(context);assert.ok(intent);
 const handoff=api.deviceInvite(a,'transfer');api.deviceClaim(c,handoff.code);assert.throws(()=>api.deviceConfirm(a,api.status(a).deviceClaim));intents.cancel(context);api.deviceConfirm(a,api.status(a).deviceClaim);
 assert.throws(()=>api.status(a));assert.throws(()=>api.status(b));assert.equal(api.status(c).role,'primary');assert.equal(api.status(c).write,false);assert.equal(api.deviceSummary(c).syncedAt,null);assert.equal(links.resolve(actor).actorId,undefined);assert.ok(links.resolve(actor));
 api.revoke(a);assert.equal(api.status(c).linked,true);api.revoke(c);assert.equal(links.resolve(actor),null);
});
