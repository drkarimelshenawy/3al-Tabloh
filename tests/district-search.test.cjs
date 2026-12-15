'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),zlib=require('node:zlib'),crypto=require('node:crypto'),path=require('node:path');
require('../assets/egypt-districts.js');
const search=require('../assets/district-search.js'),download=require('../assets/offline-region-download.js');
const roads=require('../cockpit/offline-routing.js'),core=require('../cockpit/navigation-core.js');
const {approachLanes,localRoadResults}=require('../cockpit/hybrid-navigation.js');
const packages=globalThis.TablohDistricts.map(m=>{
 const bytes=fs.readFileSync(path.join(__dirname,'..',m.url));
 return {m,bytes,p:JSON.parse(zlib.gunzipSync(bytes))};
});
const groups=packages.filter(({m})=>m.kind==='search').map(({p,m})=>search.index(p,m));
test('OSM datasets have matching digests, extents, attribution and byte counts',()=>{
 assert.equal(packages.length,10);
 for(const {m,p,bytes} of packages){
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),m.sha256);
  assert.equal(m.bytes,bytes.length);assert.equal(zlib.gunzipSync(bytes).length,m.expandedBytes);
  assert.match(p.license,/ODbL/);assert.match(p.attribution,/OpenStreetMap/);
  assert.deepEqual(p.bounds,m.bounds);assert.equal(p.id,m.id);
 }
});
test('each motorcar pack supports actual connected trips and rejects exits',()=>{
 for(const {p,m} of packages.filter(({m})=>m.kind==='roads')){
  roads.validate(p);assert.throws(()=>roads.route(p,p.nodes[0],[0,0]),/outside-region/);
  let connected=0;
  for(let i=0;i<25;i++){
   const start=p.nodes[i*3],end=p.nodes[p.nodes.length-1-i*5];
   let route;
   try{route=roads.route(p,start,end)}catch(e){assert.match(e.message,/no-offline-route|already-at-destination/);continue}
   assert.ok(route.duration>0);
   assert.ok(core.meters(start,route.geometry.coordinates[0])<1);
   assert.ok(core.meters(end,route.geometry.coordinates.at(-1))<1);
   if(route.length>200)connected++;
  }
  assert.ok(connected>0,m.id);
 }
});
test('Egyptian names, spelling, category, aliases and exact house digits',()=>{
 const q='صيدلية الطيبي محطة الرمل';
 assert.equal(localRoadResults(packages.filter(x=>x.m.kind==='roads').flatMap(x=>x.p.places),q).length,0);
 for(const term of [q,'صيدليه الطيبى محطه الرمل','صيدلية الطيبي اسكندريه','صيدلية الطيبى raml','صيدلية الطييب محطة الرمل'])
  assert.match(search.search(groups,term)[0].name,/الطيبي/);
 assert.equal(search.search(groups,'٤٢ شارع سعد زغلول')[0].number,'42');
 assert.ok(search.search(groups,'٤٢١ سعد زغلول').every(r=>r.number!=='42'));
 assert.ok(search.search(groups,'pharm raml').some(r=>r.kind==='pharmacy'));
 assert.equal(search.search(groups,'x'.repeat(161)).length,0);
});
test('closer exact names rank first and invalid coordinates fail closed',()=>{
 const pack={schema:'tabloh-search/1',id:'test',places:[['دواء','','pharmacy','',30,30],['دواء','','pharmacy','',30,31]]};
 const meta={id:'test',bounds:[29,29,32,32],name:'مصر',en:'Egypt',count:2};
 const rows=search.index(pack,meta);
 assert.equal(search.search([rows],'دواء',[30,31],core.meters)[0].distance,0);
 pack.places[0][4]=80;assert.throws(()=>search.index(pack,meta),/invalid-place/);
});
test('lane arrows require unambiguous evidence at the exact upcoming junction',()=>{
 const junction={location:[30,31],lanes:[{valid:false,indications:['left']},{valid:true,indications:['straight']}]};
 const step={maneuver:{location:[30,31]},intersections:[junction]};
 assert.deepEqual(approachLanes(step),[{arrow:'←',valid:false},{arrow:'↑',valid:true}]);
 junction.location=[31,31];assert.deepEqual(approachLanes(step),[]);
 junction.location=[30,31];junction.lanes[1].valid=false;assert.deepEqual(approachLanes(step),[]);
 assert.deepEqual(approachLanes(null),[]);
});
test('actual gzip bytes resume using ETag and Range, corrupted data is rejected',async t=>{
 const {m,bytes}=packages[0],cache=new Map();
 const mock={match:async k=>cache.get(k)?.clone(),put:async(k,v)=>cache.set(k,v),delete:async k=>cache.delete(k)};
 for(const [key,value] of Object.entries({location:{origin:'https://localhost'},caches:{open:async()=>mock},navigator:{onLine:true},crypto:crypto.webcrypto})){
  const previous=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{value,configurable:true});
  t.after(()=>{if(previous)Object.defineProperty(globalThis,key,previous);else delete globalThis[key]});
 }
 const offset=500;
 const http=t.mock.method(globalThis,'fetch',async()=>new Response(bytes.subarray(0,offset),{headers:{ETag:'"test"'}}));
 await assert.rejects(download.transfer(m,()=>{}),/incomplete/);
 assert.equal(await download.resumableBytes(m),offset);
 http.mock.mockImplementation(async(url,{headers})=>{
  assert.equal(headers.Range,'bytes=500-');assert.equal(headers['If-Range'],'"test"');
  return new Response(bytes.subarray(offset),{status:206,headers:{'Content-Range':'bytes 500-'+(bytes.length-1)+'/'+bytes.length,ETag:'"test"'}});
 });
 const ready=await download.transfer(m,p=>search.index(p,m));await ready.complete();
 assert.equal(await download.resumableBytes(m),0);
 const corrupted=Buffer.from(bytes);corrupted[25]^=1;
 await assert.rejects(download.verify(m,corrupted,()=>{}),/checksum-mismatch/);
 assert.throws(()=>download.metadata({...m,url:'https://other.example/pack.roads'}),/origin/);
});
test('corridor and rectangle selection catch crossings even with both endpoints outside',()=>{
 const box=[29.9,31.19,29.91,31.21];
 assert.ok(search.overlaps(box,[[29.7,31.2],[30,31.2]]));
 assert.ok(search.overlaps(box,[[30,31.3],[29.7,31.1]],true));
 assert.equal(search.overlaps(box,[[29.7,31.15],[30,31.15]]),false);
 assert.equal(search.overlaps(box,[[30,31.21],[30,31.19]],true),false);
});
