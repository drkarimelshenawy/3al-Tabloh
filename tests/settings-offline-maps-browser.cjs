'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs/promises');
const root=path.resolve(process.env.TABLOH_TEST_SITE||'.');
const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.json':'application/json'};
(async()=>{
 const server=http.createServer(async(req,res)=>{
  const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
  try{const bytes=await fs.readFile(f);res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}).end(bytes)}
  catch{res.writeHead(404).end()}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true,executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  for(const [theme,lang,width,height] of [['light','ar',390,844],['dark','en',320,740],['dark','ar',780,392]]){
   const page=await browser.newPage({viewport:{width,height},serviceWorkers:'allow',reducedMotion:'reduce'});
   page.setDefaultTimeout(11000);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
   await page.addInitScript(({theme,lang})=>{if(!localStorage.getItem('3at-theme'))localStorage.setItem('3at-theme',theme);localStorage.setItem('3at-lang',lang)},{theme,lang});
   await page.goto(origin+'/index.html#/home');
   await page.locator('.onboarding-v05').waitFor();

   await page.evaluate(version=>new Promise((resolve,reject)=>{
    const q=indexedDB.open('3alTablohDB');q.onerror=()=>reject(q.error);
    q.onsuccess=()=>{
     const db=q.result,tx=db.transaction(['vehicles','settings'],'readwrite'),stamp=new Date().toISOString();
     tx.objectStore('vehicles').put({id:'fixture',status:'active',make:'Chevrolet',model:'Lanos',year:2019,currentOdometer:100,vehicleKind:'car',createdAt:stamp,updatedAt:stamp});
     for(const [id,value] of [['activeVehicleId','fixture'],['uiIntroVersion',version],['localProfile',{name:'Fixture',mode:'local'}]])tx.objectStore('settings').put({id,value,updatedAt:stamp});
     tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error);
    };
   }),require('../package.json').version);





   // These are fixture-only adapter reads; no GPS request and no package download.
   await page.addInitScript(()=>{
    if(!location.pathname.startsWith('/cockpit/'))return;
    localStorage.setItem('3al-tabloh:cockpit:guide:v1:drive','done');
    localStorage.setItem('3al-tabloh:cockpit:guide:v1:autohome','done');
    window.offlineDownloads=0;
    window.Capacitor={isNativePlatform:()=>true,getPlatform:()=> 'android',isPluginAvailable:name=>name==='TablohOfflineTrip',Plugins:{TablohOfflineTrip:{info:async()=>({packages:{}}),download:async()=>{window.offlineDownloads++}}}};
   });
   await page.goto(origin+'/index.html#/settings');
   const home=page.locator('.settings-home'),search=home.locator('#settingsSearch'),offline=home.locator('[data-settings=offline-maps]');
   await home.waitFor();
   assert.equal(await home.locator('[data-settings=content-center]').count(),0);
   assert.equal(await offline.isVisible(),false);
   assert.deepEqual(await home.locator('.settings-group:first-child [data-settings]').evaluateAll(rows=>rows.slice(0,3).map(el=>el.dataset.settings)),['appearance','language','notifications']);
   assert.ok(await home.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   const capture=process.env.TABLOH_SETTINGS_INDEX_CAPTURE;
   if(capture&&lang==='ar'&&width===390)await page.screenshot({path:capture+'/tabloh-settings-index.png',animations:'disabled'});
   await search.fill(lang==='ar'?'رخصه':'licence');
   assert.equal(await home.locator('[data-settings=drivers]').isVisible(),true);
   assert.equal(await home.locator('[data-settings=about]').isVisible(),false);
   await search.fill('nothing-matches-this');
   assert.equal(await home.locator('#settingsSearchEmpty').isVisible(),true);
   await search.fill(lang==='ar'?'خرائط دون انترنت':'offline maps');
   assert.equal(await offline.isVisible(),true);
   assert.equal(await home.locator('#settingsSearchEmpty').isVisible(),false);
   await search.press('Enter');
   const region=page.locator('#navSettingsDialog[open] .tabloh-settings-offline[open]');
   await region.waitFor();assert.equal(await region.locator('summary').first().innerText(),lang==='ar'?'خرائط دون إنترنت':'Offline maps');
   assert.equal(await page.evaluate(()=>window.offlineDownloads),0);
   assert.equal(await region.locator('.tabloh-offline-storage').isVisible(),true);
   assert.ok(await region.evaluate(el=>el.querySelector('summary').getBoundingClientRect().top>=el.closest('dialog').querySelector('header').getBoundingClientRect().bottom-1));
   if(capture&&lang==='ar'&&width===390){
    await region.locator('summary').first().click();
    await page.screenshot({path:capture+'/tabloh-offline-settings.png',animations:'disabled'});
    await page.locator('.tabloh-settings-offline>summary').click();
   }
   await region.locator('.tabloh-offline-storage').click();
   await page.locator('#storage-area').waitFor();
   assert.equal(await page.locator('[data-view=storage]').getAttribute('aria-pressed'),'true');
   assert.equal(await page.locator('#asset-area').isVisible(),false);
   await page.locator('[data-view=assets]').click();
   assert.equal(await page.locator('#asset-area').isVisible(),true);
   await page.locator('.content-back').click();
   await region.waitFor();
   assert.equal(await page.evaluate(()=>window.offlineDownloads),0);
   await page.evaluate(()=>{document.body.dataset.drivingSafety='active'});
   await page.locator('#navSettingsDialog').waitFor({state:'hidden'});
   await page.evaluate(()=>document.dispatchEvent(new CustomEvent('tabloh-open-navigation-settings')));
   assert.equal(await page.locator('#navSettingsDialog').isVisible(),false);
   await page.goto(origin+'/cockpit/index.html?mode=autohome&panel=navigation&navigationSettings=1&offlineMaps=1');
   await region.waitFor();
   assert.match(await region.locator('.tabloh-offline-storage').getAttribute('href'),/from=autohome$/);
   assert.equal(await page.evaluate(()=>window.offlineDownloads),0);
   assert.deepEqual(errors,[]);
   await page.close();console.log('PASS '+lang+' '+theme+' '+width+'×'+height+': menu/search, shared offline fold, storage return, driving guard, no download');
  }
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
