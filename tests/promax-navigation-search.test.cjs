'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const {localRoadResults,photonResults}=require('../cockpit/hybrid-navigation.js');
const {meters}=require('../cockpit/navigation-core.js');
const road=(name,nameEn='',location=[30,30])=>({name,nameEn,location});
test('offline road search uses Arabic normalization, token order, aliases and English',()=>{
 const rows=[road('شارع النصر 21','Nasr Street 21'),road('شارع النصر 12','Nasr Street 12'),road('مَحَطَّة شِل','Shell Station'),road('أبو المطامير','Abu Matamir')];
 a.equal(localRoadResults(rows,'النصر شارع ١٢')[0].name,'شارع النصر 12');
 a.equal(localRoadResults(rows,'nasr 12')[0].name,'شارع النصر 12');
 a.equal(localRoadResults(rows,'محطه شيل')[0].name,'مَحَطَّة شِل');
 a.equal(localRoadResults(rows,'أبوالمطامير')[0].name,'أبو المطامير');
 a.equal(localRoadResults(rows,'شارع النص').length,2);
 a.equal(localRoadResults(rows,'النصر 13').length,0);
 a.equal(localRoadResults(rows,'غير موجود').length,0);
});
test('offline exact names outrank nearby partial or typo matches',()=>{
 const near=road('شارع الجيش القديم','',[30,30]),exact=road('شارع الجيش','',[31,30]);
 const rows=[near,exact,exact,road('شارع الجيش','',[500,30])];
 const result=localRoadResults(rows,'شارع الجيش',[30,30],meters);
 a.equal(result.length,2);a.deepEqual(result[0].location,[31,30]);a.deepEqual(result[1].location,[30,30]);
 a.equal(rows.length,4);a.equal(localRoadResults(rows,'').length,0);
});
test('offline search caps results and ignores invalid rows without changing stored coordinates',()=>{
 const rows=Array.from({length:30},(_,i)=>road('شارع النصر','',[30+i*.001,30]));
 const result=localRoadResults([null,...rows],'النصر',[30,30],meters);
 a.equal(result.length,20);result[0].location[0]=99;a.equal(rows[0].location[0],30);
 a.equal(localRoadResults(rows,'x'.repeat(161)).length,0);
 a.equal(localRoadResults(Array(10001).fill(rows[0]),'النصر').length,0);
});
const feature=(name,city,coords,extra={})=>({geometry:{type:'Point',coordinates:coords},properties:{name,city,...extra}});
test('provider POI tags match a category even when the title omits it',()=>{
 const other=feature('الطيبي','محطة الرمل',[29.90,31.19],{osm_key:'shop',osm_value:'clothes'});
 const correct=feature('الطيبي','محطة الرمل',[29.91,31.20],{osm_key:'amenity',osm_value:'pharmacy'});
 const result=photonResults({features:[other,correct]},'صيدلية الطيبي محطة الرمل',[29.9,31.19],meters);
 a.deepEqual(result[0].point,correct.geometry.coordinates);a.equal(result[0].fullMatch,true);a.equal(result[1].fullMatch,false);
 a.equal(result[0].label,'الطيبي · محطة الرمل');
});
test('unverified tags do not manufacture category or address matches',()=>{
 const f=feature('النور','محطة الرمل',[29.9,31.2],{osm_key:'amenity',osm_value:'pharmacy',street:'الجيش',housenumber:'21'});
 const result=photonResults({features:[f]},'صيدلية النور الجيش 12',null,meters)[0];
 a.equal(result.fullMatch,false);a.equal(result.numberMismatch,true);
 const noTag=feature('النور','محطة الرمل',[29.9,31.2],{osm_key:'other',osm_value:'pharmacy'});
 a.equal(photonResults({features:[noTag]},'صيدلية النور',null,meters)[0].fullMatch,false);
});
