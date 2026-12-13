'use strict';
/* Browser-level portrait AutoHome regression checks against the real cockpit entry. */
const assert=require('node:assert/strict'),{createServer}=require('node:http');
const {readFile}=require('node:fs/promises'),path=require('node:path');
const {chromium}=require('playwright');
const app=path.resolve(process.env.TABLOH_TEST_ROOT||path.resolve(__dirname,'..'));
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{
 try {
  const name=new URL(req.url,'http://localhost').pathname;
  const file=path.resolve(app,'.'+name);
  if(!file.startsWith(app+path.sep))return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(await readFile(file));
 }catch{
  if(!res.headersSent)res.writeHead(404);
  res.end();
 }
});
const close=(a,b)=>Math.abs(a-b)<3;
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.TABLOH_CHROMIUM_EXECUTABLE?{executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE}:{})});
  for(const [width,height,lang] of [[320,568,'ar'],[390,844,'en'],[768,1024,'ar']]){
   const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'block'});
   await page.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
   await page.addInitScript(({lang})=>{
    localStorage.setItem('3at-lang',lang);
    localStorage.setItem('3al-tabloh:cockpit:guide:v1:autohome','done');
    localStorage.setItem('3al-tabloh:autohome:prayer-place:v1',JSON.stringify({kind:'city',id:'cairo'}));
    localStorage.setItem('3al-tabloh:drive:favorites:v1',JSON.stringify([{packageName:'com.spotify.music',label:'Spotify'}]));
   },{lang});
   await page.goto(origin+'/cockpit/index.html?mode=autohome');
   await page.locator('.auto-stage').waitFor({state:'visible'});
   await page.locator('.auto-status .standby-open').waitFor({state:'visible'});
   await page.locator('#autoFavorites .precision-favorite-list button').first().waitFor({state:'visible'});
   await page.evaluate(()=>document.fonts.ready.then(()=>true));
   const layout=await page.evaluate(()=>{
    const measure=selector=>{
     const node=document.querySelector(selector),r=node.getBoundingClientRect();
     return {x:r.left,y:r.top,w:r.width,h:r.height,right:r.right,bottom:r.bottom,visible:!!r.width&&!!r.height};
    };
    return Object.fromEntries(Object.entries({header:'.auto-status',title:'.auto-status > strong',drive:'.precision-drive-entry',standby:'.standby-open',signals:'.auto-signals',
     stage:'.auto-stage',nav:'.auto-nav',clock:'.precision-home-clock',car:'.auto-vehicle',media:'.auto-media',
     track:'#autoTrack',playback:'#autoPlayback',play:'.auto-transport [data-auto-action=play]',fav:'#autoFavorites',dock:'.precision-sidebar',oldDock:'.auto-dock'}).map(([id,s])=>[id,measure(s)]));
   });
   const {header,title,drive,standby,signals,stage,nav,clock,car,media,fav,dock,track,playback,play,oldDock}=layout;
   assert.ok(header.h<=54,'header must stay in one compact row');
   assert.ok([title,drive,standby,signals].every(x=>x.visible&&x.y>=header.y&&x.bottom<=header.bottom+1),'all header actions share the row');
   assert.ok(nav.y<=clock.y&&close(nav.w,stage.w)&&nav.h>=100,'map owns the leading full-width slot');
   assert.ok(close(clock.y,car.y)&&close(clock.h,car.h)&&clock.right<=car.x+1,'fixed clock and vehicle pair shares one row');
   assert.ok(media.y>=car.bottom&&close(media.w,stage.w)&&play.h>=44&&play.w>=44,'music is full width with usable playback');
   assert.ok(track.visible&&playback.visible&&track.bottom<=playback.y+1&&close(track.x,playback.x),'track and playback details share one column without overlap');
   assert.ok(fav.w>=44&&fav.w<stage.w*.6&&fav.bottom<=dock.y+1,'one pin does not stretch into a full card');
   assert.ok(dock.bottom<=height&&dock.y>=stage.bottom-1&&!oldDock.visible,'only the visible dock occupies the bottom row');
   assert.ok(Object.values(layout).filter(x=>x.visible).every(x=>x.x>=-1&&x.right<=width+1),'no horizontal clipping at '+width);
   await page.locator('.navigation-tools [data-auto-action=navigation]').click();
   await page.locator('#navigationPanel').evaluate(el=>{if(!el.open)throw Error('navigation action did not open settings');el.open=false});
   await page.locator('.standby-open').click();
   await page.locator('.tabloh-standby[open]').waitFor({state:'visible'});
   await page.keyboard.press('Escape');
   await page.locator('.tabloh-standby[open]').waitFor({state:'hidden'});
   await page.locator('.precision-sidebar [data-auto-action=settings]').click();
   await page.locator('#driveLauncherPanel [data-settings-section=visual]').click();
   await page.locator('.autohome-card-config').click();
   const editor=page.locator('.autohome-card-editor');
   await editor.locator('[data-slot=clock]').click();
   await editor.locator('input[value=prayer]').check();
   await editor.locator('[data-slot=vehicle]').click();
   await editor.locator('input[value=weather]').check();
   await editor.getByRole('button',{name:lang==='en'?'Save':'حفظ',exact:true}).click();
   await editor.waitFor({state:'hidden'});
   const settings=page.locator('#driveLauncherPanel');
   if(await settings.evaluate(el=>el.open))await settings.locator('.runtime-close').click();
   await page.locator('[data-autohome-slot=clock] .autohome-prayer-card').waitFor({state:'visible'});
   await page.locator('[data-autohome-slot=vehicle] .ah-weather').waitFor({state:'visible'});
   const persisted=await page.evaluate(()=>JSON.parse(localStorage.getItem('3al-tabloh:autohome:cards:v1')));
   assert.equal(persisted.clock,'prayer');
   assert.equal(persisted.vehicle,'weather');
   const [fixedClock,fixedVehicle]=await Promise.all([page.locator('.precision-home-clock').boundingBox(),page.locator('.auto-vehicle').boundingBox()]);
   assert.ok(close(clock.y,fixedClock.y)&&close(car.y,fixedVehicle.y)&&close(clock.w,fixedClock.width)&&close(car.w,fixedVehicle.width),'replacements do not move or resize each slot');
   if(process.env.TABLOH_CAPTURE_DIR)await page.screenshot({path:path.join(process.env.TABLOH_CAPTURE_DIR,'autohome-'+width+'x'+height+'-'+lang+'.png')});
   await page.setViewportSize({width:844,height:390});
   await page.waitForFunction(()=>document.querySelector('.auto-nav').getBoundingClientRect().top<=document.querySelector('.precision-home-clock').getBoundingClientRect().bottom);
   assert.notEqual(await page.locator('.auto-stage').evaluate(el=>getComputedStyle(el).gridTemplateAreas),'"navigation navigation" "clock vehicle" "media media" "favorites favorites"','rotation gets the untouched landscape template');
   await page.close();
  }
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
 console.log('PASS AutoHome portrait shell, map and operating actions, compact favorite, landscape isolation');
})().catch(e=>{console.error(e);process.exitCode=1});
