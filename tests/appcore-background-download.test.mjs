import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {verifiedReleaseDownloadStatus} from '../assets/appcore-release.mjs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const markup=read('src/app/06-install-and-settings.part').split('let appCoreUpdateTask=null;')[1].split('const DRIVER_STORE=')[0];
const bytes=1048576,release={code:1000909,version:'1.0.9.9',size:86*bytes,revision:7,sha256:'b'.repeat(64)};
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function harness(native=null){
 let elements={},progress,finish,calls=0,installs=0;
 const document={documentElement:{lang:'en'},getElementById:key=>elements[key]};
 const api={check:async()=>release,downloadStatus:async()=>native,download:async(r,fn)=>{
  assert.equal(r,release);calls++;progress=fn;await new Promise(ok=>finish=ok);
 },install:async r=>{assert.equal(r,release);installs++;return 'installer_opened'}};
 const closeSheet=()=>{Object.values(elements).forEach(e=>e.isConnected=false);elements={}};
 const context={document,window:{TablohNativeApp:true,TablohAppCoreUpdate:api},bottomSheet:(_t,html)=>{
  elements=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(([,id])=>[id,{isConnected:true,hidden:false,dataset:{},toggleAttribute(){},removeAttribute(){},closest:()=>({classList:{add(){}}})}]));
 },closeSheet,drawerIcon:()=>'',T:(_ar,en)=>en,esc:String,APP_VERSION:'1.0.9.8',
 setTimeout:fn=>{const h=setTimeout(fn,0);h.unref();return h}};
 runInNewContext('let appCoreUpdateTask=null;'+markup,context);
 return {show:()=>context.openAppCoreUpdate(release),closeSheet,e:id=>elements[id],finish:()=>finish(),progress:(n,t)=>progress(n,t),calls:()=>calls,installs:()=>installs,setNative:value=>{native=value}};
}

test('close/reopen keeps one transfer, shows real bytes, and never installs automatically',async()=>{
 const x=harness();x.show();await flush();
 assert.equal(x.e('updateBytes').textContent,'Download size: 86 MiB');
 x.e('updateAction').onclick();
 x.progress(65*bytes,86*bytes);
 assert.equal(x.e('updatePercent').textContent,'75%');
 assert.equal(x.e('updateBytes').textContent,'65 MiB of 86 MiB');
 assert.equal(x.e('updateLater').textContent,'Continue in background');
 x.e('updateLater').onclick();
 assert.equal(x.e('settingsUpdate'),undefined);
 x.progress(86*bytes,86*bytes);
 x.show();await flush();
 assert.equal(x.e('updatePercent').textContent,'100%');
 assert.equal(x.e('settingsUpdate').dataset.state,'verifying');
 assert.equal(x.e('updateAction').hidden,true);
 assert.equal(x.calls(),1);assert.equal(x.installs(),0);
 x.finish();await flush();await new Promise(resolve=>setTimeout(resolve,15));
 assert.equal(x.e('updateAction').textContent,'Install update');
 assert.equal(x.installs(),0);
 await x.e('updateAction').onclick();
 assert.equal(x.installs(),1);
});

test('recreated WebView attaches to native snapshot without starting a duplicate fetch',async()=>{
 const x=harness({status:'downloading',downloaded:31*bytes,total:86*bytes});x.show();await flush();
 assert.equal(x.e('settingsUpdate').dataset.state,'downloading');
 assert.equal(x.e('updateBytes').textContent,'31 MiB of 86 MiB');
 assert.equal(x.calls(),0);
 x.setNative({status:'ready',downloaded:86*bytes,total:86*bytes});
 await new Promise(resolve=>setTimeout(resolve,15));
 assert.equal(x.e('updateAction').textContent,'Install update');assert.equal(x.installs(),0);x.closeSheet();
});

test('bridge rejects snapshots with wrong identity, invalid progress, or false ready state',async()=>{
 const previous=globalThis.Capacitor;
 let value={status:'waiting',downloaded:12,total:release.size,sha256:release.sha256};
 globalThis.Capacitor={Plugins:{TablohAppCore:{verifiedUpdateDownloadStatus:async request=>{
  assert.deepEqual(request,{sha256:release.sha256,code:release.code,size:release.size,revision:release.revision});return value;
 }}}};
 try{
  assert.deepEqual(await verifiedReleaseDownloadStatus(release),value);
  value={...value,status:'ready'};assert.equal(await verifiedReleaseDownloadStatus(release),null);
  value={...value,status:'waiting',sha256:'wrong'};assert.equal(await verifiedReleaseDownloadStatus(release),null);
 }finally{globalThis.Capacitor=previous}
});

test('Android wires a private data-sync foreground service and requires original trust checks',()=>{
 const wiring=read('scripts/configure-android.cjs'),service=read('src/native/android/AppCoreUpdateDownloadService.java'),plugin=read('src/native/android/TablohAppCorePlugin.java');
 assert.match(wiring,/FOREGROUND_SERVICE_DATA_SYNC/);
 assert.match(wiring,/android:exported="false" android:foregroundServiceType="dataSync"/);
 assert.match(service,/ContextCompat.startForegroundService/);assert.match(service,/startForeground\(NOTIFICATION,notification\)/);
 assert.match(service,/onTimeout\(int startId,int fgsType\)/);
 assert.match(plugin,/requirePublishedUpdate[\s\S]+APK identity verification failed[\s\S]+requirePublishedUpdate[\s\S]+putString\("verified"/);
 assert.match(plugin,/AppCoreUpdateDownloadService.finish\(context,lease\)/);
 assert.doesNotMatch(service,/Intent.ACTION_VIEW|PackageInstaller/);
});
