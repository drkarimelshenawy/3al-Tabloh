'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const root=path.resolve(process.env.TABLOH_TEST_SITE||'dist');
const types={'.html':'text/html','.ico':'image/x-icon','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{const pathname=new URL(req.url,'http://localhost').pathname;const f=path.resolve(root,'.'+(pathname.endsWith('/')?pathname+'index.html':pathname));if(!f.startsWith(root+path.sep))return res.writeHead(404).end();try{const bytes=await fs.readFile(f);res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}).end(bytes)}catch{res.writeHead(404).end()}});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',colorScheme:'light'});
  page.setDefaultTimeout(20000);await page.context().route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  await page.context().addInitScript(()=>{window.print=()=>{window.__printed=(window.__printed||0)+1}});
  let eagerRequests=0;page.context().on('request',r=>{if(!r.serviceWorker()&&r.url().includes('/assets/vehicle-report.mjs'))eagerRequests++});
  await page.addInitScript(()=>{if(!localStorage.getItem('3at-lang'))localStorage.setItem('3at-lang','en');localStorage.setItem('3at-theme','light')});
  await page.goto(origin+'/index.html#/home');await page.locator('.onboarding-v05').waitFor();
  await page.evaluate(async version=>{
   const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('3alTablohDB');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});
   const tx=db.transaction(['vehicles','settings'],'readwrite'),finished=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});
   tx.objectStore('vehicles').put({id:'qa-appearance-car',status:'active',make:'MG',model:'HS',year:2026,vehicleKind:'car',currentOdometer:10230,preferredFuel:'بنزين 92'});
   for(const [id,value] of [['activeVehicleId','qa-appearance-car'],['uiIntroVersion',version],['localProfile',{name:'QA',mode:'local'}]])tx.objectStore('settings').put({id,value,updatedAt:'2026-10-01T12:00:00Z'});
   await finished;db.close();
  },require('../package.json').version);

  const context=page.context();
  for(const [lang,dir] of [['en','ltr'],['ar','rtl']]){
   await page.evaluate(lang=>localStorage.setItem('3at-lang',lang),lang);
   await page.goto(origin+'/index.html?qa-lang='+lang+'#/cars/qa-appearance-car?tab=overview');
   await page.locator('#profilePdf').waitFor();
   await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:20000});
   await page.waitForFunction(async()=>!!await caches.match(new URL('/assets/vehicle-report.mjs?v=1',location.origin)),null,{timeout:10000});
   assert.equal(eagerRequests,0,'startup must not import the print module (service worker may precache it)');
   await context.setOffline(true);
   try{
    const popupEvent=page.waitForEvent('popup');
    await page.locator('#profilePdf').click();
    const popup=await popupEvent;
    await popup.locator('#printReport').waitFor();
    assert.equal(await popup.locator('html').getAttribute('dir'),dir);
    assert.equal(await popup.locator('html').getAttribute('lang'),lang);
    assert.match(await popup.locator('h2').textContent(),/MG HS 2026/);
    assert.equal(await popup.locator('table').count(),6);
    await popup.close();
   } finally { await context.setOffline(false); }
   eagerRequests=0;
  }
  console.log('PASS on-demand printable vehicle report from the profile in both languages, with real offline service-worker cache');
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
