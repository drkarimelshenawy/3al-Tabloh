'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const {playbackStatesForApp,sessionPlaying,sessionPaused}=require('../scripts/qa-android-media-smoke.cjs');
const session=(owner,state,indent='      ')=>
 indent+'MediaSession '+owner+'/androidx.media3.session.id. (userId=0)\n'+
 indent+'  ownerPid=123, ownerUid=10001, userId=0\n'+
 indent+'  package='+owner+'\n'+indent+'  active=true\n'+
 indent+'  state=PlaybackState {state='+state+', position=494, speed=1.0}\n'+
 indent+'  audioAttrs=AudioAttributes: usage=USAGE_MEDIA\n';
const own='com.altabloh.app';
test('AOSP 14 PLAYING(3) matches and older numeric state still matches',()=>{
 assert.equal(sessionPlaying(session(own,'PLAYING(3)')),true);
 assert.equal(sessionPlaying(session(own,'3')),true);
 assert.equal(sessionPlaying(session(own,'BUFFERING(6)')),false);
});
test('other packages and nested field decoys cannot satisfy the app playback check',()=>{
 assert.equal(sessionPlaying(session(own+'.qa','PLAYING(3)')),false);
 assert.equal(sessionPlaying(session(own,'PAUSED(2)')+session('com.example.music','PLAYING(3)')),false);
 const malformed='      Session '+own+'/ (userId=0)\n        package='+own+
  '\n      Different section:\n        state=PlaybackState {state=PLAYING(3), position=1}';
 assert.deepEqual(playbackStatesForApp(malformed),[]);
});
test('media pause confirms a paused package record; a missing or stopped session does not pass',()=>{
 assert.equal(sessionPaused(session(own,'PAUSED(2)')),true);
 assert.equal(sessionPaused(''),false);
 assert.equal(sessionPaused(session(own,'STOPPED(1)')),false);
 assert.equal(sessionPaused(session(own,'PAUSED(2)')+session(own,'PLAYING(3)')),false);
});

test('CDP selects exact localhost document and mode, never another page or worker',()=>{const {selectTarget}=require('../scripts/qa-android-media-smoke.cjs');const target=(url,id,type='page')=>({url,type,webSocketDebuggerUrl:'ws://127.0.0.1:1234/devtools/page/'+id});const drive=target('https://localhost/cockpit/index.html?mode=drive','drive'),studio=target('https://localhost/design-studio/index.html?surface=drive','studio'),preview=target('https://localhost/cockpit/index.html','preview'),external=target('https://localhost.example.com/cockpit/index.html?mode=drive','external');const rows=[external,studio,preview,drive,target(drive.url,'worker','worker')];assert.equal(selectTarget(rows,drive.url),drive);assert.equal(selectTarget(rows,studio.url),studio);assert.equal(selectTarget(rows,preview.url),preview);assert.equal(selectTarget([external]),null);assert.equal(selectTarget(rows,'https://localhost/cockpit/index.html?mode=autohome'),null);assert.equal(selectTarget(rows),studio)});
