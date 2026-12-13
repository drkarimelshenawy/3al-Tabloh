'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||path.join(__dirname,'../dist-android'));
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!file.startsWith(root+path.sep))return res.writeHead(404).end();
 fs.readFile(file,(error,data)=>res.writeHead(error?404:200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(data));
});
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64');

async function context(browser){
 const ctx=await browser.newContext({viewport:{width:800,height:480},reducedMotion:'reduce',serviceWorkers:'block',userAgent:'Mozilla/5.0 3al-Tabloh (+https://github.com/drkarimelshenawy/3al-Tabloh)'});
 await ctx.addInitScript(()=>{
  localStorage.setItem('3at-lang','en');
  localStorage.setItem('3al-tabloh:online-map-consent:v2','accepted');
  localStorage.setItem('3al-tabloh:cockpit-live-map:v1','yes');
  window.navQA={watches:0,clears:0,fix:null};
  window.Capacitor={
   isNativePlatform:()=>true,getPlatform:()=> 'android',
   Plugins:{Geolocation:{
    checkPermissions:async()=>({location:'granted'}),requestPermissions:async()=>({location:'granted'}),
    watchPosition:async(_options,callback)=>{window.navQA.fix=callback;return String(++window.navQA.watches)},
    clearWatch:async()=>{window.navQA.clears++}
   }}
  };
 });
 return ctx;
}
const launch=page=>page.goto('http://127.0.0.1:'+server.address().port+'/cockpit/index.html?mode=drive');
async function reportTileFailure(browser){
 const ctx=await context(browser);
 try{
  const page=await ctx.newPage();let fail=true;
  const observations=[];
  page.on('response',response=>{if(response.url().startsWith('https://tile.openstreetmap.org/'))observations.push(response.status())});
  await page.route('https://tile.openstreetmap.org/**',r=>fail?r.fulfill({status:503,body:'unavailable'}):r.fulfill({status:200,contentType:'image/png',body:png}));
  await launch(page);
  await page.locator('.auto-stage').waitFor();
  const failedTile=page.waitForResponse(r=>r.url().startsWith('https://tile.openstreetmap.org/')&&r.status()===503);
  await page.evaluate(()=>document.dispatchEvent(new CustomEvent('tabloh-open-navigation-map')));
  await failedTile;
  const map=page.locator('#navigationPanel .tabloh-map');
  const notice=map.locator('.tabloh-map-tile-status');
  await notice.waitFor({timeout:3500});
  assert.match(await notice.textContent(),/Map tiles failed/);
  assert.ok((await map.boundingBox()).width>600);
  await page.evaluate(()=>{window.mapBeforeNetworkRecovery=document.querySelector('#navigationPanel .tabloh-map');Object.defineProperty(navigator,'onLine',{configurable:true,value:false});window.dispatchEvent(new Event('offline'));});
  assert.match(await notice.textContent(),/offline/);
  fail=false;
  await page.evaluate(()=>{Object.defineProperty(navigator,'onLine',{value:true});window.dispatchEvent(new Event('online'));});
  await map.locator('.leaflet-tile-loaded').first().waitFor({timeout:6000});
  await notice.waitFor({state:'hidden',timeout:3000});
  assert.equal(await page.evaluate(()=>window.mapBeforeNetworkRecovery===document.querySelector('#navigationPanel .tabloh-map')),true);
  assert.ok(observations.includes(503)&&observations.includes(200));
  console.log('PASS Leaflet tile HTTP 503 → visible failure state → HTTP 200 with original map instance');
 }finally{await ctx.close()}
}
async function retainMapAfterLoss(browser,mode){
 const ctx=await context(browser);
 try{
  const page=await ctx.newPage();
  await page.route('https://tile.openstreetmap.org/**',r=>r.fulfill({status:200,contentType:'image/png',body:png}));
  await page.goto('http://127.0.0.1:'+server.address().port+'/cockpit/index.html?mode='+mode);
  await page.locator('.auto-stage').waitFor();
  if(mode==='drive'){
   const skip=page.locator('.cockpit-guide-skip-all');if(await skip.isVisible())await skip.click();
   await page.locator('[data-nav-live-toggle]').click();
  }
  await page.waitForFunction(()=>typeof window.navQA.fix==='function');
  await page.evaluate(()=>window.navQA.fix({timestamp:Date.now(),coords:{latitude:30.04,longitude:31.23,accuracy:10,speed:2,heading:50}}));
  const mini=page.locator('.cockpit-v4-map');
  await mini.waitFor({timeout:5000});
  await mini.locator('.leaflet-tile-loaded').first().waitFor();
  await page.evaluate(()=>{
   window.mapBeforeLocationLoss=document.querySelector('.cockpit-v4-map');
   document.querySelector('.nav-compass').dispatchEvent(new CustomEvent('tabloh-expand-live-map'));
  });
  await page.locator('#navigationPanel.tabloh-map-expanded .tabloh-map').waitFor();
  await page.evaluate(()=>window.navQA.fix(null,{code:'OS-PLUG-GLOC-0007'}));
  await page.locator('#navigationPanel .tabloh-map-back').click();
  await mini.waitFor({timeout:4000});
  await page.waitForFunction(()=>document.getElementById('liveMapHint')?.textContent.includes('Last known location'),{},{timeout:4000});
  assert.equal(await page.evaluate(()=>window.mapBeforeLocationLoss===document.querySelector('.cockpit-v4-map')),true);
  assert.equal(await page.evaluate(()=>window.navQA.watches),1);
  await page.evaluate(()=>window.navQA.fix({timestamp:Date.now(),coords:{latitude:30.0405,longitude:31.2305,accuracy:10,speed:3,heading:50}}));
  await page.waitForFunction(()=>!document.querySelector('.cockpit-v4-map').classList.contains('cockpit-v4-stale'));
  assert.equal(await page.evaluate(()=>window.mapBeforeLocationLoss===document.querySelector('.cockpit-v4-map')),true);
  console.log('PASS '+mode+' keeps compact Leaflet and last known location through big map transitions and GPS recovery');
 }finally{await ctx.close()}
}
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  const cases=await Promise.allSettled([reportTileFailure(browser),retainMapAfterLoss(browser,'drive'),retainMapAfterLoss(browser,'autohome')]);
  for(const result of cases)if(result.status==='rejected'){console.error(result.reason);process.exitCode=1}
 }finally{await browser?.close();server.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
