'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{next}=require('../cockpit/driving-safety.js');
test('traffic stops retain safety for three minutes; missing speed cannot release it',()=>{
 let s=next({active:false,stoppedAt:null},{kmh:20},0);assert.equal(s.active,true);
 s=next(s,{kmh:0},1000);assert.equal(next(s,{kmh:0},180999).active,true);
 assert.equal(next(s,{kmh:0},181000).active,false);
 assert.deepEqual(next(s,null,400000),{active:true,stoppedAt:null});
});
