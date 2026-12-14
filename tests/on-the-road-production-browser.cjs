'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const root=path.resolve(process.env.TABLOH_TEST_SITE||'dist');
const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!f.startsWith(root+path.sep))return res.writeHead(404).end();try{const bytes=await fs.readFile(f);res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}).end(bytes)}catch{res.writeHead(404).end()}});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});

  for(const [width,height,lang] of [[390,844,'ar'],[1280,720,'en'],[320,740,'en']]){
   const ctx=await browser.newContext({viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'block'});
   const page=await ctx.newPage();
   page.setDefaultTimeout(12000);
   await ctx.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
   await page.addInitScript(lang=>{
    localStorage.setItem('3at-lang',lang);
    localStorage.setItem('3al-tabloh:cockpit:guide:v1:drive','done');
    window.Capacitor={isNativePlatform:()=>true,getPlatform:()=> 'android',isPluginAvailable:()=>false,Plugins:{}};
   },lang);
   await page.goto(origin+'/design-studio/index.html?surface=drive');await page.selectOption('#field-theme','luxury');await page.selectOption('#field-layout','hybrid');await page.locator('#surface-save').click();
   await page.goto(origin+'/cockpit/index.html?mode=drive');
   const map=page.locator('.auto-stage > .auto-nav');
   await map.waitFor({state:'attached'});
   await page.locator('.auto-dock [data-auto-action=settings]').click();
   const settings=page.locator('#driveLauncherPanel');
   await settings.locator('[data-settings-section=theme]').click();
   await page.locator('#cockpit-settings-drive-theme [data-p7-controls]').locator('[data-p7-action=apply]').click();
   await page.waitForFunction(()=>document.body.dataset.p7Theme==='luxury');
   await settings.evaluate(x=>x.open=false);
   const open=async()=>{
    await page.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',timestamp:Date.now(),kmh:0}})));
    assert.equal(await page.evaluate(()=>TablohProLayoutEditor.open()),true);
   };
   await open();
   await page.selectOption('[data-pro-layout-focus=pattern]','on-the-road');
   await page.locator('.pro-layout-save').click();
   const card=page.locator('.on-road-card'),rail=page.locator('.on-road-rail');
   await rail.waitFor();
   await map.evaluate(node=>window.__roadTestMap=node);
   const mb=await map.boundingBox(), cb=await card.boundingBox();
   if(height>width){
    assert.ok(mb.height>=height*.69,'portrait map too small: '+JSON.stringify(mb));
    assert.ok(cb.y>=mb.y+mb.height-2,'companion overlaps portrait map');
   }else assert.ok(mb.width>cb.width*1.65,'map should dominate landscape');
   const railControls=await rail.locator('[data-road-key]').evaluateAll(nodes=>nodes.map(button=>{
    const label=button.querySelector('.on-road-key-label'),box=button.getBoundingClientRect();
    return {label:label.textContent,accessible:button.getAttribute('aria-label'),w:box.width,h:box.height,fit:label.scrollWidth<=label.clientWidth+1};
   }));
   assert.equal(railControls.length,6);
   assert.ok(railControls.every(x=>x.w>=44&&x.h>=44&&x.fit&&x.accessible),'rail text and touch targets must fit: '+JSON.stringify(railControls));
   if(lang==='en')assert.equal(railControls[5].accessible,'Diagnostics','short visual label retains full accessible name');
   const artwork=card.locator('.on-road-media-art');
   if(width>height){assert.equal(await artwork.isVisible(),true,'wide music should show reference-inspired decorative artwork');assert.equal(await artwork.getAttribute('aria-hidden'),'true')}
   else assert.equal(await artwork.isVisible(),false,'portrait keeps the map and compact music card');
   if(process.env.TABLOH_ROAD_CAPTURES)await page.screenshot({path:path.join(process.env.TABLOH_ROAD_CAPTURES,width+'-'+height+'-'+lang+'.png'),animations:'disabled'});
   for (const id of ['music','radio','prayer','weather','speed','health']) {
    await rail.locator('[data-road-key='+id+']').click();
    assert.equal(await card.getAttribute('data-road-card'),id);
    if(id!=='music')assert.equal(await artwork.isVisible(),false,id+' must not inherit the music motif');
    assert.equal(await map.evaluate(node=>node===window.__roadTestMap),true);
    assert.equal(await page.locator('body').getAttribute('data-p7-theme'),'luxury');
   }
   await page.reload();await rail.waitFor();
   if(width===390){
    // Export through the actual app and restore to fresh origin storage, not the same localStorage.
    const bootBackup=async tab=>{
     await tab.goto(origin+'/index.html#/home');
     await tab.locator('.onboarding-v05').waitFor();
     await tab.evaluate(async version=>{
      const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('3alTablohDB');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});
      const tx=db.transaction(['vehicles','settings'],'readwrite'),done=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});
      tx.objectStore('vehicles').put({id:'backup-qa',status:'active',make:'MG',model:'HS',year:2026,vehicleKind:'car',currentOdometer:10230,preferredFuel:'بنزين 92'});
      for(const [id,value] of [['activeVehicleId','backup-qa'],['uiIntroVersion',version],['localProfile',{name:'QA',mode:'local'}]])tx.objectStore('settings').put({id,value,updatedAt:'2026-10-01T12:00:00Z'});
      await done;db.close();
     },require('../package.json').version);
     await tab.goto(origin+'/index.html?backup-qa=1#/settings/backup');
     await tab.locator('#export').waitFor();
    };
    const mapPack=(tab,source=null)=>tab.evaluate(source=>new Promise((resolve,reject)=>{
      const req=indexedDB.open('3alTablohDB');req.onerror=()=>reject(req.error);
      req.onsuccess=()=>{
       const db=req.result,tx=db.transaction('settings',source?'readwrite':'readonly'),settings=tx.objectStore('settings');
       const key='offlineRoads:fixture',request=source?settings.put({id:key,value:{source,nodes:[[31,30]]}}):settings.get(key);
       tx.oncomplete=()=>{db.close();resolve(source?true:request.result?.value)};tx.onabort=()=>{db.close();reject(tx.error)};
      };
     }),source);
    const exported=await ctx.newPage();
    await bootBackup(exported);
    await mapPack(exported,'source-fixture');
    const download=exported.waitForEvent('download');
    await exported.locator('#export').click();
    const payload=await fs.readFile(await (await download).path());
    const backup=JSON.parse(payload);
    assert.ok(backup.surfaceAppearance.roadLayout);
    assert.equal(backup.stores.settings.some(row=>row.id.startsWith('offlineRoads:')),false);
    await exported.close();
    const fresh=await browser.newPage({viewport:{width,height},serviceWorkers:'block',reducedMotion:'reduce'});
    await fresh.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
    fresh.on('dialog',dialog=>dialog.accept());
    await bootBackup(fresh);
    await mapPack(fresh,'destination-fixture');
    await fresh.locator('#import').setInputFiles({name:'test-backup.json',mimeType:'application/json',buffer:payload});
    await fresh.waitForFunction(()=>JSON.parse(localStorage.getItem('3al-tabloh:pro-layout:v1')||'null')?.selected==='on-the-road');
    assert.equal(await fresh.evaluate(()=>TablohAppearanceIntegration.loadProfile(localStorage,'drive').theme),'luxury');
    assert.deepEqual(await mapPack(fresh),{source:'destination-fixture',nodes:[[31,30]]});
    await fresh.goto(origin+'/cockpit/index.html?mode=drive');
    await fresh.locator('.on-road-rail').waitFor();
    assert.ok((await fresh.locator('.auto-stage > .auto-nav').boundingBox()).height>=height*.69);
    console.log('Fresh Chromium profile restored Road layout and saved Studio palette and retained local offline maps through real app backup/restore');
    await fresh.close();
   }
   await open();await page.selectOption('[data-pro-layout-focus=pattern]','hybrid');await page.locator('.pro-layout-save').click();
   await rail.waitFor({state:'hidden'});
   assert.equal(await page.locator('body').getAttribute('data-p7-theme'),'luxury');
   console.log(width+'x'+height+' '+lang+': map '+Math.round(mb.height)+'px; 6 direct swaps, Studio coexistence, persistence, rollback');
   await ctx.close();
  }
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
