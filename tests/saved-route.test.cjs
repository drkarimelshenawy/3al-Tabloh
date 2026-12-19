'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const core=require('../cockpit/navigation-core.js');
const {cleanSavedRoute,readSavedRoutes}=require('../cockpit/hybrid-navigation.js');
const from=[31.1,30.1],turn=[31.11,30.1],to=[31.11,30.11];
const steps=[{name:'Start',maneuver:{type:'depart',location:from}},{name:'Second road',distance:80,maneuver:{type:'turn',modifier:'left',location:turn}},{maneuver:{type:'arrive',location:to}}];
const raw={at:1721000000,destination:to,label:'Test destination',fix:from,
 route:{geometry:{type:'LineString',coordinates:[from,turn,to]},distance:200,duration:30,legs:[{steps}],provider:'geoapify',key:'private-key'}};
test('persist only preview data and preserve original line, validated directions, and attribution ID',()=>{
 const saved=cleanSavedRoute(core,raw);
 assert.deepEqual(saved.route.geometry.coordinates,[from,turn,to]);
 assert.deepEqual(Object.keys(saved).sort(),['at','destination','label','route']);
 assert.equal(saved.route.key,undefined);
 assert.equal(saved.route.provider,'geoapify');
 assert.equal(core.route(saved.route).steps[1].maneuver.modifier,'left');
 assert.deepEqual(readSavedRoutes(core,JSON.stringify([saved])),[saved]);
});
test('reject malformed storage, corrupted endpoints/maneuvers, and unsafe oversized payloads',()=>{
 for(const invalid of [{...raw,destination:[33,27]},{...raw,route:{...raw.route,legs:[{steps:[{maneuver:{location:[null,2]}}]}]}},
   {...raw,route:{...raw.route,geometry:{type:'LineString',coordinates:Array(25000).fill(to)}}}]){
  assert.equal(cleanSavedRoute(core,invalid),null);
 }
 assert.deepEqual(readSavedRoutes(core,'bad JSON'),[]);
 assert.deepEqual(readSavedRoutes(core,' '.repeat(1200000)),[]);
 assert.equal(readSavedRoutes(core,JSON.stringify(Array(8).fill(raw))).length,3);
});

