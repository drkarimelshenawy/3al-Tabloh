'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {once} = require('node:events');
const {configure,configureAndroidGeoapify} = require('../scripts/configure-geoapify-routing.cjs');
const {normalize,routeInput,createGateway,ATTRIBUTION} = require('../server/geoapify/gateway.cjs');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const config=JSON.stringify({appId:'com.altabloh.app',plugins:{TablohNavigation:{valhallaEndpoint:'https://local-owner.example.test/route'}}});
const html='<meta http-equiv="Content-Security-Policy" content="default-src \'self\'; connect-src \'self\' https://local-owner.example.test; object-src \'none\'">';
const endpoint='https://gateway.example.test/route';
const synthetic=[[30,27],[30.001,27],[30.002,27.002],[30.003,27.002]];
const data={locations:[synthetic[0],synthetic.at(-1)].map(([lon,lat])=>({lat,lon})),costing:'auto',format:'osrm',shape_format:'geojson',language:'en-US',units:'kilometers',alternates:2};
const fixture=()=>({type:'FeatureCollection',features:[{type:'Feature',properties:{distance:520,time:61,distance_units:'meters',legs:[{distance:520,time:61,steps:[
 {from_index:0,to_index:1,distance:140,time:15,instruction:{type:'StartAt'}},
 {from_index:1,to_index:2,distance:250,time:25,instruction:{type:'Right'}},
 {from_index:2,to_index:3,distance:130,time:21,instruction:{type:'Roundabout',roundabout_exit:2}},
 {from_index:3,to_index:3,distance:0,time:0,instruction:{type:'DestinationReached'}}
]}]},geometry:{type:'MultiLineString',coordinates:[synthetic]}}]});
test('Android takes only a build-authorized gateway and does not replace Valhalla',()=>{
 const got=configure(config,html,endpoint);
 assert.deepEqual(JSON.parse(got.configText).plugins.TablohNavigation,{valhallaEndpoint:'https://local-owner.example.test/route',geoapifyEndpoint:endpoint});
 assert.match(got.html,/connect-src 'self' https:\/\/local-owner\.example\.test https:\/\/gateway\.example\.test;/);
 assert.deepEqual(configure(got.configText,got.html,endpoint),got);
 for(const denied of ['http://gateway.example.test/route','https://gateway.example.test/route?k=abc',
 'https://gateway.example.test/route#bad','https://api.geoapify.com/route','https://u:p@gateway.example.test/route','https://gateway.example.test/anything'])
  assert.throws(()=>configure(config,html,denied),/authorized Geoapify/);
 assert.throws(()=>configure(config,html,'https://local-owner.example.test/route'),/must be separate/);
 assert.throws(()=>configure(got.configText,html,'https://new-gateway.example.test/route'),/Resync Android/);
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'geoapify-config-'));
 try {
  fs.writeFileSync(path.join(dir,'capacitor.config.json'),got.configText);
  assert.throws(()=>configureAndroidGeoapify(dir,undefined),/Resync Android/);
 } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});
test('only passenger-car point-to-point requests, never arbitrary upstream behavior',()=>{
 assert.deepEqual(routeInput(data),[synthetic[0],synthetic.at(-1)]);
 for (const bad of [{...data,costing:'motorcycle'},{...data,locations:[...data.locations,data.locations[0]]},
 {...data,locations:[data.locations[0],data.locations[0]]},{...data,locations:[{lat:91,lon:0},data.locations[1]]}])
  assert.equal(routeInput(bad),null);
});
test('normalizes GeoJSON coordinates, metric units and maneuver instructions without synthesizing unsupported steps',()=>{
 const routes=normalize(fixture(),routeInput(data));
 assert.equal(routes.length,1);
 assert.deepEqual(routes[0].geometry,{type:'LineString',coordinates:synthetic});
 assert.equal(routes[0].distance,520); assert.equal(routes[0].duration,61);
 const steps=routes[0].legs[0].steps;
 assert.deepEqual(steps.map(s=>[s.maneuver.type,s.maneuver.modifier,s.maneuver.exit]),[
 ['depart',undefined,undefined],['turn','right',undefined],['roundabout',undefined,2],['arrive',undefined,undefined]]);
 assert.deepEqual(steps[1].maneuver.location,synthetic[1]);
 for(const mutate of [
  f=>f.features[0].properties.distance_units='Miles',
  f=>f.features[0].properties.legs[0].steps[1].to_index=99,
  f=>f.features[0].properties.legs[0].steps[1].instruction.type='Bogus',
  f=>f.features[0].properties.legs[0].steps.pop(),
  f=>f.features[0].geometry.coordinates=[synthetic.map(c=>[c[0]+1,c[1]])]
 ]) { const bad=fixture(); mutate(bad); assert.deepEqual(normalize(bad,routeInput(data)),[]); }
});
test('HTTP fixture only: origin restrictions, normalization, quota and no key leak',async()=>{
 let calls=0;let clock=Date.UTC(2026,0,1);const key='FAKE_SYNTHETIC_TEST_SECRET_ONLY';
 const server=createGateway({apiKey:key,now:()=>clock,maxPerDay:3,fetcher:async(url,opts)=>{
  calls++;
  assert.equal(url.origin,'https://api.geoapify.com'); assert.equal(url.pathname,'/v1/routing');
  assert.equal(url.searchParams.get('waypoints'),'27,30|27.002,30.003');
  assert.equal(url.searchParams.get('apiKey'),key);
  assert.equal(url.searchParams.get('mode'),'drive');
  assert.equal(url.searchParams.get('details'),'instruction_details');
  assert.equal(url.searchParams.has('alternates'),false); assert.equal(opts.redirect,'manual'); assert.equal(opts.cache,'no-store');
  if(calls===2)return new Response('upstream deliberately echoed '+key,{status:429,headers:{'Retry-After':'120'}});
  if(calls===3){const echo=fixture();echo.features[0].properties.legs[0].steps[1].name=key;return Response.json(echo);}
  return Response.json({...fixture(),unmappedApiKey:key});
 }});
 server.listen(0,'127.0.0.1');await once(server,'listening');
 try{
  const url='http://127.0.0.1:'+server.address().port+'/route';
  const request=(origin='https://localhost',body=data)=>fetch(url,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
  assert.equal((await request('https://unapproved.example.test')).status,403);
  assert.equal((await request(undefined,{...data,costing:'motorcycle'})).status,400);
  assert.equal(calls,0);
  const ok=await request();
  assert.equal(ok.headers.get('access-control-allow-origin'),'https://localhost');
  assert.equal(ok.headers.get('cache-control'),'no-store');
  const body=await ok.text();assert.ok(!body.includes(key));
  assert.equal(JSON.parse(body).attribution,ATTRIBUTION);
  clock+=1000;
  const quota=await request();assert.equal(quota.status,429);assert.equal(quota.headers.get('retry-after'),'120');
  assert.deepEqual(await quota.json(),{error:'quota'});
  clock+=1000;
  assert.equal((await request()).status,429);assert.equal(calls,2);
  clock+=120000;
  const echo=await request();assert.equal(echo.status,503);assert.deepEqual(await echo.json(),{error:'provider-unavailable'});
  clock+=1000;
  assert.equal((await request()).status,429);assert.equal(calls,3);
 } finally {server.closeAllConnections(); await new Promise(resolve=>server.close(resolve));}
});
test('Worker entry fails closed without its secret and the shared handler bounds a stalled upstream',async()=>{
 const worker=(await import('../server/geoapify/worker.mjs')).default;
 const {createFetchHandler}=await import('../server/geoapify/adapter.mjs');
 const req=()=>new Request('https://fixture.example.test/route',{method:'POST',
  headers:{Origin:'https://localhost','Content-Type':'application/json'},body:JSON.stringify(data)});
 assert.equal((await worker.fetch(req(),{})).status,503);
 const handle=createFetchHandler({apiKey:'FAKE_SYNTHETIC_TEST_SECRET_ONLY',timeoutMs:20,fetcher:()=>new Promise(()=>{})});
 const timed=await handle(req());
 assert.equal(timed.status,504);assert.deepEqual(await timed.json(),{error:'timeout'});
});

test('quota admission sees no coordinates and can reject before any credit is spent',async()=>{
 const {createFetchHandler}=await import('../server/geoapify/adapter.mjs');
 const req=new Request('https://fixture.example.test/route',{method:'POST',
  headers:{Origin:'https://localhost','Content-Type':'application/json'},body:JSON.stringify(data)});
 let called=false;
 const h=createFetchHandler({apiKey:'FAKE_SYNTHETIC_TEST_SECRET_ONLY',fetcher:()=>{called=true;},admit:info=>{
  assert.deepEqual(Object.keys(info),['now','signal']);return {retryAfter:42};
 }});
 const limited=await h(req);
 assert.equal(limited.status,429);assert.equal(limited.headers.get('retry-after'),'42');assert.equal(called,false);
});

test('deployed Worker requires and consults shared quota without sending it private waypoints',async()=>{
 const worker=(await import('../server/geoapify/worker.mjs')).default;
 const req=()=>new Request('https://fixture.example.test/route',{method:'POST',
  headers:{Origin:'https://localhost','Content-Type':'application/json'},body:JSON.stringify(data)});
 const secret='FAKE_SYNTHETIC_TEST_SECRET_ONLY';
 assert.equal((await worker.fetch(req(),{GEOAPIFY_API_KEY:secret})).status,503);
 let reserved=0;
 const quota={
  idFromName(name){assert.equal(name,'geoapify-routing-pilot');return 'internal-id';},
  get(id){assert.equal(id,'internal-id');return {fetch:async(url,init)=>{
   assert.equal(url,'https://quota.internal/admit');assert.equal(init.method,'POST');assert.equal(init.body,undefined);
   reserved++;return new Response(null,{status:429,headers:{'Retry-After':'2'}});
  }}}
 };
 const response=await worker.fetch(req(),{GEOAPIFY_API_KEY:secret,ROUTE_QUOTA:quota});
 assert.equal(response.status,429);assert.equal(response.headers.get('Retry-After'),'2');assert.equal(reserved,1);
});
