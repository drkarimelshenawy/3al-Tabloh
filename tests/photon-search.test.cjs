'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const {photonQuery,photonSearchUrl,photonResults}=require('../cockpit/hybrid-navigation.js');
const {meters}=require('../cockpit/navigation-core.js');
const feature=(name,city,coords,extra={})=>({geometry:{type:'Point',coordinates:coords},properties:{name,city,...extra}});
test('typed Arabic is preserved on the first call, with a rounded soft location bias and no hard boundary',()=>{
 const p=new URL(photonSearchUrl('شِل دمنهور',[30.461234,31.032456])).searchParams;
 assert.equal(p.get('q'),'شِل دمنهور');assert.equal(p.get('lon'),'30.46');assert.equal(p.get('lat'),'31.03');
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
