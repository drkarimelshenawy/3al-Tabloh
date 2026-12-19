// Global request guard for a dedicated Geoapify project on Workers Free.
// Persists counters only; this object never sees the waypoints or API key.
const HOUR=3_600_000;
export function reserve(state,now,limits={}){
 const maxSec=limits.maxSec??4,maxCount=limits.maxCount??2000;
 const hour=Math.floor(now/HOUR);
 const list=Array.isArray(state?.hours)?state.hours.filter(row=>Array.isArray(row)&&
  Number.isInteger(row[0])&&row[0]>=hour-24&&row[0]<=hour&&Number.isInteger(row[1])&&row[1]>0).map(row=>row.slice()):[];
 const recent=Array.isArray(state?.recent)?state.recent.filter(t=>Number.isFinite(t)&&t>now-1000&&t<=now):[];
 const total=list.reduce((a,row)=>a+row[1],0);
 if(total>=maxCount)return {ok:false,retryAfter:Math.max(1,Math.ceil(((Math.min(...list.map(row=>row[0]))+25)*HOUR-now)/1000))};
 if(recent.length>=maxSec)return {ok:false,retryAfter:1};
 const current=list.find(row=>row[0]===hour);
 if(current)current[1]++;else list.push([hour,1]);
 recent.push(now);
 return {ok:true,state:{hours:list,recent}};
}

export class RouteQuota {
 constructor(ctx,env){
  this.storage=ctx.storage;
  this.sql=ctx.storage.sql;
  const daily=Number(env.GEOAPIFY_PILOT_REQUESTS_PER_DAY||2000);
  if(!Number.isInteger(daily)||daily<1||daily>2400)throw Error('invalid-pilot-request-budget');
  this.limits={maxSec:4,maxCount:daily};
  this.sql.exec('CREATE TABLE IF NOT EXISTS quota (id INTEGER PRIMARY KEY, counters TEXT NOT NULL)');
 }
 async fetch(request){
  if(request.method!=='POST')return new Response(null,{status:405});
  const result=this.storage.transactionSync(()=>{
   const row=this.sql.exec('SELECT counters FROM quota WHERE id = 1').toArray()[0];
   const state=row?JSON.parse(row.counters):null;
   const result=reserve(state,Date.now(),this.limits);
   if(result.ok)this.sql.exec('INSERT INTO quota (id,counters) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET counters = excluded.counters',JSON.stringify(result.state));
   return result;
  });
  if(!result.ok)return new Response(null,{status:429,headers:{'Retry-After':String(result.retryAfter)}});
  return new Response(null,{status:204});
 }
}

