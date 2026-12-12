'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const restore=require('../cockpit/media-session-restore.js');
const at=Date.UTC(2026,11,12,9);
test('a session snapshot keeps the last source, track, position, repeat and shuffle',()=>{
 const state=restore.snapshot({source:'app',track:{id:'t1',name:'Song'},positionMs:61000,repeat:'one',shuffle:true,playing:true},at);
 assert.equal(restore.KEY,'3al-tabloh:media-session:v1');
 assert.deepEqual(state,{version:1,source:'app',track:{id:'t1',name:'Song'},positionMs:61000,repeat:'one',shuffle:true,playing:true,at});
});
test('junk is normalised instead of trusted',()=>{
 const state=restore.snapshot({source:'elsewhere',track:{id:'  t2  ',name:'x\u202eevil'},positionMs:-5,repeat:'loop',shuffle:'yes',playing:'yes'},0);
 assert.equal(state.source,'local');
 assert.equal(state.track.id,'t2');
 assert.equal(state.track.name,'xevil');
 assert.equal(state.positionMs,0);
 assert.equal(state.repeat,'off');
 assert.equal(state.shuffle,false);
 assert.equal(state.playing,false);
 assert.ok(state.at>0);
});
test('nothing autoplays unless it was playing, and a stale session never starts',()=>{
 assert.equal(restore.restore(null).action,'nothing');
 const paused=restore.restore(restore.snapshot({track:{id:'t1',name:'S'},playing:false},at),{now:at+1000});
 assert.equal(paused.action,'paused');
 assert.equal(restore.shouldAutoplay(paused.state),false);
 const playing=restore.restore(restore.snapshot({track:{id:'t1',name:'S'},playing:true},at),{now:at+1000});
 assert.equal(playing.action,'autoplay');
 assert.equal(playing.state.positionMs,0);
 const stale=restore.restore(restore.snapshot({track:{id:'t1',name:'S'},playing:true},at),{now:at+13*3600*1000});
 assert.equal(stale.action,'paused');
 assert.equal(stale.state.playing,false);
});
test('a restored session whose source is gone comes back paused and says so',()=>{
 const result=restore.restore(restore.snapshot({track:{id:'t1',name:'S'},playing:true},at),{available:false,now:at+1000});
 assert.equal(result.action,'paused');
 assert.equal(result.state.playing,false);
 assert.match(result.reason.ar,/مش موجود/);
});