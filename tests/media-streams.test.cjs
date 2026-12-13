'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const streams=require('../cockpit/media-streams.js');
test('each stream plays at its own level and a zero level is silent',()=>{
 assert.equal(streams.channelVolume({adhan:50},'adhan'),0.5);
 assert.equal(streams.channelVolume({adhan:0},'adhan'),0);
 assert.equal(streams.channelVolume(null,'adhan'),1);
 const plan=streams.plan({channel:'adhan',playing:true,levels:{adhan:40,music:70}});
 assert.equal(plan.volume,0.4);
 assert.equal(plan.ducksMusic,true);
 assert.equal(plan.silent,false);
 const quiet=streams.plan({channel:'alerts',playing:true,levels:{alerts:0}});
 assert.equal(quiet.silent,true);
 assert.equal(quiet.volume,0);
 assert.match(quiet.reason,/صفر/);
});
test('music does not duck anything and an unknown channel falls back to music',()=>{
 assert.equal(streams.plan({channel:'music',playing:true,levels:{music:30}}).ducksMusic,false);
 const odd=streams.plan({channel:'nonsense',playing:false,levels:{music:20}});
 assert.equal(odd.channel,'music');
 assert.equal(odd.ducksMusic,false);
 assert.deepEqual(streams.STREAMS,['music','guidance','adhan','alerts']);
 assert.ok(streams.PRIORITY.alerts>streams.PRIORITY.adhan);
});
test('the alert tone follows the alerts level and goes quiet at zero',()=>{
 const loud=streams.tone(100),soft=streams.tone(25),off=streams.tone(0);
 assert.equal(loud.silent,false);
 assert.ok(loud.gain>soft.gain);
 assert.equal(off.silent,true);
 assert.equal(off.gain,0);
 assert.ok(loud.durationMs>0&&loud.frequency>0);
});
test('an adhan file is accepted only when it is really an audio file',()=>{
 assert.equal(streams.adhanFile(null),null);
 assert.equal(streams.adhanFile({name:'  '}),null);
 const file=streams.adhanFile({name:'adhan.mp3',type:'audio/mpeg',size:1200});
 assert.deepEqual(file,{name:'adhan.mp3',type:'audio/mpeg',size:1200});
 assert.equal(streams.adhanFile({name:'clip.mp4',type:'video/mp4',size:1200}),null);
 assert.equal(streams.adhanFile({name:'empty.mp3',type:'audio/mpeg',size:0}),null);
});
test('the alert path is called from the existing OBD alert flow',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const alerts=fs.readFileSync(path.join(__dirname,'..','cockpit','smart-obd-alerts.js'),'utf8');
 assert.match(alerts,/root\.TablohMediaStreams\?\.vehicleWarning\?\.\(record\)/);
 assert.match(alerts,/audibleScanTransition\(previous,result\)/);
 const streamsSource=fs.readFileSync(path.join(__dirname,'..','cockpit','media-streams.js'),'utf8');
 assert.match(streamsSource,/player\.volume=decision\.volume/);
 assert.match(streamsSource,/MUSIC_DUCK=0\.30/);
 assert.match(streamsSource,/setMusicFactor\?\.\(music\)/);
});
