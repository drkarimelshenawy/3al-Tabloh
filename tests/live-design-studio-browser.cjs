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
  for(const [locale,width,height,mode='autohome'] of [['ar',1024,520],['ar',640,320],['ar',390,844],['ar',320,490],['en',1280,560],['ar',1024,520,'drive'],['ar',390,844,'drive']]){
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
   await page.goto(host+'/cockpit/index.html?mode='+mode+'&appearance=1');
   await stationary();
   await page.locator('.appearance-hub [data-appearance-entry=theme]').click();
   const studio=page.locator('#live-design');
   await studio.locator('[data-value=circuit]').click();
   await studio.locator('.live-save').click();await studio.waitFor({state:'hidden'});
   await page.reload();await stationary();


   const key=mode==='drive'?'3al-tabloh:theme-board:v1:drive:circuit':'3al-tabloh:autohome:pro-layout:v1:identity-grids:v1';
   const lookup=()=>page.evaluate(k=>localStorage.getItem(k),key);
   const old=await lookup();
   await page.evaluate(()=>document.dispatchEvent(new CustomEvent('tabloh-open-cockpit-settings',{detail:{section:'visual'}})));
   await page.locator('.appearance-hub [data-appearance-entry=customize]').click();
   const field=studio.locator('.live-category'),menu=studio.locator('.live-list');
   await field.selectOption('layout');
   assert.deepEqual(await menu.locator('[data-layout-template]').evaluateAll(nodes=>nodes.map(n=>n.dataset.layoutTemplate)),['focus','quad','grid']);
   assert.equal(await menu.locator('.appearance-layout-legacy,[data-value=classic],[data-value=carmate]').count(),0);
   assert.equal(await menu.locator('.appearance-slot-layout-preview').count(),3);
   for(const [i,expected] of [mode==='drive'?4:3,4,6].entries())assert.equal(await menu.locator('.appearance-slot-layout-preview').nth(i).locator('.appearance-layout-slot').count(),expected);
   const bounds=await menu.evaluate(x=>{const r=x.getBoundingClientRect();return [...x.querySelectorAll('.appearance-layout-card')].map(n=>{const b=n.getBoundingClientRect();return b.bottom<=r.bottom+2&&b.top>=r.top-2&&b.width>0;});});
   assert.deepEqual(bounds,[true,true,true],'template diagrams fit first view without scrolling');
   await page.waitForFunction(()=>{
    const pane=document.querySelector('#live-design .live-console').getBoundingClientRect(),r=document.getElementById('cockpit').getBoundingClientRect();
    return innerWidth<=innerHeight?r.bottom<=pane.top+2:r.right<=pane.left+2;
   },null,{timeout:1400});

   await menu.locator('[data-layout-template=quad]').click();
   const board=page.locator('.theme-board-layer');await board.waitFor();
   assert.equal(await board.locator('.theme-board-empty').count(),mode==='drive'?2:4);
   await page.keyboard.press('Escape');await board.waitFor({state:'detached'});
   assert.equal(await lookup(),old,'trying or cancelling a new template must never replace saved layout');
   await page.evaluate(()=>document.dispatchEvent(new CustomEvent('tabloh-open-cockpit-settings',{detail:{section:'visual'}})));
   await page.locator('.appearance-hub [data-appearance-entry=customize]').click();
   await field.selectOption('background');
   assert.ok(await menu.locator('[data-wall=road]').count()>0);
   await field.selectOption('textFont');assert.equal(await menu.locator('[data-text-field=textFont]').count(),3);
   await field.selectOption('clock');assert.ok(await menu.locator('[data-sample-clock=analog]').count()>0);
   assert.equal(await studio.locator('.live-ruler').count(),0);
   assert.equal(await field.locator('option[value=rpmFace]').count(),mode==='drive'?1:0,'Only Drive lists auxiliary instrument controls');
   await field.selectOption('gauge');
   await menu.locator('.appearance-option-search').waitFor();
   if(await menu.locator('.appearance-speed-sample').count()){
    await menu.locator('[data-value=linear]').click();
    await studio.locator('.appearance-speed-sample').waitFor();
   }
   await studio.locator('.live-footer').getByRole('button',{name:locale==='ar'?'إلغاء':'Cancel',exact:true}).click();
   await studio.waitFor({state:'hidden'});
   console.log('PASS real studio catalogue, visible previews, browser layout cancel and compact controls: '+width+'×'+height+' '+locale+' '+mode);
   await page.close();
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
