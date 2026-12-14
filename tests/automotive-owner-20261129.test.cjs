'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const media=require('../cockpit/smart-media.js');

test('smart media chooses genuinely playing session before saved default',()=>{
 const sessions=[
  {packageName:'com.example.default',playing:false},
  {packageName:'com.example.active',playing:true}
 ];
 assert.equal(media.selectSession(sessions,'auto','com.example.default').packageName,'com.example.active');
 assert.equal(media.selectSession(sessions,'fixed','com.example.default').packageName,'com.example.default');
 assert.equal(media.selectSession(sessions,'local','com.example.default'),null);
 assert.equal(media.selectSession([], 'auto','com.example.default'),null);
});
test('smart media preferences safely fall back',()=>{
 assert.deepEqual(media.safePrefs({getItem:()=>'{broken'}),{});
 assert.deepEqual(media.safePrefs({getItem:()=>JSON.stringify({mode:'auto',defaultApp:'com.example.player'})}),
  {mode:'auto',defaultApp:'com.example.player'});
});
test('media controller uses local-only active session access and user authorization',()=>{
 const java=read('src/native/android/TablohDrivePlugin.java'),listener=read('src/native/android/TablohMediaListenerService.java');
 assert.match(java,/getActiveSessions\(/);
 assert.match(java,/TablohMediaListenerService/);
 assert.match(java,/controlMedia\(PluginCall call\)/);
 assert.match(java,/UNSUPPORTED_MEDIA_ACTION/);
 assert.match(java,/ACTION_NOTIFICATION_LISTENER_SETTINGS/);
 assert.match(listener,/extends NotificationListenerService/);
 assert.doesNotMatch(listener,/onNotificationPosted|onNotificationRemoved|http:|https:/);
 assert.doesNotMatch(read('scripts/configure-drive-launcher.cjs'),/<uses-permission[^>]*MEDIA_CONTENT_CONTROL/);
});
test('generated Android manifest includes opt-in guarded listener',()=>{
 const s=read('scripts/configure-drive-launcher.cjs');
 assert.match(s,/TablohMediaListenerService/);
 assert.match(s,/BIND_NOTIFICATION_LISTENER_SERVICE/);
 assert.match(s,/android:exported="false"/);
 assert.match(s,/mediaServiceTarget/);
 assert.doesNotMatch(s,/<uses-permission[^>]*QUERY_ALL_PACKAGES/);
});
test('HOME chooser and persisted title never modify Android HOME default automatically',()=>{
 const ui=read('cockpit/precision-ui.js'),runtime=read('cockpit/drive-runtime.js');
 assert.match(ui,/precisionHomeChoice/);
 assert.match(ui,/index\.html\?mode=autohome/);
 assert.match(ui,/showAndroidBars/);
 assert.match(runtime,/TablohAutoHomePrefs/);
 assert.match(runtime,/getPrefs\(\)\.showAndroidBars/);
 assert.doesNotMatch(runtime,/addPreferredActivity|WRITE_SECURE_SETTINGS/);
});
test('media widget retains reference-style five controls with real session gating',()=>{
 const ui=read('cockpit/precision-ui.js'),smart=read('cockpit/smart-media.js');
 for(const control of ['shuffle','previous','play','next','repeat'])assert.match(ui,new RegExp(control));
 assert.match(smart,/session\.canSeek/);
 assert.match(smart,/session\.canNext/);
 // Verify the selected-session contract directly rather than a local variable name.
 const session={id:'selected-token',packageName:'com.example.active',playing:false,canPlay:false};
 const request={source:'remote',session,prefs:{defaultApp:'com.example.preferred'},canResume:true};
 assert.deepEqual(media.primaryAction(request),{kind:'resume',packageName:session.packageName});
 assert.deepEqual(media.primaryAction({...request,driving:true}),{kind:'disabled'});
 assert.deepEqual(media.primaryAction({...request,session:{...session,playing:true}}),{kind:'disabled'});
 assert.deepEqual(media.primaryAction({...request,session:{...session,playing:true,canPause:true}}),{kind:'control'});
 assert.match(smart,/primaryAction\(\{source,session:selected/);
 assert.match(smart,/live\.control\(\{id:target\.id/);
 assert.match(smart,/stopImmediatePropagation/);
 assert.match(smart,/MEDIA_ACCESS_REQUIRED|openMediaAccessSettings/);
});
test('manufacturer PNG is not recolored and favorites order is persisted',()=>{
 const ui=read('cockpit/sovereign-ui.js'),css=read('cockpit/precision-ui.css');
 assert.match(ui,/brandLogoFile\?\.\(brand\)/);
 assert.match(read('assets/garaj-core.js'),/Brand-Logos/);
 assert.match(ui,/auto-brand-logo/);
 assert.match(css,/object-fit:contain/);
 assert.match(css,/background:transparent;border:0;filter:none/);
 assert.match(ui,/favorite-order:v1/);
 assert.match(ui,/precision-favorite-editor/);
 // AutoHome favorites are user-selected only; the retired built-in shortcut reset must stay absent.
 assert.doesNotMatch(ui,/Restore default shortcuts|استعادة الاختصارات الأساسية/);
});
test('viewport adaptive geometry preserves dial limits and media controls',()=>{
 const css=read('cockpit/precision-ui.css'),html=read('cockpit/index.html');
 assert.match(css,/grid-template-areas:"navigation cluster vehicle" "navigation media media" "navigation trip trip"/);
 assert.match(css,/grid-template-areas:"navigation cluster media" "navigation cluster vehicle" "navigation cluster trip"/);
 assert.match(css,/grid-template-areas:"navigation navigation" "cluster vehicle" "trip trip" "media media"/);
 assert.match(css,/\.precision-ui \.auto-transport button:focus-visible/);
 assert.match(css,/@media \(orientation:portrait\)/);
 assert.match(css,/font-size:clamp\(38px,20cqmin,112px\)/);
 assert.match(css,/auto-transport/);
 assert.match(html,/smart-media\.js/);
});
test('offline asset revision matches the source package',()=>{
 const pack=JSON.parse(read('package.json')),sw=read('sw.js');
 assert.match(sw,/cockpit\/smart-media\.js/);
 assert.ok(sw.includes('3al-tabloh-v'+pack.version+'-r'+pack.cacheRevision));
});
