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
   await studio.locator('[data-value='+(process.env.GAUGE_THEME||'circuit')+']').click();
   await studio.locator('.live-save').click();await studio.waitFor({state:'hidden'});
   await page.reload();await stationary();
   const speed=page.locator('[data-home-board-extra=speed]');
   const pick=async id=>{await studio.locator('[data-value="'+id+'"]').click();assert.equal(await speed.getAttribute('data-circuit-gauge'),id)};
   const openGauges=async()=>{await page.evaluate(()=>document.dispatchEvent(new CustomEvent('tabloh-open-cockpit-settings',{detail:{section:'visual'}})));await page.locator('.appearance-hub [data-appearance-entry=customize]').click();await studio.locator('.live-category').selectOption('gauge')};
   await openGauges();
   assert.equal(await speed.getAttribute('data-circuit-gauge'),null);
   const sample=studio.locator('.live-speed-sample');
   await sample.waitFor();
   assert.match(await sample.locator('figcaption').textContent(),/مش قراءة حقيقية/);
   await pick('analog');
   await speed.locator('.approved-speedometer[data-face=pro-classic]').waitFor({state:'visible'});
   await sample.locator('[data-face=analog] .approved-speedometer[data-face=pro-classic]').waitFor();
   await pick('minimal');
   const low=await speed.locator('strong').evaluate(n=>getComputedStyle(n).fontWeight);
   await pick('pro-digital');
   const bold=await speed.locator('strong').evaluate(n=>getComputedStyle(n).fontWeight);
   assert.notEqual(low,bold);
   assert.match(await speed.locator('strong').evaluate(n=>getComputedStyle(n).fontFamily),/monospace/);
   assert.equal(await sample.locator('[data-face=pro-digital]').count(),1);
   await pick('linear');
   await speed.locator('.circuit-speed-linear').waitFor({state:'visible'});
   assert.equal(await speed.locator('.approved-speedometer').count(),0);
   await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed',{detail:{source:'none'}})));
   assert.equal(await speed.locator('strong').textContent(),'—');
   await studio.getByRole('button',{name:'إلغاء',exact:true}).click();
   await studio.waitFor({state:'hidden'});
   assert.equal(await speed.getAttribute('data-circuit-gauge'),null);
   await openGauges();
   await pick('analog');
   await studio.locator('.live-save').click();await studio.waitFor({state:'hidden'});
   await page.reload();
   await speed.locator('.approved-speedometer[data-face=pro-classic]').waitFor({state:'visible'});
   const painted=await speed.evaluate(el=>{
    dispatchEvent(new CustomEvent('tabloh-speed',{detail:{source:'gps',kmh:84}}));
    const value=el.querySelector('strong').textContent, available=el.querySelector('.approved-speedometer').dataset.available;
    dispatchEvent(new CustomEvent('tabloh-speed',{detail:{source:'none',kmh:0}}));
    return [value,available,el.querySelector('.approved-speedometer').dataset.available];
   });
   assert.match(painted[0],/^(84|٨٤)$/);
   assert.deepEqual(painted.slice(1),['true','false']);
   await stationary();
   const pencil=page.locator('#unifiedStatusBar [data-chrome-action=edit]');
   await pencil.click();
   const layer=page.locator('.theme-board-layer'),toolbar=page.locator('.theme-board-toolbar');
   await layer.locator('[data-board-card=speed] .theme-board-move').click();
   await toolbar.getByRole('button',{name:'إزالة الكارت',exact:true}).click();
   await toolbar.getByRole('button',{name:'حفظ',exact:true}).click();
   await layer.waitFor({state:'detached'});assert.equal(await speed.count(),0);
   await openGauges();
   const absent=studio.locator('.live-speed-sample');
   assert.match(await absent.locator('.speed-face-specimen-tip').textContent(),/أضف ويدجت/);
   await studio.locator('[data-value=\u0022track-sport\u0022]').click();
   await absent.locator('.approved-speedometer[data-face=track-sport]').waitFor();
   assert.equal(await speed.count(),0,'sample never re-adds the actual speed widget');
   await studio.locator('.live-save').click();await studio.waitFor({state:'hidden'});await page.reload();
   assert.equal(await speed.count(),0);
   assert.equal(await page.evaluate(()=>TablohAppearanceRuntime.current('autohome').appearance.gauge),'track-sport');
   await page.close();
   console.log('PASS real AutoHome gauge change, fallback specimen, no simulated live speed, cancel, save, reload: '+width+'x'+height);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
