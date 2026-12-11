'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {routeCutForMarker}=require('../cockpit/hybrid-navigation.js');
const route={geometry:{coordinates:[[30,31],[30,31.003],[30.003,31.003],[30.006,31.003]]},cumulative:[0,333,620,907]};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
test('the cut follows every interpolated marker frame along a long segment, rather than the next fix',()=>{
 let prior=0;
 for(let n=1;n<=30;n++){
  const t=n/100;
  const result=routeCutForMarker(route,[30,31+.003*t],150,prior);
  close(result,t);prior=result;
 }
});
test('a corner crosses cleanly, a backwards GPS wobble cannot rewind, and projection cannot exceed trusted progress',()=>{
 let hit=routeCutForMarker(route,[30,31.0027],390,.8);
 close(hit,.9);
 hit=routeCutForMarker(route,[30.0003,31.003],390,hit);
 close(hit,1.1);
 close(routeCutForMarker(route,[30,31.0029],390,hit),hit);
 close(routeCutForMarker(route,[30.001,31.003],390,hit),1+(390-333)/287);
 close(routeCutForMarker(route,[30.01,31.01],390,hit),hit);
 close(routeCutForMarker(route,null,390,hit),hit);
});
test('the actual Leaflet repaint changes only the short tip per frame and pauses on signal loss',()=>{
 const s=fs.readFileSync('cockpit/hybrid-navigation.js','utf8');
 const source=s.slice(s.indexOf('  function syncRoutePaint('),s.indexOf('  function useRoute('));
 const fixture=new Function('route','routeCutForMarker','interpolatePoint',`
  let markerPoint,matched,paintedRouteIndex=0,paintedTailSegment=-1;
  let guiding=true,nativeMap=null;
  const calls={tail:[],tip:[],base:[]},guidance={dataset:{mode:'live'}};
  const routeLayer={setStyle:value=>calls.base.push(value)};
  const remainingLayer={setLatLngs:value=>calls.tail.push(value)};
  const routeTipLayer={setLatLngs:value=>calls.tip.push(value)};
  const routeTint=()=> 'blue',completedRouteTint='gray',mapIsVisible=()=>true;
  ${source}
  return {calls,move(point,along,mode='live'){markerPoint=point;matched=along;guidance.dataset.mode=mode;syncRoutePaint()},
  reset(){syncRoutePaint(true)}};
 `)(route,routeCutForMarker,require('../cockpit/hybrid-navigation.js').interpolatePoint);
 for(let k=1;k<=10;k++)fixture.move([30,31+.0001*k],220);
 assert.equal(fixture.calls.base.length,1);
 assert.equal(fixture.calls.tail.length,1);
 assert.equal(fixture.calls.tip.length,10);
 close(fixture.calls.tip.at(-1)[0][0],31.001);
 fixture.move([30,31.002],220,'waiting');
 assert.equal(fixture.calls.tip.length,10);
 fixture.move([30.0003,31.003],390);
 assert.equal(fixture.calls.tail.length,2);
 close(fixture.calls.tip.at(-1)[0][1],30.0003);
 fixture.reset();
 assert.equal(fixture.calls.base.at(-1).color,'blue');
 assert.deepEqual(fixture.calls.tail.at(-1),[]);
 assert.deepEqual(fixture.calls.tip.at(-1),[]);
});
