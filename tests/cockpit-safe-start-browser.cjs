'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const site=path.resolve(process.env.TABLOH_TEST_SITE||'dist-android');
const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json'};
const server=http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');if(url.pathname==='/seed')return res.writeHead(200,{'Content-Type':'text/html'}).end('<html lang="en"></html>');
 const file=path.resolve(site,'.'+url.pathname);
 if(!file.startsWith(site+path.sep))return res.writeHead(404).end();
 try{const bytes=await fs.readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'}).end(bytes)}
 catch{if(!res.headersSent)res.writeHead(404);res.end()}
});
(async()=>{
 let browser;
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const host='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--no-zygote','--disable-dev-shm-usage','--disable-gpu']});
  for(const mode of ['drive','autohome'])for(const saved of [false,true]){
   const page=await browser.newPage({viewport:{width:1024,height:550},serviceWorkers:'block',reducedMotion:'reduce'});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>r.request().url().startsWith(host+'/')?r.continue():r.abort());
   await page.addInitScript(()=>{
    window.nativeMapCalls=[];
    const navigation={addListener:async()=>({remove:async()=>{}}),updateMap:async(q)=>{window.nativeMapCalls.push(q.operation);return {}},routingProviders:async()=>({})};
    window.Capacitor={isNativePlatform:()=>true,getPlatform:()=> 'android',isPluginAvailable:name=>name==='TablohNavigation',registerPlugin:name=>name==='TablohNavigation'?navigation:{},Plugins:{TablohNavigation:navigation}};
   });
   await page.goto(host+'/seed');
   await page.evaluate(saved=>{
    localStorage.setItem('3at-lang','en');
    localStorage.setItem('3al-tabloh:online-map-consent:v2','accepted');
    if(saved)localStorage.setItem('tabloh-driving-map-renderer-v1','maplibre');
    for(const mode of ['drive','autohome'])localStorage.setItem('3al-tabloh:cockpit:guide:v1:'+mode,'done');
    localStorage.setItem('fixture:vehicle','car-1');localStorage.setItem('fixture:trip','trip-1');
   },saved);
   const url=host+'/cockpit/index.html?mode='+mode;
   await page.goto(url,{waitUntil:'domcontentloaded'});
   await page.locator('#navSettingsDialog').waitFor({state:'attached'});
   assert.equal(await page.locator('body').getAttribute('data-runtime'),mode);
   const getPref=()=>page.evaluate(()=>localStorage.getItem('tabloh-driving-map-renderer-v1'));
   assert.equal(await getPref(),saved?'maplibre':null);
   assert.deepEqual(await page.evaluate(()=>window.nativeMapCalls),[]);
   await page.evaluate(()=>document.dispatchEvent(new CustomEvent('tabloh-open-navigation-map')));
   await page.locator('#navigationPanel .tabloh-map.leaflet-container').waitFor({state:'attached'});
   assert.deepEqual(await page.evaluate(()=>window.nativeMapCalls),[]);
   await page.evaluate(()=>document.dispatchEvent(new CustomEvent('tabloh-open-navigation-settings')));
   const modal=page.locator('#navSettingsDialog[open]');
   await modal.waitFor();
   const maplibre=modal.locator('button').filter({hasText:/MapLibre \(/}).first();
   await maplibre.click();
   assert.equal(await maplibre.getAttribute('aria-pressed'),'true');
   await modal.locator('header button').first().click();
   await page.waitForFunction(()=>window.nativeMapCalls.length>0);
   await page.reload({waitUntil:'domcontentloaded'});
   await page.locator('#navSettingsDialog').waitFor({state:'attached'});
   await page.evaluate(()=>document.dispatchEvent(new CustomEvent('tabloh-open-navigation-map')));
   await page.locator('#navigationPanel .tabloh-map.leaflet-container').waitFor({state:'attached'});
   assert.deepEqual(await page.evaluate(()=>window.nativeMapCalls),[]);
   assert.equal(await getPref(),'maplibre');
   assert.deepEqual(await page.evaluate(()=>['fixture:vehicle','fixture:trip'].map(k=>localStorage.getItem(k))),['car-1','trip-1']);
   assert.deepEqual(errors,[]);
   await page.close();
   console.log('PASS',mode,saved?'existing saved MapLibre':'fresh install simulation');
  }
 }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
