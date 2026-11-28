import {test} from 'node:test';import assert from 'node:assert/strict';
test('pilot config is isolated from production and never reuses production cache',async()=>{
 const store=new Map(),urls=[];globalThis.Capacitor={isNativePlatform:()=>true};globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const realFetch=globalThis.fetch;
 try{
  globalThis.fetch=async url=>{urls.push(url);return Response.json({schemaVersion:1,projectId:'altabloh',platform:'android',revision:1,expiresAt:Date.now()+3600000,maintenance:url.includes('/pilot/'),flags:{disable_bulletins:url.includes('/pilot/')}})};
  const m=await import('../assets/appcore-config.mjs?isolated-test');
  assert.equal(urls.length,0,'module import must not start a non-browser request');
  assert.equal((await m.refresh()).maintenance,false);assert.equal(m.pilotScope(),false);
  store.set('appcore:pilot:token','a'.repeat(64));assert.equal(m.pilotScope(),true);assert.equal((await m.refresh()).maintenance,true);
  assert.ok(store.has('appcore:v1:altabloh:android:pilot'));assert.ok(store.has('appcore:v1:altabloh:android'));
  store.delete('appcore:pilot:token');assert.equal(m.config().maintenance,false);assert.equal((await m.refresh()).maintenance,false);
  assert.equal(urls.length,3);assert.match(urls[0],/\/v1\/apps\//);assert.match(urls[1],/\/v1\/pilot\/apps\//);assert.match(urls[2],/\/v1\/apps\//);
 }finally{globalThis.fetch=realFetch;delete globalThis.Capacitor;delete globalThis.localStorage}
});
test('concurrent refresh coalesces; late production and pilot responses cannot cross scope or overwrite newer cache',async()=>{
 const store=new Map(),calls=[];globalThis.Capacitor={isNativePlatform:()=>true};globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const realFetch=globalThis.fetch;
 const reply=(call,revision,maintenance)=>call.resolve(Response.json({schemaVersion:1,projectId:'altabloh',platform:'android',revision,expiresAt:Date.now()+3600000,maintenance,flags:{disable_bulletins:maintenance}}));
 try{
  globalThis.fetch=(url,opts)=>new Promise(resolve=>calls.push({url,signal:opts.signal,resolve}));
  const m=await import('../assets/appcore-config.mjs?race-test');
  const first=m.refresh();assert.equal(m.refresh(),first);await Promise.resolve();assert.equal(calls.length,1);
  store.set('appcore:pilot:token','a'.repeat(64));const pilot=m.refresh();await Promise.resolve();assert.equal(calls.length,2);assert.ok(calls[0].signal.aborted);assert.match(calls[1].url,/\/v1\/pilot\/apps\//);
  store.delete('appcore:pilot:token');assert.equal(m.config().revision,0);const latest=m.refresh();await Promise.resolve();assert.equal(calls.length,3);assert.ok(calls[1].signal.aborted);
  reply(calls[2],3,false);assert.equal((await latest).revision,3);
  reply(calls[0],9,true);reply(calls[1],8,true);assert.equal((await first).source,'local');assert.equal((await pilot).source,'local');
  assert.equal(m.config().revision,3);assert.equal(m.config().maintenance,false);assert.equal(JSON.parse(store.get('appcore:v1:altabloh:android')).revision,3);assert.ok(!store.has('appcore:v1:altabloh:android:pilot'));
 }finally{globalThis.fetch=realFetch;delete globalThis.Capacitor;delete globalThis.localStorage}
});
test('browser startup and explicit refresh share one request and pairing events invalidate it',async()=>{
 const store=new Map(),calls=[],events=new EventTarget(),realFetch=globalThis.fetch;
 const originals=Object.fromEntries(['document','addEventListener','Capacitor','localStorage'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 try{
  globalThis.Capacitor={isNativePlatform:()=>true};globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};globalThis.document={visibilityState:'visible',addEventListener(){}};globalThis.addEventListener=events.addEventListener.bind(events);
  globalThis.fetch=(url,opts)=>new Promise(resolve=>calls.push({url,signal:opts.signal,resolve}));
  const m=await import('../assets/appcore-config.mjs?browser-startup-test');const first=m.refresh();assert.equal(calls.length,1);
  store.set('appcore:pilot:token','b'.repeat(64));events.dispatchEvent(new Event('appcore-pilot-change'));const second=m.refresh();await Promise.resolve();assert.equal(calls.length,2);assert.ok(calls[0].signal.aborted);
  for(const [i,c] of calls.entries())c.resolve(Response.json({schemaVersion:1,projectId:'altabloh',platform:'android',revision:i+1,expiresAt:Date.now()+3600000,maintenance:i===1,flags:{}}));
  assert.equal((await first).source,'local');assert.equal((await second).maintenance,true);assert.equal(m.config().revision,2);
 }finally{globalThis.fetch=realFetch;for(const [k,d] of Object.entries(originals)){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]}}
});
