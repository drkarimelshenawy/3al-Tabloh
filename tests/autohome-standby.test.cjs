'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {preferences,angles,isDouble,blocksRoute,idleAllowed}=require('../cockpit/autohome-standby.js');
test('Signature and optional double tap default on; widgets stay off',()=>{
 assert.deepEqual(preferences(),{idleSeconds:0,theme:'signature',doubleTap:true,format:'24',palette:'green',controls:false,size:'medium',companionTheme:null,companionMotion:true,date:false,music:false,battery:false,dim:85,economy:'off',windowBrightness:null});
 assert.deepEqual(preferences({theme:'orbit',doubleTap:false,format:'12',size:'large',companionTheme:null,companionMotion:true,date:true,music:true,battery:true,dim:10}),
  {idleSeconds:0,theme:'orbit',doubleTap:false,format:'12',palette:'green',controls:false,size:'large',companionTheme:null,companionMotion:true,date:true,music:true,battery:true,dim:35,economy:'off',windowBrightness:null});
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

test('all designer faces persist and Sport Analog palettes are validated',()=>{
 for(const theme of ['mono-xl','flip-gt','champagne','midnight','sport-analog','night-tunnel','vehicle','minimal'])assert.equal(preferences({theme}).theme,theme);
 for(const palette of ['green','ice','gold'])assert.equal(preferences({palette}).palette,palette);
 assert.equal(preferences({palette:'invalid'}).palette,'green');
 assert.equal(preferences({controls:true}).controls,true);
 assert.equal(preferences({controls:'true'}).controls,false);
});

test('idle configuration remains opt-in and only accepts supported delays',()=>{
 assert.equal(preferences({idleSeconds:60}).idleSeconds,60);
 for(const idleSeconds of [-10,30,'60',null,99999])assert.equal(preferences({idleSeconds}).idleSeconds,0);
});
test('automatic standby requires a current stationary fix, visible AutoHome and no activity',()=>{
 const state={stationaryAt:9000,now:10000,unsafe:false,trip:false,visible:true,busy:false};
 assert.equal(idleAllowed(state),true);
 for(const patch of [{stationaryAt:null},{stationaryAt:4000},{stationaryAt:11000},{unsafe:true},{trip:true},{visible:false},{busy:true}])
  assert.equal(idleAllowed({...state,...patch}),false);
});

test('Pro standby format uses real local time, seconds and selected numeral system',()=>{const {clockParts}=require('../cockpit/autohome-standby.js');const now=new Date(2026,11,13,21,7,9),get=(profile,format='24')=>Object.fromEntries(clockParts(now,'en',format,profile).map(p=>[p.type,p.value]));assert.equal(get(null).hour,'21');assert.equal(get(null).second,undefined);assert.equal(get({digits:'western',seconds:true}).second,'09');assert.equal(get({digits:'arabic',seconds:true}).minute,'٠٧');assert.equal(get({digits:'western',seconds:true},'12').hour,'09');});

