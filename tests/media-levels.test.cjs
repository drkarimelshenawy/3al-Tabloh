'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const levels=require('../cockpit/media-levels.js');
test('four independent levels, normalised and persisted under their own key',()=>{
 assert.equal(levels.KEY,'3al-tabloh:media-levels:v1');
 assert.deepEqual(levels.STREAMS,['music','guidance','adhan','alerts']);
 assert.deepEqual(levels.normalize(null),levels.DEFAULT);
 const set=levels.setLevel({},'music',33.4);
 assert.equal(set.music,33);
 assert.equal(set.adhan,levels.DEFAULT.adhan);
 assert.equal(levels.setLevel(set,'nonsense',10).music,33);
 assert.equal(levels.setLevel(set,'alerts',500).alerts,100);
 assert.equal(levels.setLevel(set,'alerts',-20).alerts,0);
});
test('levels reach our own players only, and the system stream is left alone',()=>{
 const calls=[];
 const players={music:{ours:true,setVolume:value=>calls.push(['music',value])},guidance:{ours:false,setVolume:value=>calls.push(['guidance',value])},adhan:{ours:true}};
 const result=levels.apply({music:50,guidance:20,adhan:40},players);
 assert.deepEqual(calls,[['music',0.5]]);
 assert.deepEqual(result.applied,['music']);
 assert.match(result.systemStream.en,/system stream/);
});