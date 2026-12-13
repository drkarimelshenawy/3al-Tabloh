'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const center=require('../cockpit/media-center.js');
test('with nothing playing every source is named and the screen is empty',()=>{
 const view=center.build({lang:'en'});
 assert.equal(view.empty,true);
 assert.equal(view.nowPlaying,null);
 assert.deepEqual(view.sources.map(source=>source.id),['local','apps','bluetooth','internet-radio','fm']);
 assert.equal(view.sources.find(source=>source.id==='bluetooth').state,'unsupported');
 assert.equal(view.sources.find(source=>source.id==='fm').state,'unsupported');
 assert.match(view.queue.note,/No queue source/);
});
test('another app session becomes now playing with its package named',()=>{
 const view=center.build({session:{id:'s1',packageName:'com.spotify.music',title:'Song',artist:'Artist',playing:true,canPause:true,canNext:true,canPrevious:true},supported:true,lang:'en'});
 assert.equal(view.nowPlaying.title,'Song');
 assert.equal(view.nowPlaying.app,'com.spotify.music');
 assert.equal(view.nowPlaying.playing,true);
 assert.equal(view.sources.find(source=>source.id==='apps').state,'available');
 assert.ok(view.transport.every(control=>control.enabled));
});
test('transport is disabled with a reason when the build cannot control media',()=>{
 const view=center.build({supported:false,lang:'en'});
 const play=view.transport.find(control=>control.action==='play');
 assert.equal(play.enabled,false);
 assert.match(play.reason,/No native media control/);
 const withLocal=center.build({supported:false,local:{src:true,paused:true,name:'track.mp3'},lang:'ar'});
 assert.equal(withLocal.transport.find(control=>control.action==='play').enabled,true);
 assert.equal(withLocal.nowPlaying.title,'track.mp3');
 assert.equal(withLocal.transport.find(control=>control.action==='next').enabled,false);
});
test('a queue is shown only when something actually reported one',()=>{
 const empty=center.build({lang:'ar'});
 assert.equal(empty.queue.empty,true);
 const full=center.build({queue:[{title:'a'},{title:'b'},{bad:1}],lang:'en'});
 assert.equal(full.queue.empty,false);
 assert.equal(full.queue.items.length,2);
});
test('source states follow the local player',()=>{
 const playing=center.build({local:{src:true,paused:false,name:'x'},lang:'en'});
 assert.equal(playing.sources.find(source=>source.id==='local').state,'playing');
 const paused=center.build({local:{src:true,paused:true,name:'x'},lang:'en'});
 assert.equal(paused.sources.find(source=>source.id==='local').state,'paused');
 assert.equal(center.build({lang:'en'}).sources.find(source=>source.id==='local').state,'idle');
});
test('native local playback uses its actual track and bounded queue, not an outside app',()=>{
 const rows=center.build({lang:'en',session:{title:'Outside'},nativeLocal:{loaded:true,title:'Picked',playing:true,canNext:true,queue:[{title:'Picked',current:true},{title:'Next'}]}});
 assert.equal(rows.nowPlaying.title,'Picked');
 assert.equal(rows.nowPlaying.playing,true);
 assert.equal(rows.transport.find(x=>x.action==='next').enabled,true);
 assert.equal(rows.transport.find(x=>x.action==='previous').enabled,false);
 assert.deepEqual(rows.queue.items.map(x=>x.title),['Picked','Next']);
});

test('manual internet radio is not a local file or FM and does not enable skip',()=>{
 const view=center.build({lang:'en',supported:true,session:{title:'Other app'},local:{src:true,kind:'radio',name:'Live Test',paused:false}});
 assert.equal(view.nowPlaying.title,'Live Test');
 assert.equal(view.nowPlaying.artist,'Internet radio');
 assert.equal(view.sources.find(s=>s.id==='local').state,'idle');
 assert.equal(view.sources.find(s=>s.id==='internet-radio').state,'playing');
 assert.equal(view.sources.find(s=>s.id==='fm').state,'unsupported');
 assert.equal(view.transport.find(s=>s.action==='next').enabled,false);
});

test('external transport is enabled only for the actions reported by the current session',()=>{
 const view=center.build({supported:true,session:{title:'Track',playing:true,canPause:true,canNext:false},lang:'en'});
 assert.deepEqual(view.transport.map(x=>[x.action,x.enabled]),[['previous',false],['play',true],['next',false]]);
 assert.ok(center.build({supported:true}).transport.every(x=>!x.enabled));
});
