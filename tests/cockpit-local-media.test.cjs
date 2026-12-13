'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const media=require('../cockpit/local-media.js');
const read=p=>fs.readFileSync(p,'utf8');
test('local media accepts bounded audio only',()=>{
 assert.equal(media.eligible({size:1,type:'audio/mpeg'}),true);
 assert.equal(media.eligible({size:media.MAX_BYTES,type:'audio/ogg'}),true);
 for(const file of [null,{size:0,type:'audio/mpeg'},{size:media.MAX_BYTES+1,type:'audio/mp4'},{size:100,type:'video/mp4'},{size:100,type:''}])assert.equal(media.eligible(file),false);
});
test('local media has a visible cockpit entry and offline Android/PWA asset',()=>{
 const html=read('cockpit/index.html'),sw=read('sw.js'),code=read('cockpit/local-media.js');
 for(const id of ['mediaLocalFile','mediaPlayer','mediaStatus','mediaClear'])assert.ok(html.includes('id="'+id+'"'));
 const script=html.match(/src="(local-media\.js\?v=\d+)"/);
 assert.ok(script,'exact local media script tag');assert.ok(sw.includes("'./cockpit/"+script[1]+"'"),'precache matches the shipped script');
 assert.match(html,/media-src 'self' blob:/);
 assert.match(code,/URL\.revokeObjectURL/);
 assert.doesNotMatch(code,/fetch\s*\(|XMLHttpRequest|localStorage|indexedDB|navigator\.mediaDevices/);
});

test('optional OS media controls stay local and never request audio-library permissions',()=>{
 const code=read('cockpit/local-media.js');
 assert.match(code,/navigator\?\.mediaSession/);
 assert.match(code,/setActionHandler/);
 assert.match(code,/resetSession\(\)/);
 assert.doesNotMatch(code,/getUserMedia|MediaStore|READ_MEDIA_AUDIO|fetch\s*\(/);
});

test('MediaSession seek actions clamp offsets and positions to the selected track',()=>{
 const code=read('cockpit/local-media.js');
 for(const action of ['seekbackward','seekforward','seekto'])assert.ok(code.includes("'"+action+"'"));
 assert.match(code,/Number\.isFinite\(player\.duration\)/);
 assert.match(code,/Math\.max\(0,Math\.min\(player\.duration/);
 assert.match(code,/safeSeekOffset\(details\?\.seekOffset\)/);
 assert.doesNotMatch(code,/setPositionState|setInterval|navigator\.geolocation/);
});

test('playback speed and repeat controls are wired to actual audio element',()=>{
 const html=read('cockpit/index.html'),code=read('cockpit/local-media.js');
 for(const id of ['mediaSpeed','mediaRepeat'])assert.ok(html.includes('id="'+id+'"'));
 assert.match(code,/player\.playbackRate=/);assert.match(code,/player\.loop=repeat\.checked/);
 assert.match(html,/data-ar="سرعة التشغيل"/);assert.match(html,/data-en="Repeat track"/);
});


test('MediaSession actions do not act on cleared audio and unregister on exit',()=>{
 const code=read('cockpit/local-media.js');
 assert.match(code,/\['play',\(\)=>\{if\(player\.getAttribute\('src'\)\)player\.play\(\)/);
 assert.match(code,/const seek=\(offset\)=>\{if\(url&&!isRadio\(\)&&Number\.isFinite/);
 assert.match(code,/if\(url&&!isRadio\(\)&&Number\.isFinite\(details\?\.seekTime\)/);
 assert.match(code,/session\.setActionHandler\(action,null\)/);
 assert.match(code,/pagehide/);
});

test('non-finite MediaSession seek offsets use a safe default',()=>{
 for(const bad of [undefined,NaN,Infinity,-Infinity,'Infinity',-20,0,'bad'])assert.equal(media.safeSeekOffset(bad),10);
 assert.equal(media.safeSeekOffset(0.1),1);
 assert.equal(media.safeSeekOffset(8),8);
 assert.equal(media.safeSeekOffset(999),60);
});

test('MediaSession forward and backward use the same safe offset normalizer',()=>{
 const code=read('cockpit/local-media.js');
 assert.ok(code.includes("['seekbackward',details=>seek(-safeSeekOffset(details?.seekOffset))]"));
 assert.ok(code.includes("['seekforward',details=>seek(safeSeekOffset(details?.seekOffset))]"));
 for(const bad of [undefined,NaN,Infinity,-Infinity,'Infinity',-20,0,'bad']){
  const n=media.safeSeekOffset(bad);
  assert.equal(n,10);
  assert.equal(Math.abs(-n),n);
 }
});


test('stale playback events cannot resurrect cleared MediaSession state',()=>{
 const code=read('cockpit/local-media.js');
 assert.match(code,/const syncPlayback=\(\)=>\{if\(session\)session\.playbackState=!player\.getAttribute\('src'\)\?'none':player\.paused\?'paused':'playing';\}/);
 assert.match(code,/player\.addEventListener\('pause',syncPlayback\)/);
 assert.match(code,/const release=\(\)=>\{const wasRadio=isRadio\(\);player\.pause\(\);player\.removeAttribute\('src'\);player\.load\(\);/);
});
