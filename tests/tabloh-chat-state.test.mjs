import test from 'node:test';
import assert from 'node:assert/strict';
import {createState,initialState} from '../server/tabloh-chat/state.mjs';
test('two-step pairing, scope, durable replay and revocation',()=>{
 let s=initialState(),counter=0,t=Date.parse('2026-12-14T00:00:00Z');
 const {api,links,gateway,intents}=createState({tx:fn=>{const c=structuredClone(s);const v=fn(c);s=c;return v;},random:n=>String(++counter).padStart(n===32?43:32,'x'),hash:x=>'h'+x,clock:()=>t});
 const a='a'.repeat(43),b='b'.repeat(43),actor={actorId:'123',channel:'telegram'};
 const {code}=api.start(a);assert.equal(links.claim({actor,code}).status,'pending');assert.equal(links.resolve(actor),null);assert.throws(()=>api.confirm(a,'999',true));api.confirm(a,'123',true);
 const c={...links.resolve(actor),actor,eventId:'1'};assert.equal(gateway.read({...c,operation:'status'}).status,'unavailable');
 api.sync(a,{vehicleId:'v1',label:'car',reports:{vehicles:'car',status:'ok',expenses:'0'}});
 assert.equal(gateway.read({...c,operation:'status'}).text,'ok');
 const p=intents.prepare({...c,amount:12.5,description:'test',currency:'EGP'});assert.equal(api.pending(a).length,0);
 assert.equal(intents.commit({...c,code:p.code}).status,'queued');assert.equal(intents.commit({...c,code:p.code}).status,'queued');
 const [i]=api.pending(a);assert.equal(api.ack(a,i.id,'applied').status,'applied');assert.equal(api.ack(a,i.id,'applied').status,'applied');assert.equal(intents.commit({...c,code:p.code}).status,'applied');
 const code2=api.start(b).code;assert.equal(links.claim({actor,code:code2}),false);
 api.recordReply({eventId:'2',actorId:'123'},'reply',c.linkId);assert.equal(api.offset(),3);assert.equal(api.peek().text,'تم تأكيد حفظ المصروف في عَ التابلوه.');api.finish('ack:'+i.id,0);assert.equal(api.peek().text,'reply');api.recordReply({eventId:'2',actorId:'123'},'duplicate',c.linkId);assert.equal(s.outbox.length,1);
 api.revoke(a);assert.equal(links.resolve(actor),null);assert.equal(api.peek(),null);assert.throws(()=>gateway.read({...c,operation:'status'}));
 assert.equal(links.claim({actor,code:code2}).status,'pending');t+=600001;assert.equal(api.status(b).claimed,false);
});

test('alert opt-in, cooldown, revoke and no repeat on unchanged snapshot',()=>{
 let s=initialState(),counter=0,t=Date.parse('2026-12-14T00:00:00Z');const {api,links}=createState({tx:fn=>{const c=structuredClone(s);const v=fn(c);s=c;return v;},random:n=>String(++counter).padStart(n===32?43:32,'x'),hash:x=>'h'+x,clock:()=>t});const k='a'.repeat(43),actor={actorId:'123'};const {code}=api.start(k);links.claim({actor,code});api.confirm(k,'123',false);const projection={vehicleId:'v1',label:'Car',reports:{vehicles:'Car',status:'OK'},urgent:1};api.sync(k,projection);assert.equal(api.peek(),null);api.preferences(k,{notify:true});api.sync(k,{...projection,urgent:2});assert.ok(api.peek().notice);api.finish(api.peek().eventId,0);api.sync(k,{...projection,urgent:2});assert.equal(api.peek(),null);api.sync(k,{...projection,urgent:3});assert.equal(api.peek(),null);t+=3600001;api.sync(k,{...projection,urgent:4});assert.ok(api.peek().notice);api.preferences(k,{notify:false});assert.equal(api.peek(),null);
});
