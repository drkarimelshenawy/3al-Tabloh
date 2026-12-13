'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const media=require('../cockpit/smart-media.js');
const at=Date.UTC(2026,11,12,12);
test('the controller publishes the session it observes, with a fixed shape',()=>{
 const first=media.sessionEvent(null,{source:'app',id:'s1',title:'Song',artist:'Band',playing:true,positionMs:41000},at);
 assert.equal(first.emit,true);
 assert.equal(first.reason,'first');
 assert.deepEqual(first.detail,{source:'app',id:'s1',title:'Song',artist:'Band',playing:true,positionMs:41000});
});
test('a tick that changed nothing publishes nothing',()=>{
 const previous=media.sessionEvent(null,{id:'s1',title:'Song',playing:true,positionMs:41000},at).detail;
 const quiet=media.sessionEvent(previous,{id:'s1',title:'Song',playing:true,positionMs:42000},at+1000);
 assert.equal(quiet.emit,false);
 assert.equal(quiet.reason,'none');
 const step=media.sessionEvent(previous,{id:'s1',title:'Song',playing:true,positionMs:47000},at+6000);
 assert.equal(step.emit,true);
 assert.equal(step.reason,'position');
});
test('a new track, a play state change or a new title is a change',()=>{
 const previous=media.sessionEvent(null,{id:'s1',title:'Song',playing:true,positionMs:0},at).detail;
 assert.equal(media.sessionEvent(previous,{id:'s2',title:'Song',playing:true,positionMs:0},at).emit,true);
 assert.equal(media.sessionEvent(previous,{id:'s1',title:'Song',playing:false,positionMs:0},at).emit,true);
 assert.equal(media.sessionEvent(previous,{id:'s1',title:'Other',playing:true,positionMs:0},at).emit,true);
});
test('no session means no event, and junk is cleaned',()=>{
 assert.equal(media.sessionEvent(null,null,at).emit,false);
 assert.equal(media.sessionEvent(null,{id:'   '},at).emit,false);
 const detail=media.sessionDetail({id:'  s1  ',title:'a\u202eb',artist:'c',positionMs:-10,playing:'yes',source:'elsewhere'});
 assert.deepEqual(detail,{source:'app',id:'s1',title:'ab',artist:'c',playing:false,positionMs:0});
});
test('the source list never offers our own app as a source',()=>{
 const list=media.sourcesEvent([{id:'s1',packageName:'com.spotify.music',appName:'Spotify',playing:true},{id:'s2',packageName:'com.altabloh.app',appName:'Tabloh',playing:true},{id:'',packageName:'com.x'},null]);
 assert.deepEqual(list,[{id:'s1',label:'Spotify',playing:true}]);
 assert.deepEqual(media.sourcesEvent(null),[]);
});
test('the page dispatches the session event from the refresh path',()=>{
 const source=fs.readFileSync(path.join(__dirname,'..','cockpit','smart-media.js'),'utf8');
 assert.match(source,/emit\('tabloh-media-session'/);
 assert.match(source,/emit\('tabloh-media-sources'/);
 assert.match(source,/new root\.CustomEvent\(name,\{detail\}\)/);
 assert.match(source,/finally\{ticking=false;publish\(\);/);
 assert.match(source,/lastSessions=access&&Array\.isArray\(response\?\.sessions\)/);
});

test('lost sessions emit a clear event and capability changes publish even without position changes',()=>{
 const before=media.sessionEvent(null,{source:'app',id:'a',canPause:true,playing:true},at).detail;
 const after=media.sessionEvent(before,{source:'app',id:'a',canPause:false,playing:true},at);
 assert.equal(after.emit,true);assert.equal(after.detail.canPause,false);
 assert.deepEqual(media.sessionEvent(before,null,at),{emit:true,detail:null,reason:'cleared'});
});
