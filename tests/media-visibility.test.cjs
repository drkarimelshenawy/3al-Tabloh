'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const visibility=require('../cockpit/media-visibility.js');
test('a hidden surface stops polling and charting',()=>{
 const hidden=visibility.shouldWork({hidden:true});
 assert.equal(hidden.work,false);
 assert.equal(hidden.timers,0);
 assert.deepEqual(hidden.actions,[]);
 assert.match(hidden.reason.en,/stopped/);
 const shown=visibility.shouldWork({visibility:'visible'});
 assert.equal(shown.work,true);
 assert.deepEqual(shown.actions,visibility.WORK);
});
test('every registered timer is cleared when the surface hides',()=>{
 const cleared=[];
 const timers={poll:{clear:()=>cleared.push('poll')},chart:()=>cleared.push('chart')};
 const result=visibility.gate(timers,{hidden:true});
 assert.deepEqual(result.stopped.sort(),['chart','poll']);
 assert.deepEqual(cleared.sort(),['chart','poll']);
 assert.deepEqual(result.kept,[]);
 const running=visibility.gate(timers,{hidden:false});
 assert.deepEqual(running.stopped,[]);
 assert.deepEqual(running.kept.sort(),['chart','poll']);
});