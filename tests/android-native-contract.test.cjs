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
if(process.env.TABLOH_REQUIRE_NATIVE_BUNDLE==='1'&&!nativeReady)throw Error('Native bundle required; run npm run build:android:web');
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
 for(const f of ['sw.js','manifest.webmanifest','assets/pwa.js','version.json'])assert.equal(fs.existsSync(path.join(native,f)),false,'unexpected native SW asset '+f);
});

nativeTest('Android marker executes under script-src self and makes PWA install unavailable',()=>{
 const sandbox={window:{},document:{querySelector:()=>null},console,setTimeout:()=>0};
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

nativeTest('compact Android Garage keeps all generated colors and never changes web previews',()=>{
 const folder='assets/garaj/preview-data',original='assets/garaj/previews';
 const manifest=JSON.parse(read(native,folder+'/manifest.json'));
 const names=Object.keys(manifest).sort();
 assert.equal(names.length,96);
 assert.deepEqual(names,fs.readdirSync(path.join(web,original)).sort());
 assert.equal(fs.existsSync(path.join(web,folder)),false);
 assert.equal(fs.existsSync(path.join(native,original)),false);
 for(const [file,entry] of Object.entries(manifest)){
  assert.equal(hash(path.join(web,original,file)),entry.sourceSha);
  assert.equal(hash(path.join(native,folder,file)),entry.encodedSha);
  assert.equal(fs.statSync(path.join(native,folder,file)).size,entry.bytes);
 }
 assert.match(read(native,'index.html'),/assets\/garaj\/compact-preview\.js/);
 assert.match(read(native,'cockpit/index.html'),/assets\/garaj\/compact-preview\.js/);
 assert.doesNotMatch(read(web,'index.html'),/compact-preview/);
});
nativeTest('web notifications are guarded and do not await an unregistered worker forever',()=>{
 const app=read(native,'assets/app.js');
 assert.match(app,/!window\.TablohNativeApp&&'Notification'in window/);
 assert.match(app,/navigator\.serviceWorker\.getRegistration\(\);if\(!reg\?\.active\)return false/);
 assert.doesNotMatch(app,/await navigator\.serviceWorker\.ready/);
 assert.match(app,/renderNativeGoogleButton/);assert.match(app,/Plugins\?\.TablohGoogle/);assert.match(read(root,'scripts/configure-android.cjs'),/registerPlugin\(TablohGooglePlugin\.class\)/);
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
 // 1.2.0 includes the reviewed Chat pairing and receipt form integrations.
 // Keep this finite cap close to the measured 434750-byte generated bundle.
 assert.ok(bytes('assets/app.js')<450*1024,'main JS exceeds 450KiB: '+bytes('assets/app.js'));
 assert.ok(bytes('assets/app.css')<320*1024,'main CSS grew beyond reasonable envelope');
 // Preserve the original core budget. Explicitly budget the newly bundled offline
 // GARAJ catalogs, brand art and color previews separately; do not waive size checks.
 // The browser trial is not supported on Android. Keep the existing size limits.
 const browserTrial=['cockpit/maplibre-trial.js','cockpit/maplibre-trial.css',
  ...['maplibre-gl-csp.js','maplibre-gl-csp-worker.js','maplibre-gl.css','LICENSE.txt'].map(file=>'assets/vendor/maplibre/'+file)];
 for(const file of browserTrial)assert.ok(!fs.existsSync(path.join(native,file)),'browser map trial packed in Android: '+file);
 assert.ok(!fs.existsSync(path.join(native,'assets/vendor/maplibre')),'browser MapLibre vendor directory packed in Android');
 // The immutable vehicle packs are read lazily by the Garage vehicle library.
 // Count only registered packs and the two explicit local optional 3D extras.
 const registry=/^window\.TablohIntake=(\{.*\});\s*$/s.exec(read(native,'assets/vehicle-intake.js'));
 assert.ok(registry,'expected a static vehicle registry');
 const fleet=JSON.parse(registry[1]).packs.map(p=>p.file);
 assert.equal(new Set(fleet).size,fleet.length);
 assert.ok(fleet.length>0&&fleet.every(f=>/^fleet\/[0-9a-f]{16}\.bin$/.test(f)));
 const garageExtras=new Set(['cockpit/mint-sedan.glb','cockpit/vehicle-three.mjs',...fleet.map(f=>'cockpit/'+f)]);
 for(const rel of garageExtras)assert.equal(hash(path.join(web,rel)),hash(path.join(native,rel)),'bundled vehicle library changed: '+rel);
 // A lazily opened diagnostic data file, not a boot asset. Keep a separate
 // narrow cap without changing the existing core or full payload ceilings.
 const reference='diagnostics/carmate-vehicle-reference.json';
 assert.equal(hash(path.join(web,reference)),hash(path.join(native,reference)),'offline CarMate reference missing or modified');
 // Local OCR and optional diagnostic/road datasets have their own narrow caps;
 // they are not part of the interactive shell and must not hide core growth.
 const totals={core:0,garaj:0,studio:0,reference:0,ocr:0,roads:0,codes:0};
 for(const x of fs.readdirSync(native,{recursive:true,withFileTypes:true}).filter(x=>x.isFile())){
  const pathname=path.join(x.parentPath||x.path,x.name);
  const rel=path.relative(native,pathname).split(path.sep).join('/');
  const ownedByGarage=garageExtras.has(rel)||rel.startsWith('assets/garaj/')||rel.startsWith('assets/garaj-pro/');
  totals[rel===reference?'reference':rel.startsWith('assets/vendor/receipt-ocr/')?'ocr':rel.startsWith('assets/offline-regions/')?'roads':rel==='diagnostics/codes.json'?'codes':rel.startsWith('design-studio/')?'studio':ownedByGarage?'garaj':'core']+=fs.statSync(pathname).size;
 }
 const parking=read(native,'trips/parking.html');
 assert.match(parking,/assets\/native-platform\.js/,'parking has the existing native bridge');
 assert.match(parking,/id="parkingEntries"/,'parking journal is packaged');
 assert.ok(totals.core<8*1024*1024,'native core assets exceed 8MiB: '+totals.core);
 assert.ok(totals.reference>0&&totals.reference<384*1024,'CarMate reference missing or exceeds 384KiB');
 assert.ok(totals.garaj>0&&totals.garaj<25*1024*1024,'offline GARAJ assets missing or exceed 25MiB: '+totals.garaj);
 assert.ok(totals.core+totals.garaj<33*1024*1024,'existing native assets exceed combined 33MiB budget');
 assert.ok(totals.studio>0&&totals.studio<3*1024*1024,'Studio missing or exceeds separate 3MiB budget: '+totals.studio);
 assert.ok(totals.core+totals.garaj+totals.studio+totals.reference<36*1024*1024,'integrated native payload exceeds 36MiB budget');
 assert.ok(totals.ocr>0&&totals.ocr<7*1024*1024,'local OCR missing or exceeds 7MiB: '+totals.ocr);
 assert.ok(totals.roads>0&&totals.roads<1152*1024,'optional road datasets missing or exceed 1152KiB: '+totals.roads);
 assert.ok(totals.codes>0&&totals.codes<600*1024,'diagnostic codes missing or exceed 600KiB: '+totals.codes);
 assert.ok(Object.values(totals).reduce((a,b)=>a+b,0)<45*1024*1024,'complete native payload exceeds 45MiB');
 for(const file of ['design-studio/index.html','design-studio/core.js','design-studio/appearance-integration.js','assets/appearance-runtime.js','design-studio/production-assets/manifest.json'])assert.ok(fs.existsSync(path.join(native,file)),file+' not packaged');
 console.log('Native payload bytes:',JSON.stringify(totals));
});


nativeTest('Android Back stays within hash navigation and protects transactions',()=>{
 let clicked=0,back=0,minimize=0,registered=null,hash='#/home',onHash=null;
 const widgets={};
 const doc={querySelector:selector=>{
  if(selector.includes('data-busy')||selector.includes('data-saving'))return widgets.busy||null;
  if(selector.includes('standby-tap-zone'))return widgets.standby||null;
  if(selector.includes('sheet-shade'))return widgets.sheet||null;
  if(selector.includes('notification-layer'))return widgets.layer||null;
  if(selector.includes('onboarding-v05'))return widgets.entry||null;
  return null;
 }};
 const location={get hash(){return hash},set hash(v){hash=v;if(onHash)onHash()}};
 const win={location,addEventListener:(event,callback)=>{if(event==='hashchange')onHash=callback},
  history:{back:()=>{back++}},Capacitor:{Plugins:{App:{
   addListener:(event,callback)=>{assert.equal(event,'backButton');registered=callback;return Promise.resolve()},
   minimizeApp:()=>{minimize++;return Promise.resolve()}
  }}}};
 const sandbox={window:win,document:doc,console,setTimeout:()=>0};
 vm.runInNewContext(read(native,'assets/native-platform.js'),sandbox);
 assert.equal(typeof registered,'function','missing hardware Back plugin registration');
 location.hash='#/settings';location.hash='#/settings/backup';
 widgets.busy={}; assert.equal(registered({canGoBack:true}),'busy');widgets.busy=null;
 widgets.sheet={click:()=>clicked++};assert.equal(registered({canGoBack:true}),'sheet');widgets.sheet=null;
 widgets.layer={remove:()=>clicked++};assert.equal(registered({canGoBack:true}),'overlay');widgets.layer=null;
 widgets.standby={click:()=>clicked++};assert.equal(registered({canGoBack:true}),'standby');widgets.standby=null;
 assert.equal(clicked,3);
 assert.equal(registered({canGoBack:true}),'navigate');assert.equal(hash,'#/settings');
 assert.equal(registered({canGoBack:true}),'navigate');assert.equal(hash,'#/home');
 assert.equal(back,0,'Android Back must not navigate browser history or external origins');
 assert.equal(registered({canGoBack:true}),'minimize');assert.equal(minimize,1);
});

nativeTest('Native backup share uses private cache and a verifiable chooser, not blob downloads',async()=>{
 let writes=[],shares=[],deletes=[],cleanups=[],registered;
 const fs={
  async readdir(){return {files:[]}},
  async writeFile(opts){writes.push(opts);return {uri:'file:///data/user/0/demo/cache/'+opts.path}},
  async stat(){return {size:1224}},
  async deleteFile(opts){deletes.push(opts)}
 };
 const share={async canShare(){return {value:true}},async share(opts){shares.push(opts)}};
 const win={location:{hash:'#/home'},
  Capacitor:{Plugins:{Filesystem:fs,Share:share,App:{addListener:()=>Promise.resolve()}}}};
 const sandbox={window:win,document:{querySelector:()=>null,documentElement:{lang:'ar'}},console,
  setTimeout:(fn,ms)=>{cleanups.push({fn,ms});return 1}};
 vm.runInNewContext(read(native,'assets/native-platform.js'),sandbox);
 const api=win.TablohPlatform;
 assert.equal(api.supports('nativeFileShare'),true);
 const filename='3al-tabloh-encrypted-2026-11-22.json';
 const result=await api.shareBackup('{"format":"3al-tabloh-encrypted"}',filename);
 assert.equal(result.chooserShown,true);
 assert.equal(writes.length,1);
 assert.equal(writes[0].directory,'CACHE');
 assert.equal(writes[0].encoding,'utf8');
 assert.match(writes[0].path,/^3al-tabloh-encrypted-2026-11-22-\d{13}-[a-z0-9]{6,20}\.json$/);
 assert.equal(shares.length,1);
 assert.equal(shares[0].files[0],'file:///data/user/0/demo/cache/'+writes[0].path);
 assert.equal(deletes.length,0,'must not delete while chooser app may still read');
 assert.ok(cleanups.some(x=>x.ms===15*60*1000));
 await assert.rejects(api.shareBackup('test','../../secrets.json'),/invalid-filename/);
 await assert.rejects(api.shareBackup('',filename),/invalid-size/);
 assert.equal(shares.length,1,'invalid data must never open native share chooser');
 const fail={...share,async share(){throw Error('chooser-denied')}};
 win.Capacitor.Plugins.Share=fail;
 await assert.rejects(api.shareBackup('{}',filename),/chooser-denied/);
 assert.equal(deletes.length,1,'a failed share must immediately clear private file');
});

nativeTest('Android backup is never marked saved merely because the chooser opened',()=>{
 const app=read(native,'assets/app.js');
 assert.match(app,/async function saveJsonBackup\(text,filename\)/);
 assert.match(app,/await window\.TablohPlatform\.shareBackup\(text,filename\)/);
 assert.match(app,/return false;\s*\/\/ A share chooser cannot prove/);
 assert.match(app,/async function exportEncryptedBackup\(\)/);
 assert.match(app,/await saveJsonBackup\(JSON\.stringify\(out\),filename\)/);
 const transfer=read(native,'transfer/transfer.js');
 const html=read(native,'transfer/index.html');
 assert.match(transfer,/await window\.TablohPlatform\.shareBackup\(text,filename\)/);
 assert.match(html,/\.\.\/assets\/native-platform\.js/);
 assert.doesNotMatch(read(web,'transfer/index.html'),/native-platform\.js/);
});

nativeTest('Egypt research directory is bundled and Android Back returns to the main app',()=>{
 const hosted=read(web,'egypt-market/index.html');
 const installed=read(native,'egypt-market/index.html');
 assert.match(installed,/\.\.\/assets\/native-platform\.js/);
 assert.doesNotMatch(hosted,/native-platform\.js/);
 assert.ok(fs.statSync(path.join(native,'assets/egypt-market-research-v1.json')).size>1000);
 let backHandler=null,destination='';
 const win={location:{pathname:'/egypt-market/',hash:'',replace:v=>{destination=v}},
  addEventListener:()=>{},Capacitor:{Plugins:{App:{
   addListener:(name,callback)=>{assert.equal(name,'backButton');backHandler=callback;return Promise.resolve()},
   minimizeApp:()=>{throw Error('Back should not minimize app')}
  }}}};
 vm.runInNewContext(read(native,'assets/native-platform.js'),{
   window:win,document:{querySelector:()=>null},console,setTimeout:()=>0
 });
 assert.equal(typeof backHandler,'function');
 assert.equal(backHandler({canGoBack:true}),'subpage');
 assert.equal(destination,'../index.html#/home');
});

nativeTest('isolated cockpit is bundled with native Back and no PWA source mutation',()=>{
 const webHtml=read(web,'cockpit/index.html');
 const androidHtml=read(native,'cockpit/index.html');
 assert.doesNotMatch(webHtml,/native-platform\.js/);
 assert.match(androidHtml,/src="\.\.\/assets\/native-platform\.js"/);
 assert.ok(fs.statSync(path.join(native,'cockpit/cockpit.js')).size>1000);
 let listener=null,destination='';
 const win={location:{pathname:'/cockpit/',hash:'',replace:v=>{destination=v}},
   addEventListener:()=>{},Capacitor:{Plugins:{App:{addListener:(name,callback)=>{listener=callback;return Promise.resolve()},
    minimizeApp:()=>{throw Error('Back should return to home')}}}}};
 vm.runInNewContext(read(native,'assets/native-platform.js'),{
  window:win,document:{querySelector:()=>null},console,setTimeout:()=>0
 });
 assert.equal(typeof listener,'function');
 assert.equal(listener({canGoBack:true}),'subpage');
 assert.equal(destination,'../index.html#/home');
});


nativeTest('Wi-Fi ELM327 plugin is in Android native assets and never writes a user record',()=>{
 const java=read(root,'src/native/android/TablohObdWifiPlugin.java');
 const injector=read(root,'scripts/inject-obd-wifi-native.cjs');
 const pkg=JSON.parse(read(root,'package.json'));
 assert.match(java,/@CapacitorPlugin\(name = "TablohObdWifi"\)/);
 assert.match(java,/NetworkCapabilities\.TRANSPORT_WIFI/);
 assert.match(java,/privateIpv4/);
 assert.match(java,/readPid\(PluginCall call\)/);
 assert.match(java,/allowedPid\(pid\)/);
 assert.match(java,/handleOnPause\(\)/);
 assert.match(java,/io\.shutdownNow\(\)/);
 assert.doesNotMatch(java,/ACTION_CALL|ACTION_DIAL|BluetoothAdapter|writeDtc|clearDtc|0400|MODE_04/);
 assert.match(java,/if\("04"\.equals\(command\)\)return false;/);
 assert.match(injector,/registerPlugin\(TablohObdWifiPlugin\.class\)/);
 assert.match(injector,/ACCESS_NETWORK_STATE/);
 assert.match(pkg.scripts['check:android:native'],/inject-obd-wifi-native/);
 const cockpit=read(native,'cockpit/index.html');
 assert.match(cockpit,/obd-wifi\.js\?v=1/);
 const decoderUrl=cockpit.match(/obd-pid-core\.js\?v=[0-9]+/)?.[0];
 assert.ok(decoderUrl&&read(root,'sw.js').includes(decoderUrl),'OBD decoder asset/cache versions match');
 const publicPage=read(web,'cockpit/index.html');
 assert.doesNotMatch(publicPage,/native-platform\.js/);
});

nativeTest('all standalone Android pages have a local Back bridge and no dangling packaged scripts/styles',()=>{
 const sections=['transfer','egypt-market','cockpit','diagnostics','roadside','trips','install','privacy','terms'];
 for(const name of sections){
  const html=read(native,name+'/index.html');
  assert.match(html,/\.\.\/assets\/native-platform\.js/);
  assert.doesNotMatch(html,/<script[^>]*src=["']\.\.\/assets\/pwa\.js/i,'hosted worker script remains in '+name);
  const assets=[...html.matchAll(/<(?:script|link)\b[^>]*(?:src|href)=["']([^"']+)["']/gi)].map(x=>x[1]);
  for(const url of assets){
   if(/^(?:https?:|data:|#)/i.test(url))continue;
   const resolved=new URL(url,'https://localhost/'+name+'/index.html');
   if(resolved.origin!=='https://localhost')continue;
   const file=path.resolve(native,'.'+decodeURIComponent(resolved.pathname));
   assert.ok(file.startsWith(native+path.sep),'local file path escapes bundle: '+url);
   assert.ok(fs.existsSync(file),name+' has missing packaged asset: '+url);
  }
 }
});


test('AutoHome standby wake and device locking remain local, narrow, and opt-in',()=>{
 const plugin=read(root,'src/native/android/TablohDrivePlugin.java');
 const launcher=read(root,'scripts/configure-drive-launcher.cjs');
 assert.match(launcher,/https:\/\/localhost\/cockpit\/index\.html\?mode=/);
 assert.match(plugin,/isAutoHomeScreen\(String url\)[\s\S]{0,330}getQueryParameter\("mode"\)/);
 assert.match(plugin,/standbyScreenRequested && isAutoHomeScreen\(url\)/);
 assert.match(plugin,/driveScreenRequested && isDriveScreen\(url\)/);
 assert.match(plugin,/onPageStarted\(WebView view\)[\s\S]{0,310}standbyScreenRequested = false/);
 assert.match(plugin,/handleOnPause\(\)[\s\S]{0,100}foreground = false;\s+standbyScreenRequested = false;\s+updateDriveScreen\(\)/);
 assert.match(plugin,/handleOnDestroy\(\)[\s\S]{0,135}standbyScreenRequested = false/);
 const lock=plugin.slice(plugin.indexOf('public void lockStandbyScreen'),plugin.indexOf('public void adjustMediaVolume'));
 assert.match(lock,/!foreground \|\| !standbyScreenRequested \|\| page == null \|\| !isAutoHomeScreen/);
 assert.match(lock,/FEATURE_AUTOMOTIVE[\s\S]{0,95}FEATURE_DEVICE_ADMIN/);
 assert.match(lock,/if \(requestPermission\)[\s\S]*?ACTION_ADD_DEVICE_ADMIN[\s\S]*?"permission_requested"\);return;[\s\S]*?"permission_required"\);return;[\s\S]*?lockNow\(\)/);
 assert.equal([...lock.matchAll(/policy\.lockNow\(\)/g)].length,1);
 assert.match(launcher,/StandbyLockAdmin[\s\S]{0,650}android.permission.BIND_DEVICE_ADMIN/);
 assert.deepEqual([...launcher.matchAll(/<uses-policies>(.*?)<\/uses-policies>/g)].map(m=>m[1]),['<force-lock />']);
});

nativeTest('Android Back closes the Studio dialog before returning to its originating surface',()=>{let handler=null,dialog=true,closed=0,returned=0;const win={location:{pathname:'/design-studio/index.html',hash:'',replace:()=>{throw Error('unexpected fallback')}},addEventListener:()=>{},Capacitor:{Plugins:{App:{addListener:(name,callback)=>{handler=callback;return Promise.resolve()},minimizeApp:()=>{throw Error('must not minimize')}}}}};const doc={querySelector:s=>s.includes('#expanded-preview')&&dialog?{click(){closed++;dialog=false}}:s==='#studio-back'?{click(){returned++}}:null};vm.runInNewContext(read(native,'assets/native-platform.js'),{window:win,document:doc,console,setTimeout:()=>0});assert.equal(handler({canGoBack:true}),'studio-dialog');assert.equal(closed,1);assert.equal(handler({canGoBack:true}),'studio-return');assert.equal(returned,1)});
