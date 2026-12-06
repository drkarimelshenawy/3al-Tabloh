'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs/promises');
const root=path.resolve(__dirname,'../dist-android');
const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.json':'application/json'};
(async()=>{
 const server=http.createServer(async(req,res)=>{
  const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
  try{const data=await fs.readFile(f);res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}).end(data);}
  catch{res.writeHead(404).end();}
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM,args:['--no-sandbox']});
 try{
  for(const [theme,lang,width,height] of [['light','ar',390,844],['dark','en',320,740],['dark','ar',780,392]]){
   const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1.3,serviceWorkers:'block'}),errors=[];
   page.setDefaultTimeout(10500);
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
   await page.addInitScript(({theme,lang})=>{localStorage.setItem('3at-theme',theme);localStorage.setItem('3at-lang',lang)},{theme,lang});
   await page.goto(origin+'/index.html#/home');
   await page.locator('.onboarding-v05').waitFor();
   await page.evaluate(version=>new Promise((resolve,reject)=>{
    const q=indexedDB.open('3alTablohDB');q.onerror=()=>reject(q.error);
    q.onsuccess=()=>{const db=q.result;const tx=db.transaction(['vehicles','settings','expenseEntries','fuelEntries'],'readwrite');
     const stamp=new Date().toISOString();
     tx.objectStore('vehicles').put({id:'fixture-1',status:'active',make:'إم جي',model:'IM6',year:2026,currentOdometer:666,vehicleKind:'car',preferredFuel:'بنزين 92',createdAt:stamp,updatedAt:stamp});
     tx.objectStore('vehicles').put({id:'fixture-2',status:'inactive',make:'Toyota',model:'Corolla',year:2024,currentOdometer:23400,vehicleKind:'car',preferredFuel:'بنزين 95',createdAt:stamp,updatedAt:stamp});
     for(const [id,value] of [['activeVehicleId','fixture-1'],['uiIntroVersion',version],['localProfile',{name:'QA local',mode:'local'}]])tx.objectStore('settings').put({id,value,updatedAt:stamp});
     tx.objectStore('expenseEntries').put({id:'fixture-exp',vehicleId:'fixture-1',amount:360,recordedAt:stamp,category:'مصروف',description:'QA expense',auto:false});
     tx.objectStore('fuelEntries').put({id:'fixture-fuel',vehicleId:'fixture-1',liters:28,total:490,odometer:666,recordedAt:stamp,fuelType:'بنزين 92',isFull:false});
     tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error)};
   }),require('../package.json').version);
   await page.reload();
   const dashboard=page.locator('.tabloh-dashboard');await dashboard.waitFor();
   const name=lang==='ar'?'جراچي':'My Garage',carShortcut=dashboard.locator('.dashboard-shortcuts a[href="#/cars"]');
   assert.equal((await carShortcut.textContent()).trim(),name);
   const nav=page.locator('nav [data-nav=cars]');assert.equal((await nav.textContent()).trim(),name);
   const hook=()=>page.evaluate(()=>{
    window.garageStarts=0;
    new MutationObserver(rows=>{for(const r of rows)for(const x of r.addedNodes)if(x.matches?.('.garage-shutter-clip'))window.garageStarts++}).observe(document.querySelector('#app'),{childList:true,subtree:true});
   });
   await hook();
   await carShortcut.click();
   const header=page.locator('.tabloh-garage-head h1'),door=page.locator('.garage-shutter'),first=page.locator('.pg7-vehicle').first();
   await header.waitFor();assert.equal(await header.textContent(),name);
   assert.match(await page.locator('.tabloh-garage-actions a').textContent(),lang==='ar'?/أدوات المركبة/:/Vehicle tools/);
   const over=await door.evaluate(el=>{
    const r=el.parentElement.getBoundingClientRect(),b=document.querySelector('#addCar'),br=b.getBoundingClientRect();
    const animation=el.getAnimations()[0];animation.pause();animation.currentTime=170;
    return {pointer:getComputedStyle(el).pointerEvents,inert:el.inert,hidden:el.getAttribute('aria-hidden'),duration:animation.effect.getComputedTiming().duration,from:document.elementFromPoint(br.x+br.width/2,br.y+br.height/2)?.closest('button')===b,viewport:r.height,belowToolbar:r.top>=document.querySelector('.tabloh-garage-head').getBoundingClientRect().bottom-1};
   });assert.deepEqual({...over,viewport:1},{pointer:'none',inert:true,hidden:'true',duration:510,from:true,viewport:1,belowToolbar:true});assert.ok(over.viewport>0);
   if(lang==='ar'&&width===390&&process.env.GARAGE_CAPTURE)await page.screenshot({path:process.env.GARAGE_CAPTURE+'-opening.png'});
   await door.evaluate(el=>el.getAnimations()[0]?.play());await door.waitFor({state:'detached'});
   assert.equal(await page.evaluate(()=>window.garageStarts),1);
   if(lang==='ar'&&width===390&&process.env.GARAGE_CAPTURE)await page.screenshot({path:process.env.GARAGE_CAPTURE+'-open.png'});
   await page.locator('.pg7-vehicle [data-activate]').first().click();
   await first.getByText(/Corolla/).waitFor();assert.equal(await page.evaluate(()=>window.garageStarts),1);
   await first.locator('[data-view]').click();await page.waitForURL(/#\/cars\/fixture-2$/);
   await nav.click();await header.waitFor();assert.equal(await door.count(),0);
   await page.locator('nav [data-nav=home]').click();await dashboard.waitFor();
   await page.locator('.app-header .global-menu').click();let drawer=page.locator('.navigation-drawer.open [data-short=cars]');assert.equal((await drawer.textContent()).trim(),name);await drawer.click();
   await header.waitFor();await door.waitFor({state:'detached'});assert.equal(await page.evaluate(()=>window.garageStarts),2);
   await page.locator('nav [data-nav=home]').click();await dashboard.waitFor();
   await page.emulateMedia({reducedMotion:'reduce'});await nav.click();await header.waitFor();
   assert.equal(await door.count(),0);assert.equal(await page.evaluate(()=>window.garageStarts),2);
   assert.equal(await page.locator('.pg7-vehicle').count(),2);
   assert.deepEqual(errors,[]);await page.close();
  }
  console.log('PASS: exact garage label in Arabic and English; short transition via shortcut and drawer, immediate controls, no rerender replay, reduced motion and active car');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
