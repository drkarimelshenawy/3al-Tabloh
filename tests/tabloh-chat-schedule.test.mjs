import test from 'node:test';import assert from 'node:assert/strict';import {createState,initialState} from '../server/tabloh-chat/state.mjs';
test('scheduled summaries: Cairo hour, Friday, freshness, dedupe and opt-out',()=>{
 let s=initialState(),i=0,t=Date.parse('2026-12-18T07:00:00Z');
 const {api,links}=createState({tx:fn=>{let copy=structuredClone(s);const r=fn(copy);s=copy;return r;},random:n=>String(++i).padStart(n===32?43:32,'x'),hash:x=>'h'+x,clock:()=>t});
 const token='a'.repeat(43),actor={actorId:'123'},code=api.start(token).code;links.claim({actor,code});api.confirm(token,'123',true);
 const snap={vehicleId:'v1',label:'Car',reports:{vehicles:'Car',status:'OK',reports:'100 EGP',alerts:'0 urgent'}};
 api.sync(token,snap);assert.equal(api.schedule(),0);
 api.preferences(token,{notify:false,digest:'weekly',digestHour:9});assert.equal(api.schedule(),1);assert.equal(api.schedule(),0);assert.ok(api.peek().text.includes('100 EGP'));api.finish(api.peek().eventId,0);
 t+=86400000;api.sync(token,snap);assert.equal(api.schedule(),0);
 api.preferences(token,{notify:false,digest:'daily',digestHour:9});assert.equal(api.schedule(),1);
 api.preferences(token,{notify:false,digest:'off',digestHour:9});assert.equal(api.peek(),null);
 t+=86400000*3;api.preferences(token,{notify:false,digest:'daily',digestHour:9});assert.equal(api.schedule(),0);
 api.sync(token,snap);assert.equal(api.schedule(),1);api.revoke(token);assert.equal(api.peek(),null);
});
test('disabling expense writes discards unconfirmed and queued requests',()=>{
 let s=initialState(),i=0;const {api,links,intents}=createState({tx:fn=>{let c=structuredClone(s);let r=fn(c);s=c;return r;},random:n=>String(++i).padStart(n===32?43:32,'x'),hash:x=>'h'+x});
 const token='b'.repeat(43),actor={actorId:'456'},code=api.start(token).code;links.claim({actor,code});api.confirm(token,'456',true);api.sync(token,{vehicleId:'v',label:'Car',reports:{vehicles:'Car',status:'OK'}});
 const c={...links.resolve(actor),actor,eventId:'1',currency:'EGP',amount:10,description:'test'};const p=intents.prepare(c);assert.ok(p);assert.equal(intents.commit({...c,code:p.code}).status,'queued');api.preferences(token,{notify:false,write:false});assert.equal(api.pending(token).length,0);assert.equal(intents.commit({...c,code:p.code}),null);
});

test('queued notices do not survive vehicle switching or resolved urgent count',()=>{
 let s=initialState(),i=0,t=Date.parse('2026-12-18T07:00:00Z');const {api,links}=createState({tx:fn=>{const c=structuredClone(s);const r=fn(c);s=c;return r;},random:n=>String(++i).padStart(n===32?43:32,'x'),hash:x=>'h'+x,clock:()=>t});
 const token='c'.repeat(43),actor={actorId:'789'},code=api.start(token).code;links.claim({actor,code});api.confirm(token,'789',false);
 api.preferences(token,{notify:true,digest:'daily',digestHour:9});const snap={vehicleId:'v1',label:'Car',reports:{vehicles:'Car',status:'OK',reports:'100 EGP'},urgent:2};api.sync(token,snap);assert.ok(api.peek().notice);api.schedule();t+=1000;api.sync(token,{...snap,urgent:0});assert.ok(api.peek().digest);api.sync(token,{...snap,vehicleId:'v2',urgent:0});assert.equal(api.peek(),null);
});
