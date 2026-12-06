/* Independent opt-in beta. No secrets, logs of message content, or paid models. */
const PATH='/v1/workshop/ask';
const MODEL='@cf/mistralai/mistral-small-3.1-24b-instruct';
const OR_URL='https://openrouter.ai/api/v1/chat/completions';
const MAX_OUTPUT=320;
const LIMITS={
 user:{minute:2,day:6}, total:{minute:15,day:100},
 'workers-ai':{minute:12,day:80}, openrouter:{minute:10,day:30},
};
const DAY=86400000;
const MINUTE=60000;
const aliases=['workers-ai','openrouter'];
class ProviderFailure extends Error {
 constructor(status,retry=0){super('provider-unavailable');this.status=status;this.retry=retry}
}
function reply(status,data,origin,headers={}){
 const h=new Headers({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',Vary:'Origin',...headers});
 if(origin)h.set('Access-Control-Allow-Origin',origin);
 if(!data)return new Response(null,{status,headers:h});
 return Response.json(data,{status,headers:h});
}
async function readInput(req){
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('Content-Type')||''))return null;
 if(!req.body||Number(req.headers.get('Content-Length'))>4096)return null;
 const reader=req.body.getReader(),parts=[];let length=0;
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   length+=value.byteLength;
   if(length>4096){void reader.cancel();return null}
   parts.push(value);
  }
  const bytes=new Uint8Array(length);let offset=0;
  for(const part of parts){bytes.set(part,offset);offset+=part.byteLength}
  const v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==2||!['ar','en'].includes(v.language)||typeof v.question!=='string')return null;
  const question=v.question.trim();
  if(!question||question.length>700||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(question))return null;
  return {question,language:v.language};
 }catch{return null}finally{reader.releaseLock()}
}
async function identity(ip,secret,now){
 const t=new TextEncoder();
 const key=await crypto.subtle.importKey('raw',t.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 // Rotate pseudonyms daily. No raw IP or question is stored.
 const hash=await crypto.subtle.sign('HMAC',key,t.encode(Math.floor(now/DAY)+':'+ip));
 return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
function retryAfter(raw,now=Date.now()){
 const n=raw==null?NaN:Number(raw),
 sec=Number.isFinite(n)?n:(Date.parse(raw)-now)/1000;
 return Math.ceil(Math.min(86400,Math.max(30,Number.isFinite(sec)?sec:60)));
}
function answerFrom(result){
 const s=result?.response??result?.choices?.[0]?.message?.content;
 if(typeof s!=='string')throw new ProviderFailure(502);
 const answer=s.trim().slice(0,3500);
 if(!answer)throw new ProviderFailure(502);
 return answer;
}
function messages({question,language}){
 return [
  {role:'system',content:'You are a general vehicle maintenance beta assistant. Reply in '+(language==='ar'?'clear Arabic':'English')+'. You cannot inspect the vehicle, its records, or its sensors. Explain uncertainty and do not invent specifications. Do not request personal identifiers, VINs or documents. Prefer safe, non-invasive checks. For dangerous symptoms prioritize stopping safely and consulting qualified help.'},
  {role:'user',content:question},
 ];
}
async function callCloudflare(env,input,wait){
 let timer;
 // The timeout bounds the user's wait, not necessarily upstream GPU execution;
 // count the attempt before making it so a timeout can't get around the cap.
 try{
  const v=await Promise.race([
   env.AI.run(MODEL,{messages:messages(input),max_tokens:MAX_OUTPUT,temperature:0.3}),
   new Promise((_,reject)=>{timer=setTimeout(()=>reject(new ProviderFailure(504)),wait)}),
  ]);
  return answerFrom(v);
 }catch(e){
  if(e instanceof ProviderFailure)throw e;
  const status=Number(e?.status??e?.httpStatusCode??0);
  throw new ProviderFailure(status===429?429:502,status===429?60:0);
 }finally{clearTimeout(timer)}
}
async function callOpenRouter(env,input,wait,fetcher){
 let res;
 try{
  res=await fetcher(OR_URL,{
   method:'POST',redirect:'error',signal:AbortSignal.timeout(wait),
   headers:{'Content-Type':'application/json',Authorization:'Bearer '+env.OPENROUTER_API_KEY},
   body:JSON.stringify({
    model:'openrouter/free',max_tokens:MAX_OUTPUT,messages:messages(input),
    provider:{data_collection:'deny',zdr:true,max_price:{prompt:0,completion:0,request:0}},
   }),
  });
 }catch{throw new ProviderFailure(502)}
 if(!res.ok)throw new ProviderFailure(res.status,res.status===429?retryAfter(res.headers.get('Retry-After')):0);
 try{
  const result=await res.json(),code=Number(result?.error?.code);
  if(result?.error)throw new ProviderFailure(code||502,code===429?60:0);
  return answerFrom(result);
 }catch(e){if(e instanceof ProviderFailure)throw e;throw new ProviderFailure(502)}
}
const enabled=(name,env)=>name==='workers-ai'
 ?env.WORKERS_AI_FREE_PLAN_CONFIRMED==='true'&&typeof env.AI?.run==='function'
 :env.OPENROUTER_FREE_APPROVED==='true'&&!!env.OPENROUTER_API_KEY;
export function createHandler({fetcher=globalThis.fetch,wait=10000}={}){
 return async (req,env)=>{
  if(new URL(req.url).pathname!==PATH)return reply(404,{error:'invalid'});
  const origin=req.headers.get('Origin'),allowed=(env.ALLOWED_ORIGINS||'').split(',').map(s=>s.trim());
  if(!origin||!allowed.includes(origin))return reply(403,{error:'invalid'});
  if(req.method==='OPTIONS')return reply(204,null,origin,{
   'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'600',
  });
  if(req.method!=='POST')return reply(405,{error:'invalid'},origin,{Allow:'POST, OPTIONS'});
  const providers=aliases.filter(name=>enabled(name,env));
  if(env.AI_TRIAL_ENABLED!=='true'||!providers.length||!env.BUDGET||env.RATE_HASH_SECRET?.length<32||!env.RATE_HASH_SECRET)
   return reply(503,{error:'unavailable'},origin);
  const ip=req.headers.get('CF-Connecting-IP');
  if(!ip||!(/^[\dA-Fa-f.:]{3,45}$/.test(ip)))return reply(503,{error:'unavailable'},origin);
  const input=await readInput(req);
  if(!input)return reply(400,{error:'invalid'},origin);
  try{
   const keys=env.BUDGET.get(env.BUDGET.idFromName('workshop-beta-v1'));
   const user=await identity(ip,env.RATE_HASH_SECRET,Date.now());
   const allowance=await keys.reserveRequest(user);
   if(!allowance.ok)return reply(429,{error:'limit'},origin,{'Retry-After':String(allowance.retry)});
   let limit=0,failed=false;
   for(const name of providers){
    if(req.signal.aborted)return reply(503,{error:'unavailable'},origin);
    const slot=await keys.reserveProvider(name);
    if(!slot.ok){limit=limit?Math.min(limit,slot.retry):slot.retry;continue}
    try{
     const answer=name==='workers-ai'?await callCloudflare(env,input,wait):await callOpenRouter(env,input,wait,fetcher);
     return reply(200,{answer,provider:name},origin);
    }catch(error){
     if(error.status===429){
      const seconds=error.retry||60;
      await keys.cooldown(name,seconds);
      limit=limit?Math.min(limit,seconds):seconds;
     }else{
      failed=true;
      // Don't rotate providers to try to overturn a moderation/validation denial.
      if([400,403,422,451].includes(error.status))break;
     }
    }
   }
   return !failed&&limit?reply(429,{error:'limit'},origin,{'Retry-After':String(limit)})
    :reply(503,{error:'unavailable'},origin);
  }catch{return reply(503,{error:'unavailable'},origin)}
 };
}
export default {fetch:createHandler()};
export {DAY,MINUTE,LIMITS};
