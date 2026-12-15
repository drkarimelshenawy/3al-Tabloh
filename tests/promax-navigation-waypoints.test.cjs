'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),core=require('../cockpit/navigation-core.js');
const pts=[[31.2,30],[31.201,30],[31.202,30],[31.203,30],[31.204,30]];
const raw={tablohVia:[pts[2]],distance:400,duration:60,geometry:{type:'LineString',coordinates:pts},legs:[{steps:[{distance:200,maneuver:{type:'depart',location:pts[0]}},{distance:0,maneuver:{type:'arrive',location:pts[2]}}]},{steps:[{distance:200,maneuver:{type:'depart',location:pts[2]}},{distance:0,maneuver:{type:'arrive',location:pts[4]}}]}]};
test('intermediate arrival does not end trip and missed stop requires reroute',()=>{
 const r=core.route(raw),p=(point,opts={})=>core.upcoming(r,point,{accuracy:5,speed:2,...opts});
 assert.equal(p(pts[2]).waypointReached,true);assert.equal(p(pts[2]).arrived,false);
 assert.equal(p(pts[2],{accuracy:50}).waypointReached,false);
 assert.equal(p(pts[2],{speed:18}).waypointReached,false);
 assert.equal(p(pts[3]).missedWaypoint,true);
 assert.equal(p(pts[4]).arrived,undefined);
 assert.equal(p(pts[4],{confirmedStops:1}).arrived,true);
 assert.throws(()=>core.route({...raw,tablohVia:[pts[2],pts[3]]}),/invalid-waypoint/);
});
