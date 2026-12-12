'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const focus=require('../assets/media-focus-manager.js');
const at=Date.UTC(2026,11,10,9);
test('the priority order is music, guidance, adhan, alerts',()=>{
 assert.deepEqual(focus.ORDER,['music','guidance','adhan','alerts']);
 assert.ok(focus.PRIORITY.music<focus.PRIORITY.guidance);
 assert.ok(focus.PRIORITY.guidance<focus.PRIORITY.adhan);
 assert.ok(focus.PRIORITY.adhan<focus.PRIORITY.alerts);
 assert.equal(focus.create().depth,focus.DEFAULT_DEPTH);
 assert.equal(focus.clampDepth(5),1);
 assert.equal(focus.clampDepth(-1),0);
 assert.equal(focus.clampDepth('x'),focus.DEFAULT_DEPTH);
});
test('an idle player takes focus and a weaker request is refused',()=>{
 let state=focus.create();
 const first=focus.request(state,{priority:'guidance'},at);
 assert.equal(first.result.granted,true);
 assert.equal(first.state.active.priority,'guidance');
 state=first.state;
 const weaker=focus.request(state,{priority:'music'},at+1);
 assert.equal(weaker.result.granted,false);
 assert.equal(weaker.result.reason,'lower-priority');
 assert.equal(weaker.state.active.priority,'guidance');
 assert.equal(focus.request(state,{priority:'nope'},at+2).result.granted,false);
});
test('a stronger request ducks our own player and release resumes it',()=>{
 let state=focus.create({depth:0.25});
 state=focus.request(state,{owner:'app',priority:'music'},at).state;
 const duck=focus.request(state,{owner:'app',priority:'adhan'},at+1);
 assert.equal(duck.result.granted,true);
 assert.equal(duck.result.reason,'ducked-ours');
 assert.equal(duck.result.depth,0.25);
 assert.equal(duck.state.ducked,true);
 assert.deepEqual(duck.state.resume,{owner:'app',priority:'music'});
 const done=focus.release(duck.state,{owner:'app'},at+2);
 assert.equal(done.result.resumed,true);
 assert.equal(done.state.active.priority,'music');
 assert.equal(done.state.ducked,false);
 assert.equal(done.state.resume,null);
});
test('another app is handed a focus request, never a ducking percentage',()=>{
 let state=focus.create();
 state=focus.request(state,{owner:'other',priority:'music'},at).state;
 const outcome=focus.request(state,{owner:'app',priority:'alerts'},at+1);
 assert.equal(outcome.result.granted,true);
 assert.equal(outcome.result.reason,'focus-request');
 assert.equal(outcome.result.otherApp,'focus-request');
 assert.equal(Object.hasOwn(outcome.result,'depth'),false,'no ducking depth may be reported for another app');
 assert.equal(outcome.state.ducked,false);
 assert.equal(outcome.state.resume,null);
});
test('releasing someone elses focus does nothing',()=>{
 const state=focus.request(focus.create(),{owner:'other',priority:'music'},at).state;
 const outcome=focus.release(state,{owner:'app'},at+1);
 assert.equal(outcome.result.released,false);
 assert.equal(outcome.state.active.owner,'other');
});
test('the state reads plainly and the capabilities do not overclaim',()=>{
 let state=focus.create({depth:0.4});
 assert.match(focus.describe(state,'en').headline,/Nothing is playing/);
 state=focus.request(state,{owner:'app',priority:'music'},at).state;
 state=focus.request(state,{owner:'app',priority:'adhan'},at+1).state;
 const view=focus.describe(state,'en');
 assert.match(view.headline,/Adhan/);
 assert.match(view.detail,/Ducked to 40%/);
 assert.match(view.detail,/resumes Music/);
 const en=focus.capabilities('en');
 assert.ok(en.some(line=>/Another app cannot be ducked to a percentage/.test(line)));
 assert.ok(en.some(line=>/FM radio is not supported/.test(line)));
 assert.ok(focus.capabilities('ar').some(line=>/البلوتوث/.test(line)));
});
test('the log keeps the last fifty events',()=>{
 let state=focus.create();
 for(let index=0;index<60;index++)state=focus.request(state,{owner:'app',priority:index%2?'music':'guidance'},at+index).state;
 assert.equal(state.log.length,50);
 assert.equal(state.log[state.log.length-1].at,at+59);
});
