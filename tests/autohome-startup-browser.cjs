'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const site=path.resolve(process.env.TABLOH_TEST_SITE||'dist-android');
const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/seed')return res.writeHead(200,{'Content-Type':'text/html'}).end('<html lang=en></html>');
 const f=path.resolve(site,'.'+url.pathname);
 if(!f.startsWith(site+path.sep))return res.writeHead(404).end();
 try{const bytes=await fs.readFile(f);res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(bytes)}
 catch{if(!res.headersSent)res.writeHead(404);res.end()}
});
(async()=>{
 let browser;
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const host='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  const errors=[];
  for(const [locale,width,height] of [['ar',1024,550],['ar',390,844]]){
   const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,serviceWorkers:'block',reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(host)&&!['leaflet.js','leaflet-rotate.js'].includes(new URL(r.request().url()).pathname.split('/').at(-1))?r.continue():r.abort());
   await page.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{get:()=>false});
    const denied=()=>{throw Error('Location cannot block launcher startup')};
    navigator.geolocation.getCurrentPosition=denied;navigator.geolocation.watchPosition=denied;
   });
   await page.goto(host+'/seed');
   await page.evaluate(async locale=>{
    localStorage.setItem('3at-lang',locale);
    localStorage.setItem('3al-tabloh:appearance-active:v1',JSON.stringify({
     version:1,surfaces:{autohome:{version:1,surface:'autohome',theme:'circuit',layout:'carmate'}}
    }));
    for(const mode of ['drive','autohome'])localStorage.setItem('3al-tabloh:cockpit:guide:v1:'+mode,'done');
    const time=new Date().toISOString().slice(0,16);
    localStorage.setItem('3al-tabloh:autohome:weather:location:v1',JSON.stringify({city:'cairo'}));
    localStorage.setItem('3al-tabloh:autohome:weather:cache:v1',JSON.stringify({
     key:'cairo',zone:'UTC',fetchedAt:Date.now(),day:time.slice(0,10),modelTime:time,temp:27,max:29,min:19,code:0,isDay:true
    }));
    const connection=await new Promise((resolve,reject)=>{
     const req=indexedDB.open('3alTablohDB',1);
     req.onupgradeneeded=()=>{req.result.createObjectStore('vehicles',{keyPath:'id'});req.result.createObjectStore('settings',{keyPath:'id'})};
     req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
    await new Promise((resolve,reject)=>{
     const tx=connection.transaction(['vehicles','settings'],'readwrite');
     const vs=tx.objectStore('vehicles');
     vs.put({id:'silver',make:'Example',model:'Silver',vehicleKind:'car',status:'active',garajShape:'sedan',garajColor:'#9aa0a6'});
     vs.put({id:'blue',make:'Example',model:'Blue',vehicleKind:'car',status:'inactive',garajShape:'suv',garajColor:'#0f3d7a'});
     tx.objectStore('settings').put({id:'activeVehicleId',value:'silver'});
     tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
    });connection.close();
   },locale);
   page.setDefaultTimeout(7500);page.on('pageerror',e=>errors.push(e.message));
   const ready=async()=>{
    await page.locator('#cockpit').waitFor({state:'visible'});
    await page.locator('#unifiedAppDock [data-chrome-action=apps]').waitFor();
    assert.equal(await page.locator('#navigationPanel [role=alert]').count(),0,'navigation initializer is deferred, even when its renderer is missing');
    assert.equal(await page.locator('#tablohQuickNav,.tabloh-map,.obd-reconnect').count(),0,'no navigation or diagnostics UI is mounted on launcher startup');
   };
   const stationary=()=>page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',kmh:0,timestamp:Date.now()}})));
   await page.goto(host+'/cockpit/index.html?mode=autohome');await stationary();await ready();
   assert.equal(await page.locator('body').getAttribute('data-p7-theme'),'circuit');
   await page.locator('#unifiedAppDock [data-chrome-action=apps]').click();
   assert.equal(await page.locator('#driveAppsPanel').evaluate(n=>n.open),true,'app drawer works before optional features');
   await page.goto(host+'/seed');
   await page.goBack();await stationary();await ready();
   assert.equal(await page.locator('body').getAttribute('data-p7-theme'),'circuit','returns with saved launcher appearance');
   await page.locator('#unifiedAppDock [data-chrome-action=map]').click();
   await page.locator('#navigationPanel [role=alert]').waitFor({state:'visible'});
   assert.equal(await page.locator('#navigationPanel [role=alert]').count(),1);
   assert.equal(await page.locator('#obdWifi .obd-reconnect').count(),0);
   await page.goto(host+'/cockpit/index.html?mode=autohome&panel=obd');
   await page.locator('#obdWifi .obd-reconnect').waitFor({state:'attached'});
   assert.equal(await page.locator('#obdWifi .obd-reconnect').count(),1);
   assert.equal(await page.locator('#navigationPanel [role=alert]').count(),0);
   await page.goto(host+'/cockpit/index.html?mode=drive');await stationary();
   await page.locator('#cockpit').waitFor({state:'visible'});
   assert.equal(await page.locator('#navigationPanel [role=alert]').count(),1,'Drive retains eager navigation setup');
   assert.equal(await page.locator('#obdWifi .obd-reconnect').count(),1,'Drive keeps existing diagnostics setup');
   console.log('PASS cold launcher, retained theme, app drawer, browser return, deferred map/OBD, and Drive startup: '+width+'x'+height);
   await page.close();
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
