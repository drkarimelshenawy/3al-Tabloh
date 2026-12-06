import {DAY,MINUTE,LIMITS} from './worker.mjs';
// The SQLite-backed singleton performs atomic, shared reservations. No eventual
// KV counters: distinct Worker instances must not each spend the same quota.
export class BudgetStore {
 constructor(storage){
  this.storage=storage;this.sql=storage.sql;
  this.sql.exec('CREATE TABLE IF NOT EXISTS usage (scope TEXT, window INTEGER, used INTEGER, expires INTEGER, PRIMARY KEY(scope, window))');
  this.sql.exec('CREATE INDEX IF NOT EXISTS usage_expiry ON usage(expires)');
  this.sql.exec('CREATE TABLE IF NOT EXISTS hold (scope TEXT PRIMARY KEY, until INTEGER)');
 }
 count(scopes){
  const now=Date.now();
  const checks=scopes.flatMap(([scope,limits])=>[[scope+':m',MINUTE,limits.minute],[scope+':d',DAY,limits.day]]).map(
   ([scope,ms,max])=>({scope,window:Math.floor(now/ms),expires:(Math.floor(now/ms)+1)*ms,max})
  );
  return this.storage.transactionSync(()=>{
   this.sql.exec('DELETE FROM usage WHERE expires<=?',now);
   for(const c of checks){
    const row=this.sql.exec('SELECT used FROM usage WHERE scope=? AND window=?',c.scope,c.window).toArray()[0];
    if(row?.used>=c.max)return {ok:false,retry:Math.max(1,Math.ceil((c.expires-now)/1000))};
   }
   for(const c of checks)this.sql.exec('INSERT INTO usage(scope,window,used,expires) VALUES(?,?,1,?) ON CONFLICT(scope,window) DO UPDATE SET used=used+1',c.scope,c.window,c.expires);
   return {ok:true};
  });
 }
 reserveRequest(user){
  if(!/^[0-9a-f]{64}$/.test(user))throw new Error('invalid-key');
  return this.count([['total',LIMITS.total],['user:'+user,LIMITS.user]]);
 }
 reserveProvider(name){
  if(!['workers-ai','openrouter'].includes(name))throw new Error('invalid-provider');
  const until=this.sql.exec('SELECT until FROM hold WHERE scope=?',name).toArray()[0]?.until||0;
  if(until>Date.now())return {ok:false,retry:Math.max(1,Math.ceil((until-Date.now())/1000))};
  return this.count([[name,LIMITS[name]]]);
 }
 cooldown(name,seconds){
  if(!['workers-ai','openrouter'].includes(name)||!Number.isSafeInteger(seconds))throw new Error('invalid-cooldown');
  const until=Date.now()+Math.max(30,Math.min(seconds,86400))*1000;
  this.sql.exec('INSERT INTO hold(scope,until) VALUES(?,?) ON CONFLICT(scope) DO UPDATE SET until=MAX(until,excluded.until)',name,until);
 }
}
