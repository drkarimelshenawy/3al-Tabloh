'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const native=require('../cockpit/native-trip.js'),core=require('../cockpit/navigation-core.js');
const points=[[31.2,30.01],[31.25,30.02],[31.3,30.03]];
const row=Math.floor((1-Math.asinh(Math.tan(30*Math.PI/180))/Math.PI)*8192);
const coverageRows=Object.fromEntries(Array.from({length:32},(_,i)=>[row-16+i,[[9500,9750]]]));
function answer(waypoints,costing='auto',echo=true){
 const raw={geometry:{type:'LineString',coordinates:waypoints},distance:10000,duration:600,legs:waypoints.slice(1).map((p,i)=>({steps:[{distance:5000,maneuver:{location:waypoints[i],type:'depart'}},{distance:0,maneuver:{location:p,type:'arrive'}}]}))};
 return {code:'Ok',routes:[raw],...(echo?{tablohCosting:costing,tablohWaypointCount:waypoints.length}:{})};
}
async function setup(responder){
 const calls=[];const plugin={info:async()=>({id:'cairo-suez-balanced-v1',name:'Legacy fixture',profiles:{balanced:{total:1,received:1,installed:true,coverageRows}},installed:true,roadsInstalled:true}),route:async q=>{calls.push(q);return responder(q)}};
 let ready;const promise=new Promise(r=>ready=r);const trip=native.connect({getPlatform:()=> 'android',isPluginAvailable:()=>true,registerPlugin:()=>plugin},ready);await promise;return {trip,calls};
}
test('legacy car route',async()=>{let {trip,calls}=await setup(()=>answer([points[0],points[2]],'auto',false));let r=await trip.route(points[0],points[2],true,core);assert.equal(r?.length,1);assert.equal(calls[0].packageId,'cairo-suez-balanced-v1');assert.equal('costing' in calls[0],false);assert.equal(calls[0].alternatives,true)});
test('motorcycle rejects old bridge',async()=>{let {trip}=await setup(()=>answer([points[0],points[2]],'auto',false));assert.equal(await trip.route(points[0],points[2],false,core,{costing:'motorcycle'}),null)});
test('motorcycle rejects mismatched profile',async()=>{let {trip}=await setup(()=>answer([points[0],points[2]],'auto'));assert.equal(await trip.route(points[0],points[2],false,core,{costing:'motorcycle'}),null)});
test('motorcycle confirmed',async()=>{let {trip,calls}=await setup(()=>answer([points[0],points[2]],'motorcycle'));assert.equal((await trip.route(points[0],points[2],false,core,{costing:'motorcycle'}))?.length,1);assert.equal(calls[0].costing,'motorcycle')});
test('multi-stop motorcycle confirmed and alternatives disabled',async()=>{let {trip,calls}=await setup(()=>answer(points,'motorcycle'));assert.equal((await trip.route(points[0],points[2],true,core,{costing:'motorcycle',via:[points[1]]}))?.length,1);assert.equal(calls[0].alternatives,false);assert.equal(calls[0].via.length,1)});
test('multi-stop rejects skipped stop',async()=>{let {trip}=await setup(()=>({...answer([points[0],points[2]],'auto'),tablohWaypointCount:3}));assert.equal(await trip.route(points[0],points[2],true,core,{via:[points[1]]}),null)});
test('multi-stop rejects wrong leg endpoint',async()=>{let {trip}=await setup(()=>answer([points[0],[31.28,30.02],points[2]]));assert.equal(await trip.route(points[0],points[2],true,core,{via:[points[1]]}),null)});
test('unsupported profile and excessive or invalid via blocked',async()=>{let {trip,calls}=await setup(()=>answer(points));for(const options of [{costing:'truck'},{via:Array(11).fill(points[1])},{via:[[181,30]]},{via:null}])assert.equal(await trip.route(points[0],points[2],true,core,options),null);assert.equal(calls.length,0)});
test('uncovered waypoint rejected before bridge',async()=>{let {trip,calls}=await setup(()=>answer(points));assert.equal(await trip.route(points[0],points[2],false,core,{via:[[33,35]]}),null);assert.equal(calls.length,0)});
