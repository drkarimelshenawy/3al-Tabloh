import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHandler, LIMITS} from './worker.mjs';
import {BudgetStore} from './budget-store.mjs';

const URL='https://trial.example.org/v1/workshop/ask',origin='https://localhost';
const good={question:'ليه الحرارة بتعلى؟',language:'ar'};
function request(body=good,options={}){
 return new Request(URL,{
  method:'POST',body:JSON.stringify(body),
  headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'},...options,
 });
}
function setup({cf,or,stub={},env={}}={}){
 const seen=[];
 const fetcher=async (...args)=>{seen.push(['openrouter',...args]);return or?.(...args)};
 const handler=createHandler({fetcher,wait:20});
 const allowed={ok:true};
 const config={ALLOWED_ORIGINS:origin,AI_TRIAL_ENABLED:'true',WORKERS_AI_FREE_PLAN_CONFIRMED:'true',
  OPENROUTER_FREE_APPROVED:'true',OPENROUTER_API_KEY:'mock-test-key',
  RATE_HASH_SECRET:'not-real-32-character-rate-secret-for-unit-test',
  AI:{run:async(...args)=>{seen.push(['workers-ai',...args]);return cf?.(...args)}},
  BUDGET:{idFromName:id=>id,get:()=>({
   reserveRequest:async user=>{assert.match(user,/^[0-9a-f]{64}$/);return allowed},
   reserveProvider:async()=>allowed,cooldown:async(...args)=>{seen.push(['cooldown',...args])},...stub,
  })},...env,
 };
 return {handle:req=>handler(req,config),seen};
}
test('default/config-off fails closed; no request reaches a provider',async()=>{
 const {handle,seen}=setup({env:{AI_TRIAL_ENABLED:'false'}});
 assert.equal((await handle(request())).status,503);
 assert.deepEqual(seen,[]);
});
test('CORS allows trusted app origin; missing or foreign origin does not use budget',async()=>{
 let reserves=0;
 const {handle}=setup({stub:{reserveRequest:async()=>{++reserves;return {ok:true}}}});
 const preflight=await handle(request(good,{method:'OPTIONS',body:undefined,headers:{Origin:origin}}));
 assert.equal(preflight.status,204);
 assert.equal(preflight.headers.get('Access-Control-Allow-Origin'),origin);
 const blocked=await handle(request(good,{headers:{Origin:'https://unrelated.example'}}));
 assert.equal(blocked.status,403);
 assert.equal(blocked.headers.get('Access-Control-Allow-Origin'),null);
 assert.equal(reserves,0);
});
test('gateway refuses records/history/account/nested and oversized payloads before providers',async()=>{
 const {handle,seen}=setup();
 for(const payload of [{...good,maintenance:[]},{...good,history:[]},{...good,key:'supplied-client-key'},
  {question:{text:'q'},language:'ar'},{...good,question:'x'.repeat(701)},{...good,question:'a'.repeat(5000)}]){
  assert.equal((await handle(request(payload))).status,400);
 }
 assert.deepEqual(seen,[]);
});
test('question-only Cloudflare call has output cap, no prompt persistence and no AI tools',async()=>{
 const {handle,seen}=setup({cf:()=>({response:'اعرض العربية على فني.'})});
 const result=await handle(request());
 assert.equal(result.status,200);
 assert.equal(result.headers.get('Cache-Control'),'no-store');
 assert.deepEqual(await result.json(),{answer:'اعرض العربية على فني.',provider:'workers-ai'});
 assert.equal(seen.length,1);
 assert.equal(seen[0][2].max_tokens,320);
 assert.equal(seen[0][2].tools,undefined);
 assert.deepEqual(seen[0][2].messages[1],{role:'user',content:good.question});
});
test('known exhausted Cloudflare allowance uses only configured free, privacy-filtered OpenRouter',async()=>{
 const {handle,seen}=setup({stub:{reserveProvider:async name=>name==='workers-ai'?{ok:false,retry:600}:{ok:true}},
  or:async()=>Response.json({choices:[{message:{content:'Test reply'}}]})});
 assert.deepEqual(await (await handle(request())).json(),{answer:'Test reply',provider:'openrouter'});
 assert.equal(seen.length,1);
 assert.equal(seen[0][1],'https://openrouter.ai/api/v1/chat/completions');
 const payload=JSON.parse(seen[0][2].body);
 assert.deepEqual(payload.provider,{data_collection:'deny',zdr:true,max_price:{prompt:0,completion:0,request:0}});
 assert.equal(payload.model,'openrouter/free');
 assert.equal(payload.messages.length,2);
});
test('upstream 429 updates shared cooldown then falls back; both limited return bounded 429',async()=>{
 const {handle,seen}=setup({
  cf:()=>{throw Object.assign(new Error(),{status:429})},
  or:async()=>new Response(null,{status:429,headers:{'Retry-After':'900'}}),
 });
 const res=await handle(request());
 assert.equal(res.status,429);assert.equal(res.headers.get('Retry-After'),'60');
 assert.deepEqual(await res.json(),{error:'limit'});
 assert.deepEqual(seen.filter(row=>row[0]==='cooldown'),[['cooldown','workers-ai',60],['cooldown','openrouter',900]]);
});
test('provider is never hit if risk limiter fails or account permission flag is off',async()=>{
 const x=setup({env:{WORKERS_AI_FREE_PLAN_CONFIRMED:'false',OPENROUTER_FREE_APPROVED:'false'}});
 assert.equal((await x.handle(request())).status,503);assert.equal(x.seen.length,0);
 const limited=setup({stub:{reserveRequest:async()=>({ok:false,retry:120})}});
 assert.equal((await limited.handle(request())).status,429);assert.equal(limited.seen.length,0);
});
test('upstream failures never disclose keys/internal details and return local fallback signal',async()=>{
 const {handle}=setup({cf:()=>{throw new Error('mock-test-key')},or:async()=>Response.json({error:{code:403,message:'secret'}},{status:403})});
 const res=await handle(request());
 assert.equal(res.status,503);assert.deepEqual(await res.json(),{error:'unavailable'});
});
test('the reservation store enforces per-user and per-provider limits and cooldown',()=>{
 const db=new DatabaseSync(':memory:');
 const storage={
  sql:{exec:(sql,...args)=>{
   const stmt=db.prepare(sql);
   if(sql.startsWith('SELECT'))return {toArray:()=>stmt.all(...args)};
   stmt.run(...args);return null;
  }},
  transactionSync(fn){db.exec('BEGIN');try{const v=fn();db.exec('COMMIT');return v}catch(e){db.exec('ROLLBACK');throw e}},
 };
 try{
  const s=new BudgetStore(storage),user='a'.repeat(64);
  for(let i=0;i<LIMITS.user.minute;i++)assert.equal(s.reserveRequest(user).ok,true);
  assert.equal(s.reserveRequest(user).ok,false);
  assert.equal(s.reserveRequest('b'.repeat(64)).ok,true);
  for(let i=0;i<LIMITS.openrouter.minute;i++)assert.equal(s.reserveProvider('openrouter').ok,true);
  assert.equal(s.reserveProvider('openrouter').ok,false);
  assert.equal(s.reserveProvider('workers-ai').ok,true);
  s.cooldown('workers-ai',90);
  const held=s.reserveProvider('workers-ai');
  assert.equal(held.ok,false);assert.ok(held.retry>=89);
 }finally{db.close()}
});
