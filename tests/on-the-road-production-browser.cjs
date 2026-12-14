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
   const ctx=await browser.newContext({viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'block',userAgent:'3al-Tabloh (+https://github.com/drkarimelshenawy/3al-Tabloh)'});
   const page=await ctx.newPage();
   page.setDefaultTimeout(12000);
   let tiles=0;
   await ctx.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(process.env.TABLOH_ROAD_LIVE_MAP&&u.hostname==='tile.openstreetmap.org'){
     tiles++;
     const tile='<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#e9eee3"/><path d="M-32 0l186 256M61 0l149 256M0 80l256 65M0 150l256 65" fill="none" stroke="#c8d2ca" stroke-width="3"/></svg>';
     return r.fulfill({contentType:'image/svg+xml',body:tile});
    }
    return u.origin===origin?r.continue():r.abort();
   });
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
   assert.equal(await page.locator('.on-road-name').textContent(),lang==='ar'?'عَ الطريق':'On the Road');
   const header=await page.locator('.runtime-bar.auto-status').evaluate(el=>{
    const selectors=['.on-road-name','.auto-clock','.auto-signals',':scope > button'];
    const r=el.getBoundingClientRect();
    const parts=selectors.map(sel=>el.querySelector(sel).getBoundingClientRect());
    const inside=parts.every(x=>x.width>0&&x.height>0&&x.x>=r.x-1&&x.y>=r.y-1&&x.right<=r.right+1&&x.bottom<=r.bottom+1);
    const touch=el.querySelector(':scope > button');
    const b=touch.getBoundingClientRect();
    const hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
    return {inside, row:parts.every((x,i)=>i===0||parts[i-1].right<=x.left+1),
     exit:b.height>=44&&b.width>=44&&(hit===touch||touch.contains(hit)),
     duplicate:getComputedStyle(el.querySelector('.drive-reference-brand')).display!=='none'};
   });
   assert.deepEqual(header,{inside:true,row:true,exit:true,duplicate:false},'Road header keeps the title, clock, signals and Exit in one usable row');

   await map.evaluate(node=>window.__roadTestMap=node);
   const empty=map.locator('.on-road-map-empty');
   assert.equal(await empty.textContent(),lang==='ar'?'مفيش معاينة للمسار':'No route preview');
   assert.ok(await empty.isVisible(),'empty map must show an honest placeholder');
   const modes=await map.locator('.nav-compass').evaluate(preview=>{
    const hint=preview.querySelector('.on-road-map-empty');
    const shown=()=>getComputedStyle(hint).display!=='none';
    const placeholderArrow=preview.querySelector(':scope > svg:not(.drive-route-line)');
    const arrowHidden=!placeholderArrow||getComputedStyle(placeholderArrow).display==='none';
    const route=document.createElementNS('http://www.w3.org/2000/svg','svg');
    route.classList.add('drive-route-line');
    preview.append(route);const onRoute=shown();route.remove();
    const was=preview.dataset.liveMap;
    preview.dataset.liveMap='true';const live=shown();
    if(was===undefined)delete preview.dataset.liveMap;else preview.dataset.liveMap=was;
    return {arrowHidden,onRoute,live,empty:shown()};
   });
   assert.deepEqual(modes,{arrowHidden:true,onRoute:false,live:false,empty:true},'placeholder disappears for a real renderer or route owner');
   const mb=await map.boundingBox(), cb=await card.boundingBox();
   if(height>width){
    assert.ok(mb.height>=height*.69,'portrait map too small: '+JSON.stringify(mb));
    assert.ok(cb.y>=mb.y+mb.height-2,'companion overlaps portrait map');
    const rb=await rail.boundingBox();
    assert.ok(rb.y>=cb.y+cb.height-1,'portrait card sits directly above the app shortcut row');
    const db=await page.locator('.auto-dock').boundingBox();
    assert.ok(rb.y+rb.height<=db.y+1,'main portrait actions remain above the lower dock '+JSON.stringify({rb,db,mb,cb}));
    const trip=await page.locator('.portrait-trip-bar').evaluate(el=>{
     const stage=el.closest('.auto-stage'), r=el.getBoundingClientRect();
     const boxes=[...el.querySelectorAll(':scope > button')].filter(n=>n.getClientRects().length).map(n=>n.getBoundingClientRect());
     const full=boxes.length>=2&&boxes.every(b=>b.height>=44&&b.top>=r.top-1&&b.bottom<=r.bottom+1);
     stage.scrollTop=stage.scrollHeight;
     const visible=el.getBoundingClientRect().bottom<=stage.getBoundingClientRect().bottom+1;
     stage.scrollTop=0;
     return {full,visible};
    });
    assert.deepEqual(trip,{full:true,visible:true},'portrait trip buttons remain full-sized and reachable below the map');

   }else assert.ok(mb.width>cb.width*1.65,'map should dominate landscape');
   const railControls=await rail.locator('[data-road-key]').evaluateAll(nodes=>nodes.map(button=>{
    const label=button.querySelector('.on-road-key-label'),box=button.getBoundingClientRect();
    return {label:label.textContent,accessible:button.getAttribute('aria-label'),w:box.width,h:box.height,fit:label.scrollWidth<=label.clientWidth+1};
   }));
   assert.equal(railControls.length,6);
   assert.equal(await rail.locator('.on-road-speed').isVisible(),false,'duplicate speed chip is not part of the app row');
   const gear=map.locator('.on-road-settings');
   const gb=await gear.boundingBox();
   assert.ok(await gear.locator('svg').isVisible(),'the settings icon itself must be visible');
   assert.ok(gb.width>=44&&gb.height>=44,'Road settings must be a full-size touch target');
   await gear.click();
   assert.equal(await settings.evaluate(x=>x.open),true,'map gear opens existing Drive settings');
   await settings.evaluate(x=>x.open=false);
   const appDock=page.locator('.auto-dock [data-auto-action=apps]');
   await appDock.click();
   const apps=page.locator('#driveAppsPanel');
   assert.equal(await apps.evaluate(x=>x.open),true,'existing All Apps remains reachable');
   await apps.evaluate(x=>x.open=false);
   await card.locator('.on-road-source').click();
   const localMedia=page.locator('.smart-media-dialog');
   assert.equal(await localMedia.evaluate(x=>x.open),true,'empty Road media uses the existing source screen');
   if(process.env.TABLOH_ROAD_REAL_MEDIA&&width===390){
    await localMedia.getByRole('button',{name:/اختيار ملف صوتي|Choose a local audio file/}).click();
    const wave=Buffer.alloc(44+8000*8*2);wave.write('RIFF');wave.writeUInt32LE(wave.length-8,4);wave.write('WAVEfmt ',8);wave.writeUInt32LE(16,16);wave.writeUInt16LE(1,20);wave.writeUInt16LE(1,22);wave.writeUInt32LE(8000,24);wave.writeUInt32LE(16000,28);wave.writeUInt16LE(2,32);wave.writeUInt16LE(16,34);wave.write('data',36);wave.writeUInt32LE(wave.length-44,40);
    await page.locator('#mediaLocalFile').setInputFiles({name:'Road sample.wav',mimeType:'audio/wav',buffer:wave});
    await page.waitForFunction(()=>document.querySelector('#mediaPlayer').duration===8);
    await page.waitForFunction(()=>document.querySelector('.on-road-value')?.textContent==='Road sample.wav');
    const sourcePanel=page.locator('#localMediaPanel');
    if(await sourcePanel.evaluate(x=>x.open))await sourcePanel.locator('.runtime-close').click();
    const realPlay=card.locator('.on-road-transport:not(.on-road-source)');
    if(!await page.locator('#mediaPlayer').evaluate(x=>x.paused))await realPlay.click();
    await page.waitForFunction(()=>document.querySelector('#mediaPlayer').paused);
    await realPlay.click();
    await page.waitForFunction(()=>!document.querySelector('#mediaPlayer').paused);
    await realPlay.click();
    await page.waitForFunction(()=>document.querySelector('#mediaPlayer').paused);
    console.log('Real local WAV loaded from Road source; same player plays and pauses in the Road card');
   }else await localMedia.evaluate(x=>x.close());
   assert.equal(await rail.locator('[aria-pressed=true]').evaluate(x=>getComputedStyle(x).color),'rgb(115, 241, 172)');
   if(width>height)assert.ok((await rail.boundingBox()).y>=mb.y+mb.height-2,'wide shortcuts belong to the horizontal bottom strip');
   assert.ok(railControls.every(x=>x.w>=44&&x.h>=44&&x.fit&&x.accessible),'rail text and touch targets must fit: '+JSON.stringify(railControls));
   if(lang==='en')assert.equal(railControls[5].accessible,'Diagnostics','short visual label retains full accessible name');
   const artwork=card.locator('.on-road-media-art');
   if(width>height){assert.equal(await artwork.isVisible(),true,'wide music should show reference-inspired decorative artwork');assert.equal(await artwork.getAttribute('aria-hidden'),'true')}
   else assert.equal(await artwork.isVisible(),false,'portrait keeps the map and compact music card');
   if(process.env.TABLOH_ROAD_CAPTURES)await page.screenshot({path:path.join(process.env.TABLOH_ROAD_CAPTURES,width+'-'+height+'-'+lang+'.png'),animations:'disabled'});
   // Recorded-shaped, synthetic navigation input only in this isolated browser.
   // The production card projects the geometry and renders the turn itself.
   const preview=map.locator('.nav-compass');
   const turn=map.locator('.drive-next-turn'),line=map.locator('.drive-route-path');
   const sendRoute=phase=>page.evaluate(({phase,lang})=>{
    const points=window.__roadTestRoute??=[{lat:30.4607,lon:31.0256},{lat:30.4719,lon:31.0302},{lat:30.4922,lon:31.0471}];
    window.dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{
     phase,points,routeIndex:1,turnKey:'fixture-1',turnDirection:'right',
     instruction:lang==='ar'?'انعطف يمينًا عند شارع الكورنيش':'Turn right at Corniche Street',
     distanceLabel:lang==='ar'?'٣٥٠ م':'350 m',tripLabel:lang==='ar'?'١٢ د · ٤٫٣ كم':'12 min · 4.3 km'
    }}));
   },{phase,lang});
   await sendRoute('guidance');
   await turn.waitFor();
   assert.equal(await empty.isVisible(),false);
   assert.equal(await line.evaluate(x=>getComputedStyle(x).stroke),'rgb(115, 241, 172)');
   assert.equal(await preview.locator('.drive-route-completed').getAttribute('visibility'),'visible');
   assert.match(await turn.locator('.drive-next-turn-words').textContent(),lang==='ar'?/الكورنيش/:/Corniche/);
   const routePosition=await turn.boundingBox(), toolsPosition=await map.locator('.navigation-tools').boundingBox(), mapPosition=await preview.boundingBox();
   assert.ok(routePosition.y>=mapPosition.y&&routePosition.y+routePosition.height<=mapPosition.y+mapPosition.height,'turn stays inside map');
   assert.ok(routePosition.y>=toolsPosition.y+toolsPosition.height||routePosition.y+routePosition.height<=toolsPosition.y,'turn and map tools must not overlap');
   const routeHandle=await line.elementHandle();
   if(process.env.TABLOH_ROAD_CAPTURES)await page.screenshot({path:path.join(process.env.TABLOH_ROAD_CAPTURES,'route-fixture-'+width+'-'+height+'-'+lang+'.png'),animations:'disabled'});
   for (const id of ['music','radio','prayer','weather','speed','health']) {
    await rail.locator('[data-road-key='+id+']').click();
    assert.equal(await card.getAttribute('data-road-card'),id);
    if(id==='radio'){
     const radio=page.locator('#media-radio-panel'),radioMedia=page.locator('#localMediaPanel');
     await card.locator('.on-road-source').click();
     assert.equal(await radio.evaluate(x=>x.open),true,'Radio source opens the existing station selector');
     assert.equal(await radioMedia.evaluate(x=>x.open),true);
     assert.equal(await page.locator('#mediaPlayer').evaluate(x=>x.dataset.kind==='radio'),false,'opening the source must not start a stream');
     await radioMedia.locator('.runtime-close').click();
    }
    if(id!=='music')assert.equal(await artwork.isVisible(),false,id+' must not inherit the music motif');
    assert.equal(await map.evaluate(node=>node===window.__roadTestMap),true);
    assert.equal(await line.evaluate((node,original)=>node===original,routeHandle),true,'companion changes cannot rebuild the route');
    assert.equal(await turn.isVisible(),true,'the next turn stays visible when switching companions');
    assert.equal(await page.locator('body').getAttribute('data-p7-theme'),'luxury');
   }
   await sendRoute('waiting');
   assert.equal(await turn.isVisible(),false,'waiting for GPS clears stale instruction');
   assert.equal(await empty.isVisible(),false,'waiting does not flash placeholder over a known route');
   await sendRoute('idle');
   assert.equal(await line.count(),0);assert.equal(await empty.isVisible(),true);
   await routeHandle.dispose();
   if(process.env.TABLOH_ROAD_LIVE_MAP){
    // Exercise the actual Leaflet constructor, tile layer, render canvas and map controls.
    // Keep location and tiles isolated; no requests leave this browser fixture.
    await page.evaluate(()=>{
     const old=window.L.polyline;
     window.__roadFixtureLayers=[];
     window.L.polyline=function(...args){const line=old.apply(this,args);window.__roadFixtureLayers.push(line);return line;};
     const gps=()=>{const fix={lat:30.4607,lon:31.0256,accuracy:5,heading:42,timestamp:Date.now()};window.dispatchEvent(new CustomEvent('tabloh-gps-fix',{detail:{phase:'tracking',fix,mapFix:fix}}));};
     window.__roadFixtureFix=gps;
     window.__roadTestRoute=[{lat:30.4607,lon:31.0256},{lat:30.4612,lon:31.0259},{lat:30.4618,lon:31.0265},{lat:30.4622,lon:31.0263}];
     gps();
    });
    page.on('dialog',dialog=>dialog.accept());
    await map.locator('[data-nav-live-toggle]').click();
    await page.evaluate(()=>window.__roadFixtureFix());
    const live=map.locator('.cockpit-v4-map.leaflet-container');
    await live.waitFor();
    await live.locator('.leaflet-tile-loaded').first().waitFor();
    assert.ok(tiles>0,'real Leaflet requested isolated visible tiles');
    assert.match(await live.locator('.leaflet-control-attribution').textContent(),/OpenStreetMap/);
    await sendRoute('guidance');
    await page.waitForFunction(()=>window.__roadFixtureLayers.some(l=>{
     if(l.options.color!=='#73f1ac'||!l._map)return false;
     const canvas=l._renderer?._container;
     if(typeof canvas?.getContext!=='function'||!canvas.width||!canvas.height)return false;
     const bytes=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
     for(let i=0;i<bytes.length;i+=4)if(bytes[i]===115&&bytes[i+1]===241&&bytes[i+2]===172&&bytes[i+3]>128)return true;
     return false;
    }),undefined,{timeout:7000});
    assert.equal(await empty.isVisible(),false);
    assert.equal(await map.locator('.drive-route-line').isVisible(),false,'live renderer replaces the projected SVG');
    const zoom=live.locator('.leaflet-control-zoom'), cue=await turn.boundingBox(), controls=await zoom.boundingBox();
    assert.ok(cue.x+cue.width<=controls.x||controls.x+controls.width<=cue.x||cue.y+cue.height<=controls.y||controls.y+controls.height<=cue.y,'live zoom and turn cue cannot overlap '+JSON.stringify({cue,controls}));
    const zoomButtons=await zoom.locator('a').evaluateAll(elements=>elements.map(n=>n.getBoundingClientRect().toJSON()));
    assert.equal(zoomButtons.length,2);
    assert.ok(zoomButtons.every(b=>b.width>=44&&b.height>=44),'zoom buttons must remain 44px');
    const handle=await live.elementHandle();
    await rail.locator('[data-road-key=music]').click();
    await rail.locator('[data-road-key=radio]').click();
    assert.equal(await live.evaluate((x,before)=>x===before,handle),true,'switching companions must preserve live map');
    if(process.env.TABLOH_ROAD_CAPTURES)await page.screenshot({path:path.join(process.env.TABLOH_ROAD_CAPTURES,'leaflet-fixture-'+width+'-'+height+'-'+lang+'.png'),animations:'disabled'});
    await page.evaluate(()=>{document.body.dataset.drivingSafety='active';window.dispatchEvent(new CustomEvent('tabloh-speed',{detail:{kmh:52}}));});
    assert.equal(await zoom.isVisible(),false,'driving lock still protects map controls');
    await page.evaluate(()=>{delete document.body.dataset.drivingSafety;window.dispatchEvent(new CustomEvent('tabloh-speed',{detail:{kmh:0}}));});
    await sendRoute('idle');
    await map.locator('[data-nav-live-toggle]').click();
    await live.waitFor({state:'hidden'});
    await handle.dispose();
    assert.equal(await empty.isVisible(),true,'disabling live map returns to the honest empty state');
    console.log(width+'x'+height+': isolated Leaflet tiles, mint Canvas route, same live map and driving lock');
   }
   await page.reload();await rail.waitFor();
   if(width===390&&!process.env.TABLOH_ROAD_SKIP_BACKUP){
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
   assert.equal(await gear.isVisible(),false,'Road settings shortcut never leaks into another layout');
   assert.equal(await page.locator('body').getAttribute('data-p7-theme'),'luxury');
   console.log(width+'x'+height+' '+lang+': map '+Math.round(mb.height)+'px; 6 direct swaps, Studio coexistence, persistence, rollback');
   await ctx.close();
  }
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
