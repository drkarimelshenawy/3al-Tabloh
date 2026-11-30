'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),nav=require('../cockpit/navigation-core.js'),offline=require('../cockpit/offline-routing.js');
const pack=()=>({schema:'tabloh-offline-roads/1',profile:'motorcar-directed-turn-aware',id:'test-only',name:'Synthetic graph used only in tests',source:'https://example.test/roads',license:'test',attribution:'Test data',updated:'2026-11-30',nodes:[[31,30],[31.001,30],[31.002,30],[31.001,30.001]],edges:[[0,1,100,10,'Road A'],[1,2,100,10,'Road A'],[0,3,150,30,'Road B'],[3,2,150,30,'Road B']]});
test('offline routing follows directed roads and selects lower travel time',()=>{
 const p=pack(),r=offline.route(p,p.nodes[0],p.nodes[2]);assert.equal(r.distance,200);assert.equal(r.duration,20);assert.deepEqual(r.geometry.coordinates,[p.nodes[0],p.nodes[1],p.nodes[2]]);
 assert.throws(()=>offline.route(p,p.nodes[2],p.nodes[0]),/no-offline-route/);
 assert.throws(()=>offline.route(p,[0,0],p.nodes[0]),/point-outside/);
});
test('invalid graph edges cannot create a route or index outside loaded data',()=>{
 const p=pack();p.edges.push([0,999,10,1]);assert.throws(()=>offline.validate(p),/invalid-road-edge/);
 const q=pack();q.edges[0][3]=NaN;assert.throws(()=>offline.validate(q),/invalid-road-edge/);
});
test('route progress uses actual geometry and expires no coordinates by manufacture',()=>{
 const p=pack(),r=offline.route(p,p.nodes[0],p.nodes[2]);const start=nav.progress(r,p.nodes[0]),end=nav.progress(r,p.nodes[2]);assert.ok(start.remaining>190);assert.equal(end.remaining,0);assert.equal(end.seconds,0);
 assert.match(nav.instruction({maneuver:{type:'turn',modifier:'right'},name:'شارع الاختبار'},'ar'),/يمينًا/);
 assert.throws(()=>nav.route({geometry:{coordinates:[[0,0],[999,999]]},distance:0,duration:1,legs:[]}),/invalid-route/);
});
