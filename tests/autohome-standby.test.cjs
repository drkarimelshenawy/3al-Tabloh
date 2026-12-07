'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {preferences,angles,isDouble,blocksRoute}=require('../cockpit/autohome-standby.js');
test('Signature and optional double tap default on; widgets stay off',()=>{
 assert.deepEqual(preferences(),{theme:'signature',doubleTap:true,format:'24',size:'medium',date:false,music:false,battery:false,dim:85});
 assert.deepEqual(preferences({theme:'orbit',doubleTap:false,format:'12',size:'large',date:true,music:true,battery:true,dim:10}),
  {theme:'orbit',doubleTap:false,format:'12',size:'large',date:true,music:true,battery:true,dim:35});
 assert.equal(preferences({theme:'missing',dim:110}).theme,'signature');
 assert.equal(preferences({dim:110}).dim,100);
 assert.equal(preferences({size:'tiny'}).size,'medium');
 assert.equal(preferences({theme:'led',size:'small'}).theme,'led');
 assert.equal(preferences({theme:'instrument',size:'small'}).size,'small');
});
test('minute and hour hands track 22:48; orbit represents elapsed minute',()=>{
 assert.deepEqual(angles(22,48),{hour:324,minute:288});
 assert.deepEqual(angles(0,0),{hour:0,minute:0});
});
test('two taps must be close in both position and time',()=>{
 const a={x:10,y:30,at:100},b={x:20,y:31,at:400};
 assert.equal(isDouble(a,b),true);
 assert.equal(isDouble(a,{...b,at:431}),false);
 assert.equal(isDouble(a,{...b,x:40}),false);
 assert.equal(isDouble(null,b),false);
});
test('only active route phases block standby; planning does not',()=>{
 for(const p of ['guidance','waiting','rerouting'])assert.equal(blocksRoute(p),true);
 for(const p of ['preview','idle','arrived',''])assert.equal(blocksRoute(p),false);
});
