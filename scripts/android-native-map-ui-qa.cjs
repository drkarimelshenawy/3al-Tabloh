'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const { chromium }=require('playwright');
const pkg='com.altabloh.app', main=pkg+'/.MainActivity', preview=pkg+'/.TablohNativeMapActivity';
const evidence=process.argv[2]||'benchmark-evidence';
const apk='android/app/build/outputs/apk/debug/app-debug.apk';
const adb=(...args)=>execFileSync('adb',args,{timeout:35000,encoding:'utf8'}).trim();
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
async function connectCockpit(mode) {
 const socket = await waitFor(mode+' debug WebView socket', () => {
  const pid = adb('shell','pidof','-s',pkg);
  if (!/^\d+$/.test(pid)) return false;
  const name = 'webview_devtools_remote_'+pid;
  return adb('shell','cat','/proc/net/unix').split('\n')
   .some(line=>line.trim().endsWith('@'+name)) && name;
 },60000);
 const port = adb('forward','tcp:0','localabstract:'+socket);
 let browser;
 try {
  const endpoint='http://127.0.0.1:'+port;
  await waitFor(mode+' cockpit DevTools target',async()=>{
   const response=await fetch(endpoint+'/json/list',{signal:AbortSignal.timeout(3000)});
   const targets=await response.json();
   return targets.some(target=>target.type==='page'&&target.url.includes('cockpit/index.html?mode='+mode));
  });
  browser=await chromium.connectOverCDP('ws://127.0.0.1:'+port+'/devtools/browser',{timeout:20000,noDefaults:true});
  const page=await waitFor(mode+' cockpit page',()=>browser.contexts().flatMap(ctx=>ctx.pages())
   .find(candidate=>candidate.url().includes('cockpit/index.html?mode='+mode)));
  return {page,close:async()=>{try{await browser.close()}finally{adb('forward','--remove','tcp:'+port)}}};
 } catch(error) {
  try{await browser?.close()}finally{adb('forward','--remove','tcp:'+port)}
  throw error;
 }
}
async function runMode(mode){
 const action=pkg+'.action.OPEN_'+(mode==='drive'?'DRIVE':'AUTOHOME');
 mark(mode+' launch');
 adb('shell','am','force-stop',pkg);
 adb('shell','am','start','-W','-a',action,'-n',main);
 mark(mode+' find app WebView via adb');
 const session=await connectCockpit(mode);
 try { await exerciseMap(session.page,mode); } finally { await session.close(); }
}
async function exerciseMap(page,mode){
 page.setDefaultTimeout(18000);
 page.on('dialog',dialog=>dialog.accept().catch(()=>{}));
 mark(mode+' wait for cockpit URL');
 await page.waitForURL(new RegExp('cockpit/index\\.html\\?mode='+mode));
 mark(mode+' open map controls');
 const panel=page.locator('#navigationPanel');
 await panel.waitFor({state:'attached'});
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
  window.L.Map.addInitHook(function(){
   if(this.getContainer().classList.contains('tabloh-map'))window.__nativeQaLeaflet=this;
  });
 });
 if(!await panel.evaluate(el=>el.open)){
  const launcher=page.locator('.auto-dock [data-auto-action="navigation"]');
  if(await launcher.isVisible())await launcher.click();
  else await panel.locator(':scope > summary').click();
 }
 const choose=panel.getByRole('button',{name:names.choose});
 if(await choose.isVisible()) await choose.click();
 // Replay a stationary Cairo fix using the existing navigation hand-off.
 // Only the route inputs are synthetic; the preview below is opened via a real UI click.
 await page.evaluate(c=>document.dispatchEvent(new CustomEvent('tabloh-open-navigation-map',{detail:{
  center:[c.lat,c.lon],zoom:14,fix:{...c,accuracy:10,timestamp:Date.now(),heading:null}
 }})),center);
 await panel.locator('.tabloh-map').waitFor();
 const destinationToggle=panel.locator('.tabloh-map-destination');
 if(await destinationToggle.isVisible()&&await destinationToggle.getAttribute('aria-expanded')==='false')await destinationToggle.click();
 mark(mode+' set destination and preview route');
 await panel.locator('#navDestination').fill(destination);
 await panel.getByRole('button',{name:names.search}).click();
 await panel.getByRole('button',{name:names.route}).click();
 await waitFor(mode+' legacy route geometry',async()=>{const v=await snapshot(page);return v?.points.length>0&&v});
 const options=panel.locator('#navSettings');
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
 const watchdog=setInterval(()=>console.log('[installed-ui] waiting at '+checkpoint),15000);
 watchdog.unref();
 assert.match(adb('shell','getprop','ro.kernel.qemu'),/^1$/,'run only on the QA Android emulator');
 adb('install','-r','-g',apk);
 adb('shell','settings','put','system','user_rotation','0');
 adb('shell','input','keyevent','82');
 adb('shell','wm','size','720x1280');
 adb('shell','wm','density','280');
 try{
  for(const mode of ['drive','autohome'])await runMode(mode);
  fs.writeFileSync(path.join(evidence,'installed-ui-result.json'),JSON.stringify({drive:'passed',autohome:'passed'}));
 }catch(error){
  const diagnostic=checkpoint+'\n'+error.stack+'\n';
  console.error(diagnostic);
  fs.writeFileSync(path.join(evidence,'integrated-qa-error.txt'),diagnostic);
  try{console.error(adb('devices','-l'));console.error(adb('shell','pidof',pkg));console.error(adb('shell','dumpsys','activity','activities').split('\n').filter(line=>/topResumedActivity|mResumedActivity/.test(line)).join('\n'))}catch(info){console.error(info.message)}
  try{saveScreen('integrated-qa-failure')}catch(capture){console.error('Screenshot unavailable: '+capture.message)}
  try{fs.writeFileSync(path.join(evidence,'integrated-qa-log.txt'),adb('logcat','-d','-s','TablohNativeMapPreview:I','Capacitor/Console:W','AndroidRuntime:E','*:S'))}catch(capture){console.error('Logcat unavailable: '+capture.message)}
  throw error;
 }finally{
  try{network(true)}catch(error){console.error('Could not restore emulator network: '+error.message)}

 }
})().catch(error=>{console.error(error);process.exit(1)});
