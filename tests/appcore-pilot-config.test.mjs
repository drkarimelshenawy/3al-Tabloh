import {test} from 'node:test';import assert from 'node:assert/strict';
test('pilot config is isolated from production and never reuses production cache',async()=>{
 const store=new Map(),urls=[];globalThis.Capacitor={isNativePlatform:()=>true};globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const realFetch=globalThis.fetch;
 try{
  globalThis.fetch=async url=>{urls.push(url);return Response.json({schemaVersion:1,projectId:'altabloh',platform:'android',revision:1,expiresAt:Date.now()+3600000,maintenance:url.includes('/pilot/'),flags:{disable_bulletins:url.includes('/pilot/')}})};
  const m=await import('../assets/appcore-config.mjs?isolated-test');
  assert.equal((await m.refresh()).maintenance,false);assert.equal(m.pilotScope(),false);
  store.set('appcore:pilot:token','a'.repeat(64));assert.equal(m.pilotScope(),true);assert.equal((await m.refresh()).maintenance,true);
  assert.ok(store.has('appcore:v1:altabloh:android:pilot'));assert.ok(store.has('appcore:v1:altabloh:android'));
  store.delete('appcore:pilot:token');assert.equal(m.config().maintenance,false);assert.equal((await m.refresh()).maintenance,false);
  assert.match(urls[0],/\/v1\/apps\//);assert.match(urls[1],/\/v1\/pilot\/apps\//);assert.match(urls[2],/\/v1\/apps\//);
 }finally{globalThis.fetch=realFetch;delete globalThis.Capacitor;delete globalThis.localStorage}
});
