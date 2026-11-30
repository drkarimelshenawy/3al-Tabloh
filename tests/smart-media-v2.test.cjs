'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=relative=>fs.readFileSync(path.join(__dirname,'..',relative),'utf8');
const smart=require('../cockpit/smart-media.js');

test('Smart Auto picks an active external session and respects fixed/local sources',()=>{
 const sessions=[
  {packageName:'com.altabloh.app.qa',playing:true,title:'Local audio'},
  {packageName:'com.hihonor.music',playing:false,title:'HONOR Music'},
  {packageName:'com.spotify.music',playing:true,title:'Spotify'}
 ];
 assert.equal(smart.selectSession(sessions,'auto','com.hihonor.music').packageName,'com.spotify.music');
 assert.equal(smart.selectSession(sessions,'fixed','com.hihonor.music').packageName,'com.hihonor.music');
 assert.equal(smart.selectSession(sessions,'local','com.hihonor.music'),null);
 assert.equal(smart.selectSession([], 'auto','com.hihonor.music'),null);
});

test('Invalid media preferences degrade without losing the local player',()=>{
 assert.deepEqual(smart.safePrefs({getItem:()=>'{bad'}),{});
 assert.deepEqual(smart.safePrefs({getItem:()=>JSON.stringify({mode:'local',defaultApp:'com.hihonor.music'})}),
  {mode:'local',defaultApp:'com.hihonor.music'});
});

test('Music picker never uses the general installed-app list',()=>{
 const js=read('cockpit/smart-media.js');
 assert.match(js,/native\(\)\.listMediaApps\(\)/);
 assert.doesNotMatch(js,/native\(\)\.listApps\(\)/);
 assert.match(js,/launch only|فتح التطبيق فقط/);
 assert.match(js,/seen\.has\(app\.packageName\)/);
});

test('Inactive or unsupported sessions permit a user-initiated play/open fallback',()=>{
 const js=read('cockpit/smart-media.js');
 assert.match(js,/resumePackage\(selected\.packageName\)/);
 assert.match(js,/native\(\)\.resumeMedia\(\{packageName\}\)/);
 assert.match(js,/play\.disabled=!?\(/);
 assert.match(js,/play-requested/);
 assert.match(js,/result\?\.status==='opened'/);
 assert.match(js,/prefs\.mode==='local'/);
});

test('Android discovers music candidates, not arbitrary audio viewers',()=>{
 const java=read('src/native/android/TablohDrivePlugin.java');
 const section=java.slice(java.indexOf('public void listMediaApps('),java.indexOf('public void resumeMedia('));
 assert.match(section,/queryIntentServices/);
 assert.match(section,/CATEGORY_APP_MUSIC/);
 assert.match(section,/MEDIA_SEARCH_ACTION/);
 assert.match(section,/KNOWN_MUSIC_PACKAGES/);
 assert.match(section,/recognizableMusicName/);
 assert.doesNotMatch(section,/ACTION_VIEW|audio\/\*/);
 assert.doesNotMatch(section,/QUERY_ALL_PACKAGES/);
 assert.match(section,/rows|candidates/);
});

test('Android resume uses active session, MediaBrowser and explicit open fallback',()=>{
 const java=read('src/native/android/TablohDrivePlugin.java');
 assert.match(java,/public void resumeMedia\(PluginCall call\)/);
 assert.match(java,/requestControllerPlay\(controller\)/);
 assert.match(java,/new android\.media\.browse\.MediaBrowser/);
 assert.match(java,/getSessionToken\(\)/);
 assert.match(java,/openSelectedMediaApp\(pkg, call\)/);
 assert.match(java,/"status", "opened"/);
 assert.match(java,/"status", "play-requested"/);
});

test('Media-button-only apps receive compatible play/pause events',()=>{
 const java=read('src/native/android/TablohDrivePlugin.java');
 assert.match(java,/KEYCODE_MEDIA_PLAY_PAUSE/);
 assert.match(java,/requestControllerPause\(selected\)/);
 assert.match(java,/requestControllerPlay\(selected\)/);
 assert.match(java,/ACTION_SKIP_TO_NEXT/);
 assert.match(java,/ACTION_SKIP_TO_PREVIOUS/);
});

test('Scoped Android visibility and explicit listener access remain required',()=>{
 const config=read('scripts/configure-drive-launcher.cjs');
 assert.match(config,/android\.intent\.category\.APP_MUSIC/);
 assert.match(config,/android\.media\.browse\.MediaBrowserService/);
 assert.match(config,/android\.intent\.action\.MEDIA_SEARCH/);
 assert.match(config,/BIND_NOTIFICATION_LISTENER_SERVICE/);
 assert.doesNotMatch(config,/<uses-permission[^>]*QUERY_ALL_PACKAGES/);
 const listener=read('src/native/android/TablohMediaListenerService.java');
 assert.doesNotMatch(listener,/onNotificationPosted|onNotificationRemoved/);
});

test('Play UI is untouched in local mode and both cockpits share the same controller',()=>{
 const js=read('cockpit/smart-media.js'),html=read('cockpit/index.html');
 assert.match(js,/source==='local'|source='local'/);
 assert.match(js,/player\.getAttribute\('src'\)/);
 assert.match(js,/prefs=\{\.\.\.prefs,mode:'local'\}/);
 assert.match(html,/smart-media\.js/);
 assert.match(read('cockpit/sovereign-ui.js'),/mode==='autohome'/);
});

test('Offline bundle knows its newly changed Smart Media source',()=>{
 const pkg=JSON.parse(read('package.json')),sw=read('sw.js');
 assert.match(sw,/cockpit\/smart-media\.js/);
 assert.ok(sw.includes('3al-tabloh-v'+pkg.version+'-r'+pkg.cacheRevision));
});
