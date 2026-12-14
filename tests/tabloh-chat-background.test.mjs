import test from 'node:test';import assert from 'node:assert/strict';import {createState,initialState} from '../server/tabloh-chat/state.mjs';
test('background retries retain capture time and cannot override consent or newer data',()=>{
 let s=initialState(),i=0,t=Date.parse('2026-12-14T10:00:00Z');const {api,links}=createState({tx:fn=>{const c=structuredClone(s);const r=fn(c);s=c;return r;},random:n=>String(++i).padStart(n===32?43:32,'x'),hash:x=>x,clock:()=>t});
 const token='a'.repeat(43),actor={actorId:'123'},code=api.start(token).code;links.claim({actor,code});api.confirm(token,'123',false);
 const snap={vehicleId:'v1',label:'Car',reports:{vehicles:'Car',status:'OK'}};
 assert.throws(()=>api.autoPolicy(token,'v1'));api.sync(token,snap);const policy=api.autoPolicy(token,'v1');
 const capturedAt=new Date(t+1000).toISOString();t+=60000;
 assert.equal(api.sync(token,{...snap,autoId:policy.id,capturedAt}).syncedAt,capturedAt);
 const current=api.sync(token,{...snap,reports:{vehicles:'Car',status:'NEW'},capturedAt:new Date(t).toISOString()});assert.equal(api.sync(token,{...snap,autoId:policy.id,capturedAt}).stale,true);
 assert.equal(api.deviceSummary(token).reports.status,'NEW');assert.equal(api.deviceSummary(token).syncedAt,current.syncedAt);
 api.autoPolicy(token,null);assert.throws(()=>api.sync(token,{...snap,autoId:policy.id,capturedAt}));
 const newPolicy=api.autoPolicy(token,'v1');t+=1000;api.sync(token,{...snap,vehicleId:'v2',capturedAt:new Date(t).toISOString()});assert.throws(()=>api.sync(token,{...snap,autoId:newPolicy.id,capturedAt}));
 assert.throws(()=>api.sync(token,{...snap,capturedAt:'invalid'}));assert.throws(()=>api.sync(token,{...snap,capturedAt:new Date(t-86400001).toISOString()}));
});
