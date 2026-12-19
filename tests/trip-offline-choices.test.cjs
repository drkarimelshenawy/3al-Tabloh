'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {tripDownloads}=require('../cockpit/native-trip.js');
const rect=(a,b)=>({type:'Polygon',coordinates:[[[a,30],[b,30],[b,31],[a,31],[a,30]]]});
const polygons={'eg-alx':rect(29,30),'eg-bh':rect(30,31),'eg-cai':rect(31,32)};
const pack=(code,w,e,installed=false)=>({id:code+'-map-test',name:code,mapOnly:true,profiles:{balanced:{bounds:[w,30,e,31],total:1000000,received:installed?1000000:0,requiredBytes:9000000,mapInstalled:installed}}});
const maps=[pack('eg-alx',29,30),pack('eg-bh',30,31,true),pack('eg-cai',31,32)];
const graph=(id,governorates,bytes,installed=false)=>({id,governorates,bytes,received:installed?bytes:0,installed,installedBytes:10000000});
test('trip downloads detect the intervening governorate and independently recommend the smallest covering road graph',()=>{
 const a=tripDownloads(maps,[graph('endpoints',['eg-alx','eg-cai'],1),graph('delta',['eg-alx','eg-bh','eg-cai'],6000000),graph('egypt',['eg-alx','eg-bh','eg-cai'],9000000)],[[29.7,30.5],[31.7,30.5]],polygons);
 assert.deepEqual(a.maps.map(x=>[x.code,x.installed]),[['eg-alx',false],['eg-bh',true],['eg-cai',false]]);
 assert.equal(a.road.id,'delta');assert.equal(a.road.requiredBytes,16000000+8*1024*1024);
});
test('do not imply coverage when crossing a missing region; prefer the installed graph over any new download',()=>{
 const path=[[29.7,30.5],[31.7,30.5]],codes=Object.keys(polygons),graphs=[graph('new',codes,4000000),graph('installed',codes,9000000,true)];
 assert.equal(tripDownloads(maps,graphs,path,polygons).road.id,'installed');
 assert.equal(tripDownloads(maps.slice(0,1),graphs,path,polygons).road,null);
 assert.equal(tripDownloads(maps,graphs,path,null).complete,false);
});


test('installed successor replaces its scope for selection without losing old fallback',()=>{
 const {governorateMap,graphOrder}=require('../cockpit/native-trip.js');
 const before={...pack('eg-bh',30,31,true),id:'eg-bh-map-20261215'};
 const pending={...pack('eg-bh',30,31,false),id:'eg-bh-map-20261220'};
 const after={...pack('eg-bh',30,31,true),id:pending.id};
 const track=[[30.2,30.3],[30.4,30.5]];
 assert.equal(governorateMap([before,pending],track[0]).id,before.id);
 assert.equal(governorateMap([before,after],track[0],{id:before.id}).id,after.id);
 assert.equal(tripDownloads([pending,before],[],track,polygons).maps[0].id,before.id);
 assert.equal(tripDownloads([after,before],[],track,polygons).maps[0].id,after.id);
 const oldGraph=graph('eg-delta-routing-20261215',['eg-bh'],120,true);
 const newGraph=graph('eg-delta-routing-20261220',['eg-bh'],150,true);
 assert.deepEqual(graphOrder([oldGraph,newGraph],track,polygons).map(x=>x.id),[newGraph.id]);
});
