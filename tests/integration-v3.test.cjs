'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {selectSession,normalizeSnapshot,formatTime}=require('../cockpit/integration-lab.js');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const s=(id,packageName,playing=false,paused=false)=>({id,packageName,playing,paused});
test('auto selection prioritizes actual playback and stays stable between active sessions',()=>{
 const a=s('a','com.spotify.music',true),b=s('b','com.google.android.youtube',true),p=s('p','com.hihonor.music',false,true);
 assert.equal(selectSession([p,a,b],null,null),a);
 assert.equal(selectSession([p,a,b],null,'b'),b);
 assert.equal(selectSession([p],null,null),p);
 assert.equal(selectSession([a,p],null,'p'),a);
});
test('selected session id is exact even when package has multiple controllers',()=>{
 const a=s('a','com.spotify.music',true),b=s('b','com.spotify.music',false,true);
 assert.equal(selectSession([a,b],'b',null),b);
 assert.equal(selectSession([a],'b',null),null);
});
test('own playback and malformed sessions are never selected',()=>{
 assert.equal(selectSession([null,{},s('a','com.altabloh.app',true),s('b','com.altabloh.app.qa',true)],null,null),null);
 assert.equal(selectSession(null,null,null),null);
});
test('denied or unavailable snapshots cannot expose old notification or session data',()=>{
 const v={access:false,sessions:[s('x','com.spotify.music',true)],navigation:[{packageName:'com.waze'}],navigationStatus:'candidate-notifications'};
 assert.deepEqual(normalizeSnapshot(v),{access:false,sessions:[],navigation:[],navigationStatus:'permission-required'});
 assert.deepEqual(normalizeSnapshot({...v,access:true,navigationStatus:'read-unavailable'}).navigation,[]);
});
test('navigation is limited to allow-listed candidates and never fabricates values',()=>{
 const x=normalizeSnapshot({access:true,sessions:[],navigationStatus:'candidate-notifications',navigation:[{packageName:'com.google.android.apps.maps',text:'turn'},{packageName:'com.waze',text:'next'},{packageName:'com.whatsapp',text:'private'},{packageName:'com.altabloh.app',text:'private'}]});
 assert.deepEqual(x.navigation.map(n=>n.packageName),['com.google.android.apps.maps','com.waze']);
 assert.equal(x.navigation[0].distance,undefined);
 assert.equal(formatTime(-1),'—');assert.equal(formatTime(null),'—');assert.equal(formatTime(0),'0:00');assert.equal(formatTime(125000),'2:05');
});
test('lab is Android-only and never uploads, persists or starts automatically',()=>{
 const lab=read('cockpit/integration-lab.js'),prepare=read('scripts/prepare-android.cjs');
 assert.ok(lab.includes("cap.isPluginAvailable?.('TablohIntegration')!==true"));
 assert.ok(lab.includes('await api.startLab()'));
 assert.ok(lab.includes('dialog.showModal()'));
 assert.ok(lab.includes('await api.snapshot()'));
 assert.ok(lab.includes('doc.hidden||pending'));
 assert.ok(!/fetch\s*\(|XMLHttpRequest|localStorage|indexedDB|WebSocket|sendBeacon/.test(lab));
 assert.ok(prepare.includes("if(directory==='cockpit')"));
 assert.ok(!read('cockpit/index.html').includes('integration-lab'));
 assert.ok(!read('index.html').includes('integration-lab'));
});
test('native snapshot is permission gated; exact token control and restricted navigation',()=>{
 const p=read('src/native/android/TablohIntegrationPlugin.java'),listener=read('src/native/android/TablohMediaListenerService.java'),policy=read('src/native/android/TablohIntegrationPolicy.java'),cfg=read('scripts/configure-drive-launcher.cjs');
 assert.ok(p.includes('token.equals(c.getSessionToken())'));
 assert.ok(p.includes('if(!ready(call)) return;'));
 assert.ok(p.includes('TablohIntegrationPolicy.navigationCandidate'));
 assert.ok(p.indexOf('TablohIntegrationPolicy.navigationCandidate')<p.indexOf('Bundle extras=n.extras'));
 assert.ok(p.includes('PlaybackState.ACTION_PLAY_PAUSE'));
 assert.ok(p.includes('state.getState()==PlaybackState.STATE_PLAYING && toggle(c)'));
 assert.ok(listener.includes('onListenerConnected'));
 assert.ok(!/onNotificationPosted|onNotificationRemoved/.test(listener));
 assert.ok(policy.includes('"navigation".equals(category) && ongoing && !groupSummary'));
 assert.ok(cfg.includes('registerPlugin(TablohIntegrationPlugin.class)'));
 assert.ok(!/HttpURLConnection|OkHttp|Firebase|SharedPreferences|Log\./.test(p));
});
