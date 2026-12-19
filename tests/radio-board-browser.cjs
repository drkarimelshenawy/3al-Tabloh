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
   await studio.locator('[data-value=circuit]').click();
   await studio.locator('.live-save').click();await studio.waitFor({state:'hidden'});
   await page.reload();await stationary();


   const stage=page.locator('#cockpit>.auto-stage');
   const board=page.locator('.theme-board-layer'),toolbar=page.locator('.theme-board-toolbar');
   const editor=page.locator('#unifiedStatusBar').getByRole('button',{name:'تعديل الكروت'});
   async function open(){await stationary();await editor.click();await board.waitFor();}
   const select=async id=>board.locator('[data-board-card='+id+'] .theme-board-move').click();
   const add=async id=>{
    await toolbar.getByRole('button',{name:'إضافة ويدجت'}).click();
    await page.locator('.theme-board-picker [data-widget-id='+id+']').click();
    await board.locator('[data-board-card='+id+']').waitFor();
   };
   await open();
   await select('vehicle');
   await toolbar.getByRole('button',{name:'إزالة الكارت'}).click();

   await add('radio');
   await toolbar.getByRole('button',{name:'حفظ',exact:true}).click();
   await board.waitFor({state:'detached'});
   await page.reload();await stationary();
   const radio=stage.locator('.board-radio-widget'),media=stage.locator('.auto-media');
   await radio.waitFor();
   assert.equal(await radio.locator('audio').count(),0);
   await radio.getByRole('button',{name:'اختيار محطة',exact:true}).click();
   const stationPanel=page.locator('#media-radio');
   await stationPanel.waitFor();
   assert.equal(await page.locator('#mediaPlayer').getAttribute('src'),null);
   const hasRadio=await page.evaluate(()=>window.TablohLocalMedia.setRadio({name:'Studio Test Radio',url:'https://radio.example.net/test.wav'}));
   assert.equal(hasRadio,true);
   await radio.getByText('Studio Test Radio',{exact:true}).waitFor();
   await media.locator('.circuit-choose-music').waitFor();
   assert.ok(await radio.getByRole('button',{name:'تشغيل الراديو',exact:true}).isEnabled());
   const player=page.locator('#mediaPlayer');
   assert.equal(await player.evaluate(n=>n.paused),true,'merely adding or selecting a station never autoplays');
   assert.notEqual(await media.locator('#autoTrack').textContent(),'Studio Test Radio');
   console.log('PASS Radio add, reload, real station chooser and separation from Music: '+width+'x'+height);
   await page.goto(host+'/cockpit/index.html?mode=drive&appearance=1');await stationary();
   await page.locator('.appearance-hub [data-appearance-entry=theme]').click();
   await studio.locator('[data-value=circuit]').click();
   await studio.locator('.live-save').click();await studio.waitFor({state:'hidden'});
   await page.reload();await stationary();
   await stage.locator(':scope > .auto-nav').waitFor();
   await page.locator('#unifiedStatusBar [data-chrome-action=edit]').click();
   await board.waitFor();
   await select('vehicle');
   await toolbar.getByRole('button',{name:'إزالة الكارت'}).click();
   await add('radio');
   await toolbar.getByRole('button',{name:'حفظ',exact:true}).click();await board.waitFor({state:'detached'});
   await page.reload();await stationary();await radio.waitFor();
   await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{phase:'guidance'}})));
   await radio.waitFor({state:'detached'});
   await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{phase:'idle'}})));
   await radio.waitFor();
   console.log('PASS Drive Radio add, reload, unmount during navigation and restore when parked: '+width+'x'+height);
   await page.close();
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
