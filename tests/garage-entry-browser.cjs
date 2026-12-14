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
     tx.objectStore('vehicles').put({id:'fixture-1',status:'active',make:'K G Mobility',model:'Korando',year:2026,currentOdometer:666,vehicleKind:'car',preferredFuel:'بنزين 92',createdAt:stamp,updatedAt:stamp});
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
   const nav=page.locator('nav [data-nav=cars]');assert.equal((await nav.textContent()).trim(),name);assert.equal(await nav.locator('.garage-mark-car').count(),1);assert.equal(await nav.locator('.garage-mark-moto').count(),1);
   const hook=()=>page.evaluate(()=>{
    window.garageStarts=0;window.garageCloses=0;
    new MutationObserver(rows=>{for(const r of rows)for(const x of r.addedNodes)if(x.matches?.('.garage-shutter-clip[data-direction=open]'))window.garageStarts++;else if(x.matches?.('.garage-shutter-clip[data-direction=close]'))window.garageCloses++}).observe(document.querySelector('#app'),{childList:true,subtree:true});
   });
   await hook();
   await carShortcut.click();
   const inside=lang==='ar'?'الجراچ':'The Garage',header=page.locator('.tabloh-garage-banner h1'),door=page.locator('.garage-shutter'),first=page.locator('.pg7-vehicle').first();
   await header.waitFor();assert.equal(await header.textContent(),inside);
   assert.match(await page.locator('.tabloh-garage-actions a').textContent(),lang==='ar'?/أدوات المركبة/:/Vehicle tools/);
   const bay=first.locator('.tabloh-bay-scene');
   const garageLogo=first.locator('.gj-logo img');
   await garageLogo.waitFor();
   await garageLogo.evaluate(img=>img.decode());
   assert.match(await garageLogo.getAttribute('src'),/ssangyong\.png$/);

   const layout=await bay.evaluate(async el=>{const m=el.querySelector('.tabloh-bay-media').getBoundingClientRect(),i=el.querySelector('.tabloh-bay-info').getBoundingClientRect(),n=el.querySelector('.tabloh-bay-number');const url=getComputedStyle(el).backgroundImage.match(/url\("(.+)"\)/)?.[1];const img=new Image();img.src=url||'';await img.decode();return {aligned:document.documentElement.dir==='rtl'?m.left>=i.right:i.left>=m.right,rects:m.width>0&&i.width>0,image:img.naturalWidth,number:n.textContent,numberSide:document.documentElement.dir==='rtl'?n.getBoundingClientRect().right<m.left:n.getBoundingClientRect().left>m.right}});
   assert.equal(layout.aligned,true);assert.equal(layout.rects,true);assert.equal(layout.image,1440);assert.equal(layout.number,'01');assert.equal(layout.numberSide,true);
   assert.equal(await first.locator('[data-view]').count(),1);assert.equal(await first.locator('[data-edit]').count(),1);
   const over=await door.evaluate(el=>{
    const r=el.parentElement.getBoundingClientRect(),b=document.querySelector('#addCar'),br=b.getBoundingClientRect();
    const animation=el.getAnimations()[0];animation.pause();animation.currentTime=170;
    return {pointer:getComputedStyle(el).pointerEvents,inert:el.inert,hidden:el.getAttribute('aria-hidden'),duration:animation.effect.getComputedTiming().duration,from:document.elementFromPoint(br.x+br.width/2,br.y+br.height/2)?.closest('button')===b,viewport:r.height,belowToolbar:r.top>=document.querySelector('.tabloh-garage-head').getBoundingClientRect().bottom-1};
   });assert.deepEqual({...over,viewport:1},{pointer:'none',inert:true,hidden:'true',duration:980,from:true,viewport:1,belowToolbar:true});assert.ok(over.viewport>0);
   const art=await door.evaluate(async el=>{
    const mark=el.querySelector('.garage-shutter-mark'),icon=mark.querySelector('svg'),logo=mark.querySelector('img'),header=document.querySelector('.app-header .studio-header-logo');
    await logo.decode();return {text:mark.textContent.trim(),same:logo.getAttribute('src')===header.getAttribute('src'),shared:icon.outerHTML===document.querySelector('nav [data-nav=cars] svg').outerHTML,car:!!icon.querySelector('.garage-mark-car'),bike:!!icon.querySelector('.garage-mark-moto'),stacked:logo.getBoundingClientRect().top>=icon.getBoundingClientRect().bottom,follow:doorAnimation()};
    function doorAnimation(){const old=el.getAnimations()[0];old.currentTime=180;const x1=icon.getBoundingClientRect().y,y1=logo.getBoundingClientRect().y;old.currentTime=430;const x2=icon.getBoundingClientRect().y,y2=logo.getBoundingClientRect().y;old.currentTime=125;return x2<x1&&Math.abs((x2-x1)-(y2-y1))<1}
   });
   assert.deepEqual(art,{text:'',same:true,shared:true,car:true,bike:true,stacked:true,follow:true});
   if(lang==='ar'&&width===390&&process.env.GARAGE_CAPTURE)await page.screenshot({path:process.env.GARAGE_CAPTURE+'-opening.png'});
   await door.evaluate(el=>el.getAnimations()[0]?.play());await door.waitFor({state:'detached'});
   assert.equal(await page.evaluate(()=>window.garageStarts),1);
   if(lang==='ar'&&width===390&&process.env.GARAGE_CAPTURE)await page.screenshot({path:process.env.GARAGE_CAPTURE+'-open.png'});
   await first.locator('[data-garage-photo]').click();await page.locator('#vehicleSheetForm #vehiclePhotoInput').waitFor({state:'attached'});await page.locator('.bottom-sheet .sheet-close').click();
   await page.locator('.pg7-vehicle [data-activate]').first().click();
   await first.getByText(/Corolla/).waitFor();assert.equal(await page.evaluate(()=>window.garageStarts),1);
   await first.locator('[data-view]').click();await page.waitForURL(/#\/cars\/fixture-2$/);
   await nav.click();await header.waitFor();assert.equal(await door.count(),0);
   await page.locator('nav [data-nav=home]').click();
   const closing=page.locator('.garage-shutter-clip[data-direction=close] .garage-shutter');
   const close=await closing.evaluate(el=>{
    const a=el.getAnimations()[0];a.pause();a.currentTime=25;const from=el.getBoundingClientRect().top;
    a.currentTime=255;const to=el.getBoundingClientRect().top;a.play();
    return {duration:a.effect.getComputedTiming().duration,down:to>from,garageStillVisible:!!document.querySelector('.tabloh-garage-room'),inert:el.inert};
   });
   assert.deepEqual(close,{duration:280,down:true,garageStillVisible:true,inert:true});
   await dashboard.waitFor();assert.equal(await closing.count(),0);
   await page.locator('.app-header .global-menu').click();let drawer=page.locator('.navigation-drawer.open [data-short=cars]');assert.equal((await drawer.textContent()).trim(),name);await drawer.click();
   await header.waitFor();await door.waitFor({state:'detached'});assert.equal(await page.evaluate(()=>window.garageStarts),2);
   await page.locator('nav [data-nav=home]').click();await dashboard.waitFor();
   await page.emulateMedia({reducedMotion:'reduce'});await nav.click();await header.waitFor();
   assert.equal(await door.count(),0);assert.equal(await page.evaluate(()=>window.garageStarts),2);
   await page.locator('nav [data-nav=home]').click();await dashboard.waitFor();
   assert.equal(await page.evaluate(()=>window.garageCloses),2);
   await nav.click();await header.waitFor();
   assert.equal(await page.locator('.pg7-vehicle').count(),2);
   assert.deepEqual(errors,[]);await page.close();
  }
  console.log('PASS: exact garage label in Arabic and English; recognizable opening and quicker closing via shortcut and drawer, immediate controls, no rerender replay, reduced motion and active car');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
