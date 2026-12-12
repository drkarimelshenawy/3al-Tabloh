'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fallback=require('../cockpit/media-fallback.js');
const at=Date.UTC(2026,11,12,9);
test('a lost source is reported and the next one offered, never switched',()=>{
 const idle=fallback.evaluate({active:null,available:[]});
 assert.equal(idle.state,'idle');
 const ok=fallback.evaluate({active:{id:'spotify'},available:[{id:'spotify',label:'Spotify'}]});
 assert.equal(ok.state,'ok');
 assert.equal(ok.offer,null);
 const lost=fallback.evaluate({active:{id:'spotify'},available:[{id:'local',label:'Library',playing:true},{id:'radio',label:'Radio'}]},'en');
 assert.equal(lost.state,'lost');
 assert.equal(lost.offer.id,'local');
 assert.match(lost.message,/Nothing is switched/);
 assert.equal(lost.candidates.length,2);
});
test('an empty source list is an honest empty state, not a silent switch',()=>{
 const lost=fallback.evaluate({active:{id:'spotify'},available:[]});
 assert.equal(lost.state,'lost');
 assert.equal(lost.offer,null);
 assert.deepEqual(lost.candidates,[]);
});
test('the offer comes from the source list the controller publishes',()=>{
 const media=require('../cockpit/smart-media.js');
 const available=[{id:'local',label:'Local library',playing:false}].concat(media.sourcesEvent([{id:'s1',packageName:'com.spotify.music',appName:'Spotify',playing:true}]));
 const lost=fallback.evaluate({active:{id:'s9'},available},'en');
 assert.equal(lost.state,'lost');
 assert.equal(lost.offer.id,'s1');
 const onlyLocal=fallback.evaluate({active:{id:'s9'},available:[available[0]]},'en');
 assert.equal(onlyLocal.offer.id,'local');
 assert.deepEqual(fallback.evaluate({active:{id:'s9'},available:[]}).candidates,[]);
});
