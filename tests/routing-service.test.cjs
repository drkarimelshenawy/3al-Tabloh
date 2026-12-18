'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../cockpit/navigation-core.js');
const { createRouter } = require('../cockpit/routing-service.js');
const from = [31.232, 30.041], turn = [31.235, 30.042], to = [31.235, 30.047];
const query = { from, to, alternatives: true };
const geometry = { type: 'LineString', coordinates: [from, turn, to] };
const summary = { distance: 940, duration: 130 };
const fixtures = { type: 'FeatureCollection', features: [{
 geometry, properties: { summary, segments: [{ steps: [
  { type: 11, way_points: [0, 1], distance: 360 },
  { type: 0, name: 'شارع النيل', way_points: [1, 2], distance: 580 },
  { type: 10, way_points: [2, 2], distance: 0 }
 ] }] }
}] };
const online = JSON.stringify({ code: 'Ok', routes: [{
 geometry, ...summary, legs: [{ steps: [
  { distance: 940, maneuver: { type: 'depart', location: from } },
  { distance: 0, maneuver: { type: 'arrive', location: to } }
 ] }]
}] });
const orsEndpoint = 'https://ors.example.test/directions/geojson', osrmBase = 'https://osrm.example.test';

test('normalizes ORS alternatives to the same precise geometry and Arabic guidance', async () => {
 const requests = [];
 const route = createRouter({ core, orsEndpoint, osrmBase, fetcher: async (url, options) => {
  requests.push(url);
  assert.equal(options.credentials, 'omit');
  assert.equal(options.redirect, 'error');
  assert.deepEqual(JSON.parse(options.body).coordinates, [from, to]);
  return Response.json({ ...fixtures, features: [...fixtures.features, ...fixtures.features] });
 }});
 const result = await route(query);
 assert.deepEqual(requests, [orsEndpoint]);
 assert.equal(result.length, 2);
 assert.deepEqual(result[0].steps[1].maneuver.location, turn);
 assert.match(core.instruction(result[0].steps[1], 'ar'), /انعطف يسارًا.*شارع النيل/);
});

test('429 obeys Retry-After while OSRM continues serving and later restores ORS', async () => {
 let clock = 1000, primary = 0, secondary = 0;
 const route = createRouter({ core, orsEndpoint, osrmBase, now: () => clock, fetcher: async url => {
  if (url === orsEndpoint) {
   if (++primary === 1) return new Response(null, { status: 429, headers: { 'Retry-After': '120' } });
   return Response.json(fixtures);
  }
  secondary++;
  return new Response(online);
 }});
 for (const advance of [0, 119000, 2000]) {
  clock += advance;
  assert.equal((await route(query))[0].distance, summary.distance);
 }
 assert.equal(primary, 2);
 assert.equal(secondary, 2);
});

test('cancellation aborts providers and skips fallback for a changed destination', async () => {
 let calls = 0, local = false;
 const controller = new AbortController();
 const route = createRouter({ core, orsEndpoint, osrmBase, local: async () => { local = true; }, fetcher: async (_url, { signal }) => {
  calls++;
  return new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
 }});
 const request = route(query, { signal: controller.signal });
 controller.abort();
 await assert.rejects(request, { name: 'AbortError' });
 assert.equal(calls, 1);
 assert.equal(local, false);
});

test('a provider deadline or malformed remote route falls back only to verified installed data', async () => {
 const localRoute = { source: 'downloaded' };
 let network = 0;
 const route = createRouter({ core, orsEndpoint, osrmBase, timeout: 15,
  local: async () => localRoute,
  fetcher: async (_url, { signal }) => {
   if (++network === 1) return new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
   const wrong = JSON.parse(online);
   wrong.routes[0].geometry.coordinates = [[42, 30], [43, 30]];
   return Response.json(wrong);
  } });
 assert.deepEqual(await route(query), [localRoute]);
 assert.equal(network, 2);
 assert.deepEqual(await route(query, { online: false }), [localRoute]);
 assert.equal(network, 2);
 await assert.rejects(createRouter({ core })(query, { online: false }), /offline-connectivity/);
});

test('hung adapter and hung response body each time out with OSRM fallback and a trusted provider label', async () => {
 for (const hang of ['fetch','body']) {
  const called=[];
  const route=createRouter({core,orsEndpoint,osrmBase,timeout:15,fetcher:async url=>{
   called.push(url);
   if(url===orsEndpoint){
    if(hang==='fetch')return new Promise(()=>{});
    return {ok:true,status:200,json:()=>new Promise(()=>{})};
   }
   return new Response(online);
  }});
  assert.equal((await route(query))[0].provider,'osrm');
  assert.equal(called.length,2);
 }
});
test('hung offline bridge has a deadline, with no accidental remote request', async () => {
 let calls=0;
 const route=createRouter({core,osrmBase,localTimeout:10,local:()=>new Promise(()=>{}),fetcher:()=>{calls++}});
 await assert.rejects(route(query,{online:false}),{name:'AbortError',message:'routing-timeout'});
 assert.equal(calls,0);
});
test('configuration timeout recovers on next request; cancellation does not wait for the bridge', async () => {
 const {createMapRouter}=require('../cockpit/routing-service.js');
 let reads=0;
 const route=createMapRouter({core,providerConfigTimeout:15,readProviders:()=>{
  if(++reads===1)return new Promise(()=>{});
  return {osrmBase};
 },fetcher:async()=>new Response(online)});
 const controller=new AbortController();
 const aborted=route(query,{native:true,signal:controller.signal});controller.abort();
 await assert.rejects(aborted,{name:'AbortError'});
 await assert.rejects(route(query,{native:true}),/routing-not-configured/);
 assert.equal((await route(query,{native:true}))[0].provider,'osrm');
});

const valhallaEndpoint='https://routing.example.test/route';
test('both map renderers share explicitly configured Valhalla with no legacy or URL coordinate fallback', async () => {
 const {createMapRouter}=require('../cockpit/routing-service.js');
 const requests=[];
 const route=createMapRouter({core,legacyOsrmBase:osrmBase,readProviders:async()=>({valhallaEndpoint}),
  fetcher:async (url,options)=>{
   requests.push(url);
   assert.equal(options.method,'POST');
   assert.equal(options.credentials,'omit');
   assert.equal(options.redirect,'error');
   assert.equal(options.cache,'no-store');
   assert.equal(options.referrerPolicy,'no-referrer');
   assert.deepEqual(JSON.parse(options.body),{
    locations:[{lat:from[1],lon:from[0]},{lat:to[1],lon:to[0]}],costing:'auto',format:'osrm',
    shape_format:'geojson',language:'en-US',units:'kilometers',alternates:2
   });
   return new Response(online);
  }});
 for(const native of [true,false]){
  const [result]=await route(query,{native});
  assert.equal(result.provider,'valhalla');
  assert.deepEqual(result.geometry.coordinates,geometry.coordinates);
  assert.equal(result.steps.at(-1).maneuver.type,'arrive');
 }
 assert.deepEqual(requests,[valhallaEndpoint,valhallaEndpoint]);
});

test('configured routing errors fall back to installed data and explicitly offline requests never read providers', async () => {
 const {createMapRouter}=require('../cockpit/routing-service.js');
 const local={source:'downloaded'};
 let reads=0,calls=0;
 const route=createMapRouter({core,legacyOsrmBase:osrmBase,readProviders:async()=>{reads++;return {valhallaEndpoint}},
  local:async()=>local,fetcher:async url=>{calls++;assert.equal(url,valhallaEndpoint);return new Response(null,{status:503})}});
 assert.deepEqual(await route(query,{native:true,online:false}),[local]);
 assert.equal(reads,0);
 assert.equal(calls,0);
 assert.deepEqual(await route(query,{native:true}),[local]);
 assert.equal(reads,1);
 assert.equal(calls,1);
});

test('Valhalla refuses non-HTTPS, credentials, query and fragment without contacting them', async () => {
 for(const valhallaEndpoint of ['http://routing.example.test/route','https://user:pass@routing.example.test/route',
    'https://routing.example.test/route?key=x','https://routing.example.test/route#x']){
  let observed=false;
  const route=createRouter({core,valhallaEndpoint,fetcher:async()=>{observed=true}});
  await assert.rejects(route(query),/invalid-routing-endpoint/);
  assert.equal(observed,false);
 }
});

test('a slow Valhalla endpoint reaches installed routing before the old online deadline',async()=>{
 const localRoute={...core.route(JSON.parse(online).routes[0]),source:'downloaded'};
 let ended=false;
 const route=createRouter({core,valhallaEndpoint:'https://routing.example.test/route',
  valhallaTimeout:15,singleProviderTimeout:1200,
  fetcher:async(_url,{signal})=>new Promise((_,reject)=>signal.addEventListener('abort',()=>{ended=true;reject(signal.reason)},{once:true})),
  local:async()=>[localRoute]});
 const result=await route(query);
 assert.equal(ended,true);
 assert.equal(result[0].source,'downloaded');
});

test('offline first returns a covering local route without reading provider config or sending coordinates',async()=>{
 const {createMapRouter}=require('../cockpit/routing-service.js');
 const localRoute={...core.route(JSON.parse(online).routes[0]),source:'downloaded'};
 let providerReads=0,onlineRequests=0,localCalls=0;
 const route=createMapRouter({core,preferLocal:true,local:async()=>{localCalls++;return [localRoute]},
  readProviders:async()=>{providerReads++;return {geoapifyEndpoint:'https://routing.example.test/route'}},
  fetcher:async()=>{onlineRequests++;return new Response(online);}});
 for(const native of [false,true])assert.equal((await route(query,{native}))[0].source,'downloaded');
 assert.deepEqual([localCalls,providerReads,onlineRequests],[2,0,0]);
});
test('uncovered local route uses configured Geoapify on either renderer, no demo or extra alternatives',async()=>{
 const {createMapRouter}=require('../cockpit/routing-service.js'); const calls=[];
 const route=createMapRouter({core,preferLocal:true,local:async()=>null,legacyOsrmBase:'https://legacy.example.test',
  readProviders:async()=>({geoapifyEndpoint:'https://routing.example.test/route'}),fetcher:async(url,init)=>{
   calls.push(url);assert.equal(init.method,'POST');assert.equal(init.cache,'no-store');
   assert.deepEqual(JSON.parse(init.body).locations,[from,to].map(([lon,lat])=>({lat,lon})));
   assert.equal(JSON.parse(init.body).alternates,undefined);
   return new Response(online);
  }});
 for(const native of [false,true])assert.equal((await route(query,{native}))[0].provider,'geoapify');
 await assert.rejects(route(query,{native:true,online:false}),/offline-connectivity/);
 assert.deepEqual(calls,['https://routing.example.test/route','https://routing.example.test/route']);
});
test('slow local lookup is bounded at start, and a provider failure reuses the same local job',async()=>{
 const {createMapRouter}=require('../cockpit/routing-service.js');
 let called=0,request=0;
 const localRoute={...core.route(JSON.parse(online).routes[0]),source:'downloaded'};
 let complete;
 const pending=new Promise(resolve=>{complete=resolve});
 const route=createMapRouter({core,preferLocal:true,localHeadStart:15,localTimeout:500,local:()=>{called++;return pending},
  readProviders:async()=>({geoapifyEndpoint:'https://routing.example.test/route'}),
  fetcher:async()=>{request++;complete([localRoute]);return new Response(null,{status:429})}});
 const result=await route(query,{native:true});
 assert.equal(result[0].source,'downloaded');assert.deepEqual([called,request],[1,1]);
});
test('Geoapify quota does not silently redirect to the old public server',async()=>{
 const {createMapRouter}=require('../cockpit/routing-service.js');
 const calls=[];
 const route=createMapRouter({core,preferLocal:true,local:async()=>null,legacyOsrmBase:'https://legacy.example.test',
  readProviders:async()=>({geoapifyEndpoint:'https://routing.example.test/route'}),
  fetcher:async url=>{calls.push(url);return new Response(null,{status:429})}});
 await assert.rejects(route(query,{native:false}),/routing-quota/);
 assert.deepEqual(calls,['https://routing.example.test/route']);
});


test('Geoapify burst cooldown honors short measured Retry-After without requiring a full-minute wait',async()=>{
 let clock=1000,calls=0;
 const route=createRouter({core,geoapifyEndpoint:'https://routing.example.test/route',now:()=>clock,
  fetcher:async()=>{calls++;return calls===1?new Response(null,{status:429,headers:{'Retry-After':'2'}}):new Response(online);}});
 await assert.rejects(route(query),/routing-quota/);
 clock+=1000; await assert.rejects(route(query),/routing-provider-unavailable/); assert.equal(calls,1);
 clock+=1500; assert.equal((await route(query))[0].provider,'geoapify');assert.equal(calls,2);
});
