'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const {photonQuery,photonSearchUrl,photonResults,fetchPhotonSearch}=require('../cockpit/hybrid-navigation.js');
const {meters}=require('../cockpit/navigation-core.js');
const feature=(name,city,coords,extra={})=>({geometry:{type:'Point',coordinates:coords},properties:{name,city,...extra}});
test('typed Arabic is preserved and requests never send a location',()=>{
 const p=new URL(photonSearchUrl('شِل دمنهور',[30.461234,31.032456])).searchParams;
 assert.equal(p.get('q'),'شِل دمنهور');assert.deepEqual([...p.keys()],['q','limit']);
 assert.equal(p.get('limit'),'12');assert.equal(p.has('lang'),false);assert.equal(p.has('bbox'),false);
 assert.equal(new URL(photonSearchUrl('Damanhour',[NaN,31])).searchParams.has('lat'),false);
 assert.equal(photonQuery('  مَحَطَّـة   إسكندرية  ١٢  '),'محطة اسكندرية 12');
});
test('explicit Arabic area and name outrank a closer result as well as provider position',()=>{
 const origin=[31.23,30.04],target=feature('شِل','دمنهور',[30.47,31.04],{street:'شارع الجيش',housenumber:'١٢',state:'البحيرة'});
 const local=feature('شل','القاهرة',[31.24,30.04]);
 const results=photonResults({features:[local,feature('شارع شل','القاهرة',[31.22,30.04]),target,target]},'شل دمنهور',origin,meters);
 assert.equal(results[0].label,'شِل · شارع الجيش ١٢ · دمنهور · البحيرة');assert.equal(results.length,3);
});
test('provider order remains meaningful for transliteration; labels work without a location fix',()=>{
 const target=feature('ميدان التحرير','القاهرة',[31.235,30.044]);
 const results=photonResults({features:[target,feature('عابدين','القاهرة',[31.25,30.044]),feature('bad','bad',[500,30])]},'Tahrir Square',null,meters);
 assert.equal(results[0].label,'ميدان التحرير · القاهرة');assert.equal(results[0].distance,null);assert.equal(results.length,2);
});

const cityResult={type:'FeatureCollection',features:[
 feature('Damanhur',undefined,[30.4710625,31.0374982],{state:'Lake',country:'Egypt',countrycode:'EG'}),
 feature('Damnahour','Riyadh',[46.6721139,24.5343187],{countrycode:'SA'})
]};
test('Android sends a query-only request through the stock native bridge and decodes Damanhur',async()=>{
 let options;
 const root={Capacitor:{getPlatform:()=> 'android',isPluginAvailable:n=>n==='CapacitorHttp',Plugins:{CapacitorHttp:{
  get:async x=>{options=x;return {status:200,data:JSON.stringify(cityResult)}}
 }}},fetch:()=>assert.fail('WebView request should not be used when Android native HTTP exists')};
 const result=await fetchPhotonSearch(root,'دمنهور',new AbortController().signal,8000);
 assert.deepEqual([...new URL(options.url).searchParams],[['q','دمنهور'],['limit','12']]);
 assert.equal(options.disableRedirects,true);
 assert.deepEqual(photonResults(result,'دمنهور',[30.47,31.04],meters)[0].point,[30.4710625,31.0374982]);
});
test('web path omits credentials and a timed-out provider reports a timeout, not no results',async()=>{
 const signal=new AbortController().signal;
 const root={fetch:async(url,opt)=>{
  assert.match(url,/photon.komoot.io\/api/);assert.equal(opt.credentials,'omit');
  return {ok:true,json:async()=>cityResult}
 }};
 assert.equal((await fetchPhotonSearch(root,'دمنهور',signal,8000)).features.length,2);
 await assert.rejects(fetchPhotonSearch({fetch:()=>new Promise(()=>{})},'دمنهور',signal,5),{name:'TimeoutError'});
});
test('cancelled requests reject promptly and 503 stays a service failure',async()=>{
 const controller=new AbortController();
 const pending=fetchPhotonSearch({fetch:()=>new Promise(()=>{})},'دمنهور',controller.signal,8000);
 controller.abort();await assert.rejects(pending,{name:'AbortError'});
 await assert.rejects(fetchPhotonSearch({fetch:async()=>({ok:false,status:503})},'دمنهور',new AbortController().signal,8000),/service-http-503/);
});
