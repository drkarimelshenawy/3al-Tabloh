'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test');
test('shared budget guards rolling bursts without seeing locations',async()=>{
 const {reserve}=await import('../server/geoapify/quota.mjs');
 let state=null;
 for(let i=0;i<4;i++){const r=reserve(state,70_000+i*200);assert.equal(r.ok,true);state=r.state}
 assert.deepEqual(reserve(state,70_999),{ok:false,retryAfter:1});
 assert.equal(reserve(state,71_010).ok,true);
});
test('rolling daily cap persists across UTC midnight and declines high load',async()=>{
 const {reserve}=await import('../server/geoapify/quota.mjs');
 const day=86_400_000;
 const a=reserve(null,day-500,{maxCount:2});
 const b=reserve(a.state,day+600,{maxCount:2});
 const c=reserve(b.state,day+7000,{maxCount:2});
 assert.equal(c.ok,false);assert.ok(c.retryAfter>3600);
 assert.equal(reserve(b.state,2*day+3_601_000,{maxCount:2}).ok,true);
});

