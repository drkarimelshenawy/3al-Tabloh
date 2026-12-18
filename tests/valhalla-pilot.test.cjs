'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createGateway,routeInput}=require('../server/valhalla-pilot/gateway.cjs');
const origin='https://localhost';
const good={locations:[{lat:31.198,lon:29.918},{lat:31.036,lon:30.468}],costing:'auto',alternates:2};
const route={code:'Ok',routes:[{distance:64000,duration:3600,geometry:{type:'LineString',coordinates:[[29.918,31.198],[30.468,31.036]]},legs:[{steps:[{maneuver:{type:'depart',location:[29.918,31.198]}}]}]}]};
async function serve(t,options){
 const s=createGateway(options);
 await new Promise((resolve,reject)=>s.once('error',reject).listen(0,'127.0.0.1',resolve));
 t.after(()=>{s.closeAllConnections();s.close()});
 return 'http://127.0.0.1:'+s.address().port;
}
function post(base,data=good,extra={}){
 return fetch(base+'/route',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...extra},body:JSON.stringify(data)});
}
test('route is constrained to pilot Egypt bounds and a fixed upstream contract',()=>{
 assert.equal(routeInput({...good,costing:'truck'}),null);
 assert.equal(routeInput({...good,locations:[{lat:55,lon:30},good.locations[1]]}),null);
 assert.equal(routeInput({...good,locations:Array(7).fill(good.locations[0])}),null);
 assert.equal(routeInput({...good,locations:[good.locations[0],good.locations[0]]}),null);
 assert.equal(routeInput({...good,alternates:50}),null);
 assert.deepEqual(routeInput({...good,foo:'ignore'}),{...good,format:'osrm',shape_format:'geojson',language:'en-US',units:'kilometers'});
 assert.throws(()=>createGateway({engine:'https://example.test'}),/loopback/);
});
test('Android preflight and routes succeed, locations only forwarded in JSON body',async t=>{
 const calls=[];
 const base=await serve(t,{fetcher:async(url,options)=>{calls.push([url.pathname,options]);return Response.json(route);}});
 const pre=await fetch(base+'/route',{method:'OPTIONS',headers:{Origin:origin}});
 assert.equal(pre.status,204);assert.equal(pre.headers.get('access-control-allow-origin'),origin);
 assert.equal(pre.headers.get('cache-control'),'no-store');
 const goodResponse=await post(base);assert.equal(goodResponse.status,200);assert.deepEqual(await goodResponse.json(),route);
 assert.equal(calls.length,1);assert.equal(calls[0][0],'/route');assert.equal(calls[0][1].method,'POST');
 assert.deepEqual(JSON.parse(calls[0][1].body).locations,good.locations);
 assert.equal((await post(base,good,{Origin:'https://other.example'})).status,403);
 assert.equal((await fetch(base+'/route?locations=secret')).status,404);
 assert.equal((await fetch(base+'/route')).status,405);
 assert.equal((await post(base,good,{'Content-Type':'text/plain'})).status,415);
 assert.equal((await post(base,{...good,large:'a'.repeat(5000)})).status,413);
 assert.equal(calls.length,1);
});
test('controller bounds delays and suppresses engine internals',async t=>{
 const base=await serve(t,{timeoutMs:150,fetcher:(url,{signal})=>new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}))});
 const r=await post(base);assert.equal(r.status,504);assert.deepEqual(await r.json(),{error:'timeout'});
});
test('health, rate limit, and safe unavailable results are distinguishable',async t=>{
 const base=await serve(t,{maxPerMinute:1,fetcher:async url=>url.pathname==='/status'?new Response('{}'):new Response('private coordinates may be present here',{status:400})});
 assert.equal((await fetch(base+'/healthz')).status,200);
 const noRoute=await post(base);
 assert.equal(noRoute.status,422);assert.deepEqual(await noRoute.json(),{error:'no-route'});
 const limit=await post(base);assert.equal(limit.status,429);assert.ok(Number(limit.headers.get('Retry-After'))>0);
});
test('a bogus success with no usable geometry does not reach the app',async t=>{
 const base=await serve(t,{fetcher:async()=>Response.json({code:'Ok',routes:[{geometry:null}]})});
 assert.equal((await post(base)).status,422);
});

