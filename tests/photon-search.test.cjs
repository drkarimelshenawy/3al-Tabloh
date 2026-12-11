'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const {photonQuery,photonQueryVariants,safeSearchCorrection,photonSearchUrl,photonResults,fetchPhotonSearch}=require('../cockpit/hybrid-navigation.js');
const {meters}=require('../cockpit/navigation-core.js');
const feature=(name,city,coords,extra={})=>({geometry:{type:'Point',coordinates:coords},properties:{name,city,...extra}});
test('typed Arabic is preserved and requests never send a location',()=>{
 const p=new URL(photonSearchUrl('شِل دمنهور',[30.461234,31.032456])).searchParams;
 assert.equal(p.get('q'),'شِل دمنهور');assert.deepEqual([...p.keys()],['q','limit']);
 assert.equal(p.get('limit') ,'24');assert.equal(p.has('lang'),false);assert.equal(p.has('bbox'),false);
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
 assert.deepEqual([...new URL(options.url).searchParams],[['q','دمنهور'],['limit','24']]);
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

test('Arabic typo and hamza/ta marbuta variations are bounded',()=>{
 assert.equal(photonQueryVariants('دمنهوء')[0],'دمنهوء');
 assert.deepEqual(photonQueryVariants('مَحَطَّة إسكندرية').slice(0,3),['مَحَطَّة إسكندرية','محطة اسكندرية','محطه اسكندريه']);
 assert.equal(photonQueryVariants('سعوديه دمنهوء')[1],'سعوديه دمنهور');
});
test('nearby matches preferred, explicit foreign country wins and same-point city/admin stay distinct',()=>{
 const egypt=[30.47,31.05],sa=[46.65,24.7];
 const rows={features:[feature('دمنهور',null,sa,{country:'Saudi Arabia',countrycode:'SA',osm_key:'place',osm_value:'city'}),
  feature('دمنهور',null,egypt,{country:'Egypt',countrycode:'EG',osm_key:'boundary',osm_value:'administrative'}),
  feature('دمنهور',null,egypt,{country:'Egypt',countrycode:'EG',osm_key:'place',osm_value:'city'})]};
 const local=photonResults(rows,'دمنهوء',egypt,meters);
 assert.equal(local.length,3);
 assert.deepEqual(local[0].point,egypt);assert.equal(local[0].kind,'city');
 assert.equal(photonResults(rows,'مركز دمنهور',egypt,meters)[0].kind,'admin');
 assert.deepEqual(photonResults(rows,'دمنهور السعودية',egypt,meters)[0].point,sa);
});
test('returns more valid candidates without hard geography filters',()=>{
 const rows={features:Array.from({length:24},(_,i)=>feature('Place '+i,null,[31+i*.001,30]))};
 assert.equal(photonResults(rows,'Place',null,meters).length,16);
});

test('search tolerates punctuation, fused areas, and known station names without changing the literal query',()=>{
 const variants=photonQueryVariants('محطه شيل');
 assert.equal(variants[0],'محطه شيل');
 assert.ok(variants.includes('محطة شل'));assert.ok(variants.length<=5);
 assert.ok(photonQueryVariants('أبوالمطامير').includes('ابو المطامير'));
 assert.ok(photonQueryVariants('د.منهور').includes('دمنهور'));
});
test('approximate letters and missing letters help rank Arabic POI results; exact matches stay first',()=>{
 const unrelated=feature('صيدلية النور','دمنهور',[31,30]);
 const shell=feature('محطة شِل','دمنهور',[31.05,30]);
 const sameLetters=feature('سيدنا','دمنهور',[31.06,30]);
 const exact=feature('ثيدنا','دمنهور',[31.07,30]);
 const place=feature('الإسكندرية',null,[31.08,30]);
 for(const query of ['محطه شيل','محط شل','محطه.شل']) assert.equal(photonResults({features:[unrelated,shell]},query,null,meters)[0].label,'محطة شِل · دمنهور');
 assert.equal(photonResults({features:[unrelated,sameLetters]},'ثيدنا',null,meters)[0].label,'سيدنا · دمنهور');
 assert.equal(photonResults({features:[sameLetters,exact]},'ثيدنا',null,meters)[0].label,'ثيدنا · دمنهور');
 assert.equal(photonResults({features:[unrelated,place]},'الاسكندريه',null,meters)[0].label,'الإسكندرية');
 const weaker=feature('شل',null,[31.01,30],{street:'الجيش',housenumber:'21'});
 const better=feature('شل',null,[31.02,30],{street:'الجيش',housenumber:'12'});
 assert.equal(photonResults({features:[weaker,better]},'شل الجيش 12',null,meters)[0].label,'شل · الجيش 12');
});

test('suggestions are narrow and never rewrite a numbered address or ambiguous name',()=>{
 assert.equal(safeSearchCorrection('دمنهوء'),'دمنهور');
 assert.equal(safeSearchCorrection('محطه شيل'),'محطة شل');
 for(const q of ['محطة شل','شيل','شارع دمنهوء','محطه شيل ١٢','ثيدنا'])assert.equal(safeSearchCorrection(q),'');
 assert.ok(photonQueryVariants('١٢ محطة شيل').every(q=>/١٢|12/u.test(q)));
 const f={features:[feature('دمنهوء',null,[30,30]),feature('دمنهور',null,[30.001,30])]};
 assert.equal(photonResults(f,'دمنهوء',[30.001,30],meters)[0].label,'دمنهوء');
});
test('address fallback does not favor a conflicting house number mentioned only elsewhere',()=>{
 const f={features:[feature('الجيش','منطقة 12',[30,30],{housenumber:'21'}),feature('الجيش',null,[30.001,30],{housenumber:'12'})]};
 assert.equal(photonResults(f,'الجيش ١٢',null,meters)[0].label,'الجيش · 12');
});
