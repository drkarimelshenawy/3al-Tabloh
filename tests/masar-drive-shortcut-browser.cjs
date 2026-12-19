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
  for(const [locale,width,height] of [['ar',1024,600],['ar',390,844]]){
   const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,serviceWorkers:'block',reducedMotion:'reduce'});
   await page.addInitScript(()=>{
    window.Capacitor={isNativePlatform:()=>true,Plugins:{TablohDrive:{
     listApps:async()=>({apps:[{packageName:'com.example.weather',label:'Weather App'}]}),
     launchApp:async data=>{window.launched=data.packageName;return {ok:true}},
     getAppIcon:async()=>null,cockpitSignals:async()=>({network:'wifi'})
    }}};
   });
   await page.route('**/*',r=>r.request().url().startsWith(host)?r.continue():r.abort());
   await page.goto(host+'/seed');
   await page.evaluate(async locale=>{
    localStorage.setItem('3at-lang',locale);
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
   const stationary=()=>page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',kmh:0,timestamp:Date.now()}})));
   await page.goto(host+'/cockpit/index.html?mode=autohome&appearance=1');
   await stationary();
   await page.locator('.appearance-hub [data-appearance-entry=theme]').click();
   const studio=page.locator('#live-design');
   await studio.locator('[data-value=masar]').click();
   await studio.locator('.live-save').click();await studio.waitFor({state:'hidden'});
   await page.reload();await stationary();


   const stage=page.locator('#cockpit>.auto-stage[data-masar-board]');
   const dock=page.locator('#unifiedAppDock'),quick=dock.locator('[data-chrome-action=drive]');
   const icon=stage.locator('[data-home-board-extra=drive-mode]');
   const editor=page.locator('.theme-board-layer'),toolbar=page.locator('.theme-board-toolbar');
   const boardKey='3al-tabloh:autohome:pro-layout:v1:identity-grids:v1';
   const otherDockKey='3al-tabloh:unified-dock:v1:autohome';
   await quick.waitFor();
   assert.equal(await icon.count(),0,'default has no Drive Mode widget');
   assert.deepEqual(await dock.locator('button').evaluateAll(bs=>bs.map(b=>b.dataset.chromeAction)),['drive','map','phone','radio','apps']);
   const before=await page.evaluate(([k,d])=>[localStorage.getItem(k),localStorage.getItem(d)],[boardKey,otherDockKey]);
   await dock.locator('[data-chrome-action=apps]').dispatchEvent('contextmenu');
   const dlg=page.locator('.unified-dock-dialog');
   await dlg.waitFor({state:'visible'});
   await dlg.locator('[data-shortcut-id=radio]').getByRole('button',{name:'إخفاء'}).click();
   await dlg.getByRole('button',{name:'إضافة تطبيق',exact:true}).click();
   await dlg.getByRole('button',{name:'Weather App',exact:true}).click();
   const app=dock.getByRole('button',{name:'Weather App',exact:true});
   assert.equal(await app.count(),1);assert.equal(await dock.locator('button').count(),5);
   await dlg.locator('[data-shortcut-id="app:com.example.weather"]').getByRole('button',{name:'لأعلى',exact:true}).click();
   await dlg.getByRole('button',{name:'إغلاق',exact:true}).click();
   await app.click();
   await page.waitForFunction(()=>window.launched==='com.example.weather');
   assert.deepEqual(await page.evaluate(([k,d])=>[localStorage.getItem(k),localStorage.getItem(d)],[boardKey,otherDockKey]),before,'dock edits never change the board or the other themes');
   await page.reload();await stationary();
   assert.equal(await dock.locator('[data-chrome-action=radio]').count(),0);await app.waitFor();
   await quick.click();await page.waitForURL('**/cockpit/index.html?mode=drive');
   assert.equal(await page.locator('body').getAttribute('data-runtime'),'drive');
   await page.goBack();await stationary();
   const pencil=page.locator('#unifiedStatusBar [data-chrome-action=edit]');
   await pencil.click();await editor.waitFor();
   await editor.locator('[data-board-card=weather] .theme-board-move').click();
   await toolbar.getByRole('button',{name:'إزالة الكارت'}).click();
   await toolbar.getByRole('button',{name:'إضافة ويدجت'}).click();
   await page.locator('.theme-board-picker [data-widget-id=drive-mode]').click();
   const slot=editor.locator('[data-board-card=drive-mode]');
   await slot.locator('.theme-board-move').click();await icon.waitFor();
   const original=await slot.boundingBox();
   const handle=slot.locator('[data-board-handle=se]');
   await handle.press('ArrowLeft');await handle.press('ArrowLeft');
   const resized=await slot.boundingBox();assert.ok(resized.width<original.width,'Drive Mode is a resizable real board widget');
   await toolbar.getByRole('button',{name:'حفظ',exact:true}).click();await editor.waitFor({state:'hidden'});
   await page.reload();await icon.waitFor();
   const link=icon.getByRole('link',{name:'افتح وضع القيادة'});
   assert.ok(await link.locator('img').evaluate(img=>img.naturalWidth>0));
   await link.click();await page.waitForURL('**/cockpit/index.html?mode=drive');
   assert.equal(await page.locator('body').getAttribute('data-runtime'),'drive');
   console.log('PASS optional Drive widget and configurable Masar dock '+width+'x'+height);
   await page.close();
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
