'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {create}=require('../cockpit/guidance-audio.js');
const {createMix}=require('../cockpit/media-streams.js');
function setup(){
 let at=1000,speaker,errors=0;
 const timers=new Set(),web=[],native=[];
 const mix=createMix(state=>web.push(state),()=>at,(...signal)=>native.push(signal));
 const guidance=create({
  synthesis:{speak:msg=>{speaker=msg},cancel:()=>{speaker?.onerror?.()}},
  begin:ms=>mix.begin('guidance',ms),onUnavailable:()=>errors++,
  schedule:callback=>{timers.add(callback);return callback},clear:callback=>timers.delete(callback)
 });
 const prompt=volume=>{const msg={text:'In 50 meters, turn right',volume};guidance.speak(msg);return msg};
 return {guidance,prompt,mix,timers,web,native,advance:ms=>at+=ms,errors:()=>errors};
}
test('web navigation ducks on real start, releases on end, and does not double-duck native music',()=>{
 const f=setup(),p=f.prompt(.8);
 assert.equal(f.web.length,0);
 p.onstart();p.onstart();assert.equal(f.web.length,1);
 assert.equal(f.web[0].music,.3);assert.equal(f.native.length,0);
 p.onend();assert.equal(f.web.at(-1).music,1);
 assert.equal(f.timers.size,0);assert.equal(f.errors(),0);
});
test('replacement and late callbacks cannot release the newer prompt',()=>{
 const f=setup(),one=f.prompt(.8);one.onstart();
 const two=f.prompt(.8);two.onstart();one.onend();one.onerror();
 assert.equal(f.web.at(-1).music,.3);assert.equal(f.errors(),0);
 f.guidance.cancel();assert.equal(f.web.at(-1).music,1);assert.equal(f.errors(),0);
});
test('mute, stalled TTS and unavailable voice never leave the player ducked',()=>{
 const f=setup();assert.equal(f.prompt(0).onstart,undefined);
 const p=f.prompt(.8);p.onstart();
 for(const fn of [...f.timers])fn();
 assert.equal(f.web.at(-1).music,1);assert.equal(f.errors(),1);
 const denied=f.prompt(.8);denied.onerror();assert.equal(f.errors(),2);
});
test('ending web navigation does not restore music while a real preview is still active',()=>{
 const f=setup(),p=f.prompt(.6),endAdhan=f.mix.begin('adhan',12000);
 p.onstart();assert.equal(f.web.at(-1).adhan,.25);
 f.advance(1000);p.onend();assert.equal(f.web.at(-1).music,.3);
 assert.equal(f.native.length,1);
 endAdhan();
 assert.equal(f.web.at(-1).music,1);assert.deepEqual(f.native.at(-1),[1,0]);
});
