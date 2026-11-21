'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const web=path.join(root,'dist');
const native=path.join(root,'dist-android');
const nativeReady=fs.existsSync(path.join(native,'index.html'));
const nativeTest=(name,fn)=>test(name,{skip:!nativeReady},fn);
const read=(base,name)=>fs.readFileSync(path.join(base,name),'utf8');
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');

nativeTest('bundled Android app contains local assets and native capability marker',()=>{
 const html=read(native,'index.html');
 assert.match(html,/assets\/native-platform\.js/);
 assert.match(html,/assets\/native-platform\.css/);
 assert.ok(html.indexOf('assets/native-platform.js')<html.indexOf('assets/app.js'));
 assert.doesNotMatch(html,/assets\/pwa\.js|rel=["']manifest["']|<script[^>]+src=["']https:\/\/accounts\.google\.com\/gsi\/client/);
 for(const f of ['assets/app.js','assets/app.css','assets/data-services.js','assets/core-services.js','assets/native-platform.js','assets/native-platform.css']){
   assert.ok(fs.statSync(path.join(native,f)).size>0, f+' missing');
 }
 for(const f of ['sw.js','manifest.webmanifest','assets/pwa.js'])assert.equal(fs.existsSync(path.join(native,f)),false,'unexpected native SW asset '+f);
});

nativeTest('Android marker executes under script-src self and makes PWA install unavailable',()=>{
 const sandbox={window:{},document:{querySelector:()=>null},console};
 vm.runInNewContext(read(native,'assets/native-platform.js'),sandbox);
 assert.equal(sandbox.window.TablohNativeApp,true);
 assert.equal(sandbox.window.TablohPWAInstall.installed,true);
 assert.equal(sandbox.window.TablohPWAInstall.available,false);
 assert.equal(sandbox.window.TablohPlatform.type,'android-capacitor');
 assert.equal(sandbox.window.TablohPlatform.supports('localOfflineBundle'),true);
 for(const capability of ['obdRead','bluetoothClassic','bluetoothLE','usbObd','androidAuto','nativeNotifications','nativeGoogleSignIn']){
  assert.equal(sandbox.window.TablohPlatform.supports(capability),false,capability+' incorrectly reported as available');
 }
});

nativeTest('native-specific changes do not change published PWA build assets',()=>{
 assert.match(read(web,'index.html'),/assets\/pwa\.js/);
 assert.match(read(web,'index.html'),/accounts\.google\.com\/gsi\/client/);
 assert.equal(fs.existsSync(path.join(web,'sw.js')),true);
 assert.equal(hash(path.join(web,'assets/app.js')),hash(path.join(native,'assets/app.js')));
 assert.equal(hash(path.join(web,'assets/data-services.js')),hash(path.join(native,'assets/data-services.js')));
});

nativeTest('web notifications are guarded and do not await an unregistered worker forever',()=>{
 const app=read(native,'assets/app.js');
 assert.match(app,/!window\.TablohNativeApp&&'Notification'in window/);
 assert.match(app,/navigator\.serviceWorker\.getRegistration\(\);if\(!reg\?\.active\)return false/);
 assert.doesNotMatch(app,/await navigator\.serviceWorker\.ready/);
 assert.match(app,/Google sign-in requires native Android integration/);
 new vm.Script(app,{filename:'app.js'});
});

nativeTest('no broken local scripts or styles and no unexpectedly huge app shell',()=>{
 const html=read(native,'index.html');
 const files=[...html.matchAll(/<(?:script|link)\b[^>]*(?:src|href)=["']([^"']+)["']/g)]
  .map(x=>x[1]).filter(x=>!x.startsWith('https:')&&!x.startsWith('http:'));
 for(const item of files){
  const base=item.split('?')[0].replace(/^\.\//,'');
  assert.ok(fs.existsSync(path.join(native,base)),base+' referenced but missing');
 }
 const bytes=(file)=>fs.statSync(path.join(native,file)).size;
 assert.ok(bytes('assets/app.js')<400*1024,'main JS grew beyond reasonable envelope');
 assert.ok(bytes('assets/app.css')<320*1024,'main CSS grew beyond reasonable envelope');
 const total=fs.readdirSync(native,{recursive:true,withFileTypes:true}).filter(x=>x.isFile()).reduce((sum,x)=>{
  const pathname=path.join(x.parentPath||x.path,x.name);
  return sum+fs.statSync(pathname).size;
 },0);
 assert.ok(total<8*1024*1024,'native unpacked web assets exceed 8MiB');
});

nativeTest('Android back navigation closes overlays, protects saves and respects history',()=>{
 let clicked=0,back=0,minimize=0,registered=null,hash='#/settings';
 const widgets={};
 const doc={querySelector:selector=>{
  if(selector.includes('data-busy')||selector.includes('data-saving'))return widgets.busy||null;
  if(selector.includes('sheet-shade'))return widgets.sheet||null;
  if(selector.includes('notification-layer'))return widgets.layer||null;
  if(selector.includes('onboarding-v05'))return widgets.entry||null;
  return null;
 }};
 const win={location:{get hash(){return hash},set hash(v){hash=v}},
  history:{back:()=>{back++}},Capacitor:{Plugins:{App:{
   addListener:(event,callback)=>{assert.equal(event,'backButton');registered=callback;return Promise.resolve()},
   minimizeApp:()=>{minimize++;return Promise.resolve()}
  }}}};
 const sandbox={window:win,document:doc,console};
 vm.runInNewContext(read(native,'assets/native-platform.js'),sandbox);
 assert.equal(typeof registered,'function','missing hardware Back plugin registration');
 widgets.busy={}; assert.equal(registered({canGoBack:true}),'busy');
 assert.equal(back,0); widgets.busy=null;
 widgets.sheet={click:()=>{clicked++}}; assert.equal(registered({canGoBack:true}),'sheet');
 assert.equal(clicked,1);widgets.sheet=null;
 widgets.layer={remove:()=>{clicked++}}; assert.equal(registered({canGoBack:true}),'overlay');
 assert.equal(clicked,2);widgets.layer=null;
 assert.equal(registered({canGoBack:true}),'navigate');assert.equal(back,1);
 assert.equal(registered({canGoBack:false}),'navigate');assert.equal(hash,'#/home');
 assert.equal(registered({canGoBack:false}),'minimize');assert.equal(minimize,1);
});
