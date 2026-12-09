'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {turn,anchor,courseLatch}=require('../cockpit/map-heading');
test('shortest arc and adaptive anchor work across reverse bearings and short screens',()=>{
 assert.equal(turn(359,1),2);assert.equal(turn(1,359),-2);
 assert.equal(Math.abs(turn(180,0)),180);
 assert.deepEqual(anchor({x:320,y:200}),{x:160,y:118});
 assert.deepEqual(anchor({x:500,y:400}),{x:250,y:260});
});
test('one noisy reverse fix cannot flip the view; two consistent later fixes can',()=>{
 const course=courseLatch();
 assert.equal(course.read(0,1000),0);
 assert.equal(course.read(181,2000),0);
 assert.equal(course.read(181,2000),0,'same fix cannot confirm itself');
 assert.equal(course.read(4,3000),4);
 assert.equal(course.read(179,4000),4);
 assert.equal(course.read(188,5000),188);
 assert.equal(course.read(null,6000),null);
});
test('tile recovery retries failed and pending cells without clearing an already rendered tile',()=>{
 const connection={},timers=new Map(),events={};
 const loaded={current:true,loaded:1},rejected={current:true,loaded:1},pending={current:true};
 const removed=[];let updates=0,redraws=0,next=0;
 const layer={_tiles:{ok:loaded,bad:rejected,waiting:pending},on:e=>Object.assign(events,e),off(){},
  _tileCoordsToKey:coords=>coords.id,_removeTile:id=>{removed.push(id);delete layer._tiles[id]},_update:()=>updates++,redraw:()=>redraws++,isLoading:()=>false};
 const root={navigator:{onLine:true},addEventListener:(id,fn)=>{connection[id]=fn},removeEventListener(){},
  setTimeout:(fn)=>{const id=++next;timers.set(id,fn);return id},clearTimeout:id=>timers.delete(id)};
 vm.runInNewContext(fs.readFileSync(require.resolve('../cockpit/map-tiles.js'),'utf8'),root);
 root.TablohMapTiles.watch(layer,()=>{}).setVisible(true);
 events.loading();events.tileload({coords:{id:'ok'}});events.tileerror({coords:{id:'bad'}});events.load();
 connection.online();
 assert.deepEqual(removed,['bad','waiting']);
 assert.equal(layer._tiles.ok,loaded);assert.equal(updates,1);assert.equal(redraws,0);
});
