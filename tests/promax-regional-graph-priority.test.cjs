'use strict';
const test=require('node:test'),api=require('../cockpit/native-trip.js');
async function checks(api){
 const rect=(w,s,e,n)=>({type:'Polygon',coordinates:[[[w,s],[e,s],[e,n],[w,n],[w,s]]]});
 const polygons={'eg-c':rect(30,29,31,31),'eg-gz':rect(31,29,32,31),'eg-alx':rect(32,29,33,31)};
 const make=(id,codes,bytes,installed=true)=>({id,governorates:codes,bytes,installed});
 const national=make('eg-egypt',Array.from({length:27},(_,i)=>'eg-'+i),270);
 const delta=make('eg-delta',['eg-c','eg-gz'],90),canal=make('eg-canal',['eg-c','eg-gz'],60);
 const other=make('eg-other',['eg-alx'],25),absent=make('eg-absent',['eg-c','eg-gz'],10,false);
 const packs=[national,delta,other,absent,canal];
 const points=[[30.5,30],[31.5,30]],cross=[[30.5,30],[32.5,30]];
 let n=0;const ok=x=>{if(!x)throw Error('graph choice '+(n+1));n++};
 ok(api.graphOrder(packs,points,polygons).map(x=>x.id).join(',')==='eg-canal,eg-delta,eg-egypt,eg-other');
 ok(api.graphOrder(packs,cross,polygons)[0].id==='eg-egypt');
 ok(api.graphOrder(packs,points,null)[0].id==='eg-egypt');
 ok(api.graphOrder(packs,[points[0],[400,0]],polygons).length===0);
 ok(api.graphOrder([other,delta],cross,polygons).length===2);
 ok(api.graphOrder([absent],points,polygons).length===0);
 // Mock native route rejection from the preferred graph; full graph remains fallback.
 const calls=[],route={geometry:{coordinates:points},distance:111000,duration:6000,legs:[{steps:[{maneuver:{location:points[0]}},{maneuver:{location:points[1]}}]}]};
 const plugin={info:async()=>({packages:{}}),governorateBoundaries:async()=>({catalog:{schema:'tabloh-governorate-boundaries/1',polygons:{...polygons,...Object.fromEntries(Array.from({length:24},(_,i)=>['eg-test'+i,rect(10,10,11,11)]))}}}),graphCatalog:async()=>({packages:[canal,national]}),route:async r=>{calls.push(r.packageId);if(r.packageId===canal.id)return {code:'NoRoute'};return {code:'Ok',tablohCosting:r.costing,tablohWaypointCount:2,routes:[route]};}};
 const bridge=api.connect({getPlatform:()=>'android',isPluginAvailable:()=>true,registerPlugin:()=>plugin},()=>{});
 await Promise.resolve();await Promise.resolve();await Promise.resolve();await Promise.resolve();
 const core={meters:(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])*111000,route:r=>r};
 const got=await bridge.route(points[0],points[1],false,core);
 ok(calls.join(',')==='eg-canal,eg-egypt');ok(got?.[0]?.tablohGraphId==='eg-egypt');
 return n;
}
test('regional graph priority and full Egypt fallback',async()=>{if(await checks(api)!==8)throw Error('unexpected assertion count')});
