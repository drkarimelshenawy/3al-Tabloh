'use strict';
const test=require('node:test'),api=require('../cockpit/native-trip.js');
function checks(api){
 const pack=(id,bounds,mapInstalled=true)=>({id,mapOnly:true,profiles:{balanced:{bounds,mapInstalled}}});
 const rect=(w,s,e,n)=>[[w,s],[e,s],[e,n],[w,n],[w,s]];
 const a={type:'Polygon',coordinates:[rect(30,29,31.5,31),rect(30.6,29.6,31.3,30.4)]};
 const b={type:'MultiPolygon',coordinates:[[rect(30.6,29.6,31.3,30.4)],[rect(31.5,29,32,31)]]};
 const polygons={'eg-a':a,'eg-b':b};
 const packs=[pack('eg-a-map-1',[30,29,31.5,31]),pack('eg-b-map-1',[30.6,29,32,31])];
 let n=0;const ok=v=>{if(!v)throw Error('polygon check '+(n+1));n++};
 ok(api.polygonContains([30.1,30],a));ok(!api.polygonContains([30.9,30],a));
 ok(api.polygonContains([30.9,30],b));ok(api.polygonContains([31.7,30],b));
 ok(!api.polygonContains([32.1,30],b));ok(api.polygonContains([30.6,30],a));
 ok(api.governorateMap(packs,[30.9,30],null,polygons).id==='eg-b-map-1');
 ok(api.governorateMap([packs[0]], [30.9,30],null,polygons)===null);
 ok(api.governorateMap(packs,[31.5,30],{id:'eg-a-map-1'},polygons).id==='eg-a-map-1');
 const t=api.governorateTracker();
 ok(t.update(packs,[30.1,30],0,false,polygons).id==='eg-a-map-1');
 ok(t.update(packs,[30.9,30],1000,false,polygons).id==='eg-a-map-1');
 ok(t.update(packs,[30.9,30],2000,false,polygons).id==='eg-a-map-1');
 ok(t.update(packs,[30.9,30],3000,false,polygons).id==='eg-b-map-1');
 return n;
}
test('exact governorate polygons, holes, islands and switching hysteresis',()=>{if(checks(api)!==13)throw Error('unexpected test count');});
