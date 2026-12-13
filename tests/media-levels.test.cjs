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
});test('our own element and our guidance voice take their own levels',()=>{
 const fs=require('node:fs'),path=require('node:path');
 assert.equal(levels.voiceVolume({guidance:45}),0.45);
 assert.equal(levels.voiceVolume(null),levels.DEFAULT.guidance/100);
 const element={volume:1};
 const bound=levels.bindPlayers({music:25},{music:element,guidance:{volume:1}});
 assert.equal(element.volume,0.25);
 assert.deepEqual(bound.applied,['music','guidance']);
 const navigation=fs.readFileSync(path.join(__dirname,'..','cockpit','hybrid-navigation.js'),'utf8');
 assert.match(navigation,/const levels=root\.TablohMediaLevels;/);
 assert.match(navigation,/const volume=levels\?\.voiceVolume\?\.\(levels\.read\(root\.localStorage\)\)/);
 assert.match(navigation,/nativeVoice\.speak\(\{text:words,[^}]*volume,/);
 assert.match(navigation,/message\.volume=volume;/);
 const page=fs.readFileSync(path.join(__dirname,'..','cockpit','media-levels.js'),'utf8');
 assert.match(page,/const player=doc\.getElementById\('mediaPlayer'\);if\(player\)player\.volume=normalize\(levels\)\.music\/100\*musicFactor/);
});
