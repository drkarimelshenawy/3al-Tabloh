'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');

test('separate AutoHome presentation and Drive instrumentation stay mode specific',()=>{
 const ui=read('cockpit/sovereign-ui.js'),css=read('cockpit/automotive-v2.css');
 assert.match(ui,/mode==='autohome'/);
 assert.match(ui,/auto-home-welcome/);
 assert.match(css,/data-runtime=autohome/);
 assert.match(css,/\.auto-cluster \.hero-tile\{display:none!important\}/);
 assert.match(ui,/data-auto-action/);
 assert.doesNotMatch(css,/\.auto-dock\{position:fixed/);
});
test('viewport-first layout spans orientations without hiding broken content',()=>{
 const css=read('cockpit/automotive-v2.css'),html=read('cockpit/index.html');
 assert.match(css,/grid-template-areas:"navigation cluster media"/);
 assert.match(css,/grid-template-areas:"home home"/);
 assert.match(css,/@media\(max-width:650px\)/);
 assert.match(css,/@media\(min-width:651px\) and \(max-height:620px\)/);
 assert.match(css,/min-height:0/);
 assert.match(css,/auto-dock/);
 assert.match(css,/automotive>details\[open\]/);
 assert.match(html,/automotive-v2\.css\?v=1/);
 assert.ok(html.indexOf('sovereign-ui.css')<html.indexOf('automotive-v2.css'));
 assert.match(read('sw.js'),/cockpit\/automotive-v2\.css\?v=1/);
 const pkg=JSON.parse(read('package.json'));
 assert.ok(
  read('sw.js').includes('3al-tabloh-v'+pkg.version+'-r'+pkg.cacheRevision),
  'Service Worker cache must match package.json'
 );
});
test('native app icon bridge exposes only visible local launchable packages',()=>{
 const java=read('src/native/android/TablohDrivePlugin.java');
 const apps=read('cockpit/drive-apps.js');
 assert.match(java,/getAppIcon\(PluginCall call\)/);
 assert.match(java,/queryIntentActivities/);
 assert.match(java,/getLaunchIntentForPackage\(requested\)==null/);
 assert.match(java,/getApplicationIcon\(requested\)/);
 assert.match(java,/Base64\.NO_WRAP/);
 assert.match(apps,/IntersectionObserver/);
 assert.match(apps,/root:scroll,rootMargin:/);
 assert.match(apps,/queued\.slice\(rendered,rendered\+48\)/);
 assert.doesNotMatch(apps,/drive-page-step|drive-app-pages/);
 assert.match(apps,/data:image\/png;base64,/);
 assert.match(apps,/launchApp\(\{packageName:app\.packageName\}\)/);
 assert.doesNotMatch(apps,/fetch\(|XMLHttpRequest|sendBeacon/);
});
test('modified visual scripts parse',()=>{
 for(const p of ['cockpit/sovereign-ui.js','cockpit/drive-apps.js'])
  assert.doesNotThrow(()=>execFileSync(process.execPath,['--check',path.join(root,p)]));
});

test('combined app entry separates direct Drive entry from AutoHome preferences',()=>{
 const app=read('assets/app.js');
 const drawer=read('src/app/02-alerts-and-drawer.part');
 const runtime=read('cockpit/drive-runtime.js');
 assert.match(drawer,/data-short="drive-mode"[^]*?<bdi>Drive Mode<\/bdi>/);
 assert.match(drawer,/data-short="autohome"[^]*?<bdi>AutoHome<\/bdi>/);
 assert.match(drawer,/a==='drive-mode'\)\{location\.assign\('\.\/cockpit\/index\.html\?mode=drive'\)/);
 assert.match(drawer,/a==='autohome'\)\{routePath\('#\/module\/cockpit\?panel=autohome'\)/);
 assert.match(app,/getElementById\('driveOpen'\).*location\.assign\('\.\/cockpit\/index\.html\?mode=drive'\)/);
 assert.doesNotMatch(app,/id="driveConfirm"/);
 assert.match(app,/mode=drive/);
 assert.match(app,/mode=autohome&panel=launcher/);
 assert.match(read('diagnostics/index.html'),/module\/cockpit\?garage=1/);
 assert.match(runtime,/get\('panel'\)==='launcher'/);
});
test('system dialer and status bar visual contrast are opt-in and reversible',()=>{
 const java=read('src/native/android/TablohDrivePlugin.java');
 const runtime=read('cockpit/drive-runtime.js');
 const ui=read('cockpit/sovereign-ui.js');
 assert.match(java,/Intent\.ACTION_DIAL/);
 assert.doesNotMatch(java,/Intent\.ACTION_CALL/);
 assert.match(java,/setChrome\(PluginCall call\)/);
 assert.match(java,/APPEARANCE_LIGHT_STATUS_BARS/);
 assert.match(runtime,/chrome\(true\)/);
 assert.match(runtime,/chrome\(false\)/);
 assert.match(ui,/native\.openDialer\(\)/);
});
test('visual matrix reports rendered collisions and clipping instead of DOM-only pass',()=>{
 const js=read('scripts/automotive-visual-qa.cjs');
 assert.match(js,/geometry\.conflicts/);
 assert.match(js,/geometry\.clipped/);
 assert.match(js,/geometry\.scroll/);
 assert.match(js,/page\.screenshot/);
 assert.match(js,/1920,720/);
});
