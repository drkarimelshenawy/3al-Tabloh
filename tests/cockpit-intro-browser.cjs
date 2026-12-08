'use strict';
// Exact cockpit entry QA. Runs against the intended native web asset bundle if present.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const dist=path.resolve(process.env.TABLOH_COCKPIT_ROOT||path.join(__dirname,fs.existsSync(path.join(__dirname,'../dist-android/cockpit/index.html'))?'../dist-android':'..'));
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
(async()=>{
 const server=http.createServer((req,res)=>{
  const filename=path.resolve(dist,'.'+new URL(req.url,'http://localhost').pathname);
  if(!filename.startsWith(dist+path.sep)){res.writeHead(404).end();return}
  fs.readFile(filename,(err,data)=>res.writeHead(err?404:200,{'Content-Type':types[path.extname(filename)]||'application/octet-stream'}).end(err?'Not found':data));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try {
  browser=await chromium.launch({headless:true,executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  const base='http://127.0.0.1:'+server.address().port+'/cockpit/index.html?mode=';
  for(const [mode,selector] of [['drive','.tabloh-drive-needle'],['autohome','.tabloh-home-boot-core']]){
   const page=await browser.newPage({viewport:{width:1024,height:350},serviceWorkers:'block'});
   await page.addInitScript(()=>document.addEventListener('tabloh-startup-complete',()=>{globalThis.introFinished=(globalThis.introFinished||0)+1}));
   await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:')?r.continue():r.abort());
   await page.goto(base+mode,{waitUntil:'domcontentloaded'});
   const overlay=page.locator('#tabloh-startup[data-kind='+mode+'].is-playing');
   const piece=overlay.locator(selector);
   await piece.waitFor({state:'attached',timeout:1500});
   if(mode==='drive'){
    assert.equal(await overlay.locator('.tabloh-startup-photo, img').count(),0,'startup must not wait for a photo');
    assert.equal(await overlay.locator('.tabloh-drive-wordmark').textContent(),'Drive Mode');
    assert.equal(await overlay.locator('.tabloh-drive-ticks path').count(),33);
    const art=await overlay.locator('.tabloh-drive-boot').boundingBox();
    assert.ok(art&&art.width>=400&&art.height>=150,'dashboard icon CSS must not shrink the instrument');
   }
   const before=await piece.evaluate(n=>getComputedStyle(n).transform);
   await page.waitForFunction(({selector,before})=>{const el=document.querySelector('#tabloh-startup '+selector);return el&&getComputedStyle(el).transform!==before},{selector,before},{timeout:1300});
   if(mode==='drive'){
    await page.waitForFunction(()=>{const route=document.querySelector('.tabloh-drive-route');return route&&parseFloat(getComputedStyle(route).strokeDashoffset)<14;},null,{timeout:1250});
   }
   await page.waitForFunction(()=>window.introFinished===1,null,{timeout:3500});
   assert.equal(await page.locator('#tabloh-startup').count(),0);
   assert.equal(await page.locator('body').getAttribute('data-runtime'),mode);
   await page.emulateMedia({reducedMotion:'reduce'});
   await page.goto(base+mode,{waitUntil:'domcontentloaded'});
   assert.equal(await page.locator('#tabloh-startup').count(),0);
   assert.equal(await page.locator('body').getAttribute('data-runtime'),mode);
   await page.close();
  }
  const setup=await browser.newPage({viewport:{width:1024,height:350},serviceWorkers:'block'});
  await setup.addInitScript(()=>{
   window.permissionCalls=0;
   const bridge={status:async()=>({isDefault:false}),shortcutSetupStatus:async()=>({pinSupported:true,notificationsAllowed:false}),
    pinCockpitShortcut:async()=>({requested:true}),requestLauncherRole:async()=>{window.permissionCalls++;return {}},
    requestLauncherNotifications:async()=>{window.permissionCalls++;return {}},openHomeSettings:async()=>({})};
   window.Capacitor={isNativePlatform:()=>true,getPlatform:()=> 'android',isPluginAvailable:()=>false,Plugins:{TablohDrive:bridge}};
  });
  await setup.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:')?r.continue():r.abort());
  await setup.goto(base+'autohome',{waitUntil:'domcontentloaded'});
  await setup.locator('#tabloh-startup.is-playing').waitFor({state:'attached'});
  assert.equal(await setup.locator('#tablohAutoHomeSetup[open]').count(),0);
  const offer=setup.locator('#tablohCockpitGuide[open]');await offer.waitFor({timeout:5000});
  assert.equal(await setup.locator('#tabloh-startup').count(),0);
  assert.equal(await setup.locator('#tablohAutoHomeSetup[open]').count(),0,'no duplicate legacy setup');
  assert.equal(await setup.evaluate(()=>window.permissionCalls),0);
  await offer.locator('.cockpit-guide-skip-all').click();
  assert.equal(await setup.evaluate(()=>localStorage.getItem('3al-tabloh:cockpit:guide:v1:autohome')),'done');
  await setup.reload({waitUntil:'domcontentloaded'});
  await setup.waitForFunction(()=>document.documentElement.dataset.cockpitIntro==='done');
  assert.equal(await offer.count(),0);
  assert.equal(await setup.locator('#tablohAutoHomeSetup[open]').count(),0);
  await setup.close();
  console.log('PASS Drive instrument sweep and route draw, AutoHome startup, once-only completion, and reduced-motion bypass');
 } finally {await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
