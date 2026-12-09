'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const { chromium }=require('playwright');
const pkg='com.altabloh.app', main=pkg+'/.MainActivity', preview=pkg+'/.TablohNativeMapActivity';
const evidence=process.argv[2]||'benchmark-evidence';
const apk='android/app/build/outputs/apk/debug/app-debug.apk';
const adb=(...args)=>execFileSync('adb',args,{timeout:args[0]==='install'?180000:12000,encoding:'utf8'}).trim();
let checkpoint='start';
function mark(label){checkpoint=label;console.log('[installed-ui] '+label)}
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function waitFor(label,probe,ms=45000){
 const deadline=Date.now()+ms; let last;
 while(Date.now()<deadline){
  try{const result=await probe();if(result)return result}catch(error){last=error}
  await delay(500);
 }
 throw Error(label+(last?' · '+last.message:''));
}
function isForeground(component){
 return adb('shell','dumpsys','activity','activities').split('\n')
  .some(line=>/topResumedActivity|mResumedActivity/.test(line)&&line.includes(component));
}
function network(enabled){
 adb('shell','svc','wifi',enabled?'enable':'disable');
 adb('shell','svc','data',enabled?'enable':'disable');
}
function log(){return adb('logcat','-d','-s','TablohNativeMapPreview:I','*:S')}
function saveScreen(name){
 fs.writeFileSync(path.join(evidence,name+'.png'),execFileSync('adb',['exec-out','screencap','-p'],{timeout:20000}));
}
const names={
 choose:/^(Choose on map|اختيار من الخريطة)$/,
 search:/^(Search destination|بحث عن الوجهة)$/,
 route:/^(Preview route|معاينة المسار)$/,
 preview:/^(Try native map view|تجربة عرض الخريطة الأصلي)$/,
 integrated:/^(Use Android map for navigation|تشغيل خريطة أندرويد للملاحة)$/,
 settings:/^(Navigation and map settings|إعدادات الملاحة والخريطة)$/
};
const center={lat:30.0444,lon:31.2357}, destination='30.047,31.24';
async function snapshot(page){
 return page.evaluate(()=>{
  const map=window.__nativeQaLeaflet;
  if(!map)return null;
  let points=[];
  map.eachLayer(layer=>{
   if(layer instanceof window.L.Polyline&&!(layer instanceof window.L.Polygon)){
    points.push(layer.getLatLngs().map(p=>[p.lat,p.lng]));
   }
  });
  const point=map.getCenter();
  return {lat:point.lat,lon:point.lng,zoom:map.getZoom(),points,
   destination:document.querySelector('#navDestination').value,
   open:document.querySelector('#navigationPanel').open};
 });
}
async function connectToCockpit(mode){
 const cockpitUrl='cockpit/index.html?mode='+mode;
 const socket=await waitFor(mode+' app WebView DevTools socket',()=>{
  const pid=adb('shell','pidof','-s',pkg);
  if(!/^\d+$/.test(pid))return false;
  const name='webview_devtools_remote_'+pid;
  return adb('shell','cat','/proc/net/unix').split('\n').some(line=>line.trim().endsWith('@'+name))&&name;
 },45000);
 const port=adb('forward','tcp:0','localabstract:'+socket);
 let browser;
 async function close(){
  try{await browser?.close()}finally{try{adb('forward','--remove','tcp:'+port)}catch{}}
 }
 try{
  await waitFor(mode+' cockpit DevTools target',async()=>{
   const response=await fetch('http://127.0.0.1:'+port+'/json/list',{signal:AbortSignal.timeout(3000)});
   return (await response.json()).some(target=>target.type==='page'&&target.url.includes(cockpitUrl));
  });
  // Android WebView does not implement Playwright's browser-context download overrides.
  browser=await chromium.connectOverCDP('ws://127.0.0.1:'+port+'/devtools/browser',{noDefaults:true,timeout:15000});
  const page=await waitFor(mode+' cockpit page',()=>browser.contexts().flatMap(context=>context.pages())
   .find(candidate=>candidate.url().includes(cockpitUrl)));
  page.setDefaultTimeout(15000);
  page.on('dialog',dialog=>dialog.accept().catch(()=>{}));
  return {page,close};
 }catch(error){
  await close().catch(()=>{});
  throw error;
 }
}
async function runMode(mode,integrated){
 const action=pkg+'.action.OPEN_'+(mode==='drive'?'DRIVE':'AUTOHOME');
 mark(mode+' launch');
 adb('shell','am','force-stop',pkg);
 adb('shell','am','start','-a',action,'-n',main);
 mark(mode+' attach WebView');
 const {page,close}=await connectToCockpit(mode);
 try{
  await exercise(page,mode,integrated);
 }catch(error){
  console.error('[installed-ui] active cockpit',await page.evaluate(()=>({
   url:location.pathname, visibility:document.visibilityState,
   cockpitHidden:document.getElementById('cockpit')?.hidden,
   guideOpen:document.getElementById('tablohCockpitGuide')?.open,
   panelOpen:document.getElementById('navigationPanel')?.open,
   intro:document.documentElement.dataset.cockpitIntro,
   visibleButtons:Array.from(document.querySelectorAll('button[data-auto-action="navigation"]')).filter(b=>b.getClientRects().length).length
  })).catch(()=>null));
  try{saveScreen(mode+'-'+(integrated?'guidance':'preview')+'-before-detach')}catch{}
  throw error;
 }finally{await close()}
}

async function setFixtureFix(page){
 await page.evaluate(c=>document.dispatchEvent(new CustomEvent('tabloh-open-navigation-map',{detail:{
  center:[c.lat,c.lon],zoom:14,fix:{...c,accuracy:10,timestamp:Date.now(),heading:null}
 }})),center);
}

async function openNavigationControls(page,mode){
 const navButton='.auto-dock button[data-auto-action="navigation"]:visible';
 const skip=page.locator('#tablohCockpitGuide[open] .cockpit-guide-skip-all');
 const launcher=page.locator(navButton);
 // Use the real first-run and navigation buttons, not a localStorage shortcut
 // or the legacy hidden summary. The initial DOM can exist beneath the intro.
 await waitFor(mode+' visible cockpit navigation entry',async()=>{
  if(await skip.isVisible()){
   mark(mode+' dismiss first-run guide');
   await skip.click({timeout:5000});
  }
  return page.evaluate(()=>{
   const d=document, cockpit=d.getElementById('cockpit'), guide=d.getElementById('tablohCockpitGuide');
   return d.visibilityState==='visible' && !!cockpit && !cockpit.hidden &&
    !d.getElementById('tabloh-startup') && d.documentElement.dataset.cockpitIntro!=='playing' &&
    !guide?.open && !!d.getElementById('navigationPanel');
  }).then(async ready=>ready&&await launcher.count()===1&&await launcher.isVisible());
 },60000);
 await launcher.click();
 await page.waitForFunction(()=>document.getElementById('navigationPanel')?.open,null,{polling:200,timeout:12000});
}
async function exercise(page,mode,integrated){
 mark(mode+' open map controls');
 const panel=page.locator('#navigationPanel');
 try{
  await page.waitForFunction(()=>document.readyState!=='loading'&&!!document.getElementById('navigationPanel'),null,{polling:200,timeout:30000});
 }catch(error){
  console.error(await page.evaluate(()=>({url:location.href,title:document.title,ready:document.readyState,
   body:document.body?.innerText.slice(0,200),visibility:document.visibilityState})).catch(()=>null));
  throw error;
 }
 // Fixture for the route service only: the UI and native plugin are not mocked.
 await page.route(/https:\/\/router\.project-osrm\.org\/route\/v1\/driving\//,async route=>{
  const [from,to]=new URL(route.request().url()).pathname.split('/').at(-1).split(';').map(x=>x.split(',').map(Number));
  await route.fulfill({status:200,headers:{'access-control-allow-origin':'*'},json:{code:'Ok',routes:[{
   distance:800,duration:110,geometry:{type:'LineString',coordinates:[from,[from[0]+0.001,from[1]],to]},
   legs:[{steps:[{distance:800,name:'QA road',maneuver:{type:'depart',location:from}},
    {distance:0,name:'QA destination',maneuver:{type:'arrive',location:to}}]}]
  }]}});
 });
 await page.evaluate(()=>{
  window.__nativeQaLeafletMounts=0;
  window.L.Map.addInitHook(function(){
   if(this.getContainer().classList.contains('tabloh-map')){
    window.__nativeQaLeaflet=this;
    window.__nativeQaLeafletMounts++;
   }
  });
 });
 if(!await page.evaluate(()=>document.getElementById('navigationPanel')?.open))await openNavigationControls(page,mode);
 const options=panel.locator('#navSettings');
 if(integrated){
  if(!await options.evaluate(el=>el.open))await options.getByText(names.settings,{exact:true}).click();
  await options.getByRole('button',{name:names.integrated}).click();
  await options.getByText(names.settings,{exact:true}).click();
 }else{
  const choose=panel.getByRole('button',{name:names.choose});
  if(await choose.isVisible())await choose.click();
 }
 // Inject a stationary Cairo fix through the existing map hand-off, with no simulator in the shipped app.
 await setFixtureFix(page);
 await panel.locator('.tabloh-map').waitFor();
 const destinationToggle=panel.locator('.tabloh-map-destination');
 if(await destinationToggle.isVisible()&&await destinationToggle.getAttribute('aria-expanded')==='false')await destinationToggle.click();
 mark(mode+' set destination and preview route');
 await panel.locator('#navDestination').fill(destination);
 await panel.getByRole('button',{name:names.search}).click();
 await panel.getByRole('button',{name:names.route}).click();
 if(integrated){
  mark(mode+' confirm native route and guidance');
  await waitFor(mode+' integrated MapLibre render',()=>adb('logcat','-d','-s','TablohNavigationMap:I','*:S').includes('first_full_render'));
  await panel.locator('.tabloh-nav-guidance[data-mode="preview"]').waitFor();
  await setFixtureFix(page);
  const quick=panel.locator('.tabloh-map-route-action');
  await quick.click();
  await panel.locator('.tabloh-nav-guidance[data-mode="live"]').waitFor();
  assert.equal(await page.evaluate(()=>window.__nativeQaLeafletMounts),0,mode+' integrated map creates no Leaflet instance for the panel');
  saveScreen(mode+'-native-guidance');
  await panel.locator('.tabloh-map-back').click();
  await panel.waitFor({state:'attached'});
  assert.equal(await panel.evaluate(el=>el.open),false);
  assert.ok(isForeground(main),mode+' integrated renderer stays in MainActivity');
  return;
 }
 await waitFor(mode+' legacy route geometry',async()=>{const v=await snapshot(page);return v?.points.length>0&&v});
 // The settings foldout is deliberately hidden in the full-screen map.
 await panel.locator('.tabloh-map-back').click();
 await openNavigationControls(page,mode);
 if(!await options.evaluate(el=>el.open))await options.getByText(names.settings,{exact:true}).click();
 const experiment=options.getByRole('button',{name:names.preview});
 await experiment.waitFor({state:'visible'});
 const before=await snapshot(page);
 assert.ok(before?.points.length>0,mode+' route preview must be visible before opening native map');
 adb('logcat','-c');
 mark(mode+' tap native preview');
 await experiment.click();
 await waitFor(mode+' native activity foreground',()=>isForeground(preview));
 await waitFor(mode+' native map fully rendered',()=>log().includes('first_full_render'));
 assert.ok(log().includes('camera_handoff=ok'),mode+' native camera must apply the supplied viewport');
 saveScreen(mode+'-native-preview');
 if(mode==='autohome')network(false);
 mark(mode+' Android Back and route comparison');
 adb('shell','input','keyevent','4');
 await waitFor(mode+' returned to Android MainActivity',()=>isForeground(main));
 await page.waitForFunction(()=>!document.hidden);
 const after=await snapshot(page);
 assert.ok(after&&after.open,mode+' returns to the previous map');
 assert.equal(after.destination,before.destination,mode+' destination');
 assert.deepEqual(after.points,before.points,mode+' route geometry');
 assert.equal(after.zoom,before.zoom,mode+' zoom');
 assert.ok(Math.abs(after.lat-before.lat)<0.00015&&Math.abs(after.lon-before.lon)<0.00015,mode+' center');
 saveScreen(mode+'-legacy-after-back');
 if(mode==='autohome'){
  mark(mode+' check offline fallback');
  await page.waitForFunction(()=>navigator.onLine===false,null,{timeout:30000});
  await experiment.click();
  await panel.getByText(/The experimental Android map requires internet|عرض أندرويد التجريبي يحتاج الإنترنت/).waitFor();
  assert.ok(isForeground(main),'offline keeps the existing app in front');
  assert.deepEqual((await snapshot(page)).points,before.points,'offline preserves legacy route');
  saveScreen('autohome-offline-fallback');
 }
 console.log('PASS '+mode+' native renderer, hardware Back, viewport and route'+(mode==='autohome'?', and offline fallback':''));
}

(async()=>{
 fs.mkdirSync(evidence,{recursive:true});
 const heartbeat=setInterval(()=>console.log('[installed-ui] waiting at '+checkpoint),15000);
 heartbeat.unref();
 assert.match(adb('shell','getprop','ro.kernel.qemu'),/^1$/,'run only on the QA Android emulator');
 adb('install','-r','-g',apk);
 adb('shell','settings','put','system','user_rotation','0');
 adb('shell','settings','put','secure','immersive_mode_confirmations','confirmed');
 adb('shell','input','keyevent','82');
 adb('shell','wm','size','720x1280');
 adb('shell','wm','density','280');

 try{
  const results={},errors=[];
  for(const mode of ['drive','autohome']){
   for(const integrated of [false,true]){
    const name=mode+'-'+(integrated?'guidance':'preview');
    try{
     network(true);
     adb('logcat','-c');
     await runMode(mode,integrated);
     results[name]='passed';
    }catch(error){
     results[name]='failed';
     errors.push(checkpoint+' · '+error.message);
     console.error('[installed-ui]',name,error);
     try{saveScreen(name+'-failure')}catch{}
    }
   }
  }
  fs.writeFileSync(path.join(evidence,'installed-ui-result.json'),JSON.stringify({
   drive:results['drive-preview'],
   autohome:results['autohome-preview'],
   integrated:results['drive-guidance']==='passed'&&results['autohome-guidance']==='passed'?'passed':'failed',
   cases:results
  }));
  if(errors.length)throw Error(errors.join('\n'));
 }catch(error){
  const diagnostic=checkpoint+'\n'+error.stack+'\n';
  console.error(diagnostic);
  fs.writeFileSync(path.join(evidence,'integrated-qa-error.txt'),diagnostic);
  try{
   console.error(adb('devices','-l'));
   console.error(adb('shell','pidof',pkg));
   console.error(adb('shell','dumpsys','activity','activities').split('\n').filter(line=>/topResumedActivity|mResumedActivity/.test(line)).join('\n'));
  }catch(info){console.error(info.message)}
  try{saveScreen('integrated-qa-failure')}catch(capture){console.error('Screenshot unavailable: '+capture.message)}
  try{fs.writeFileSync(path.join(evidence,'integrated-qa-log.txt'),adb('logcat','-d','-s','TablohNativeMapPreview:I','TablohNavigationMap:I','Capacitor/Console:W','AndroidRuntime:E','*:S'))}catch(capture){console.error('Logcat unavailable: '+capture.message)}
  throw error;
 }finally{
  try{network(true)}catch(error){console.error('Could not restore emulator network: '+error.message)}
 }
})().catch(error=>{console.error(error);process.exit(1)});
