'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const path=require('node:path'),http=require('node:http');
(async()=>{
 const dist=path.resolve(__dirname,'..',fs.existsSync(path.join(__dirname,'../dist-android/cockpit/index.html'))?'dist-android':'.');
 const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.webp':'image/webp'};
 const server=http.createServer((req,res)=>{
  const filename=path.resolve(dist,'.'+new URL(req.url,'http://localhost').pathname);
  if(!filename.startsWith(dist+path.sep)){res.writeHead(404).end();return}
  fs.readFile(filename,(err,data)=>res.writeHead(err?404:200,{'Content-Type':types[path.extname(filename)]||'application/octet-stream'}).end(err?'Not Found':data));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try {
  browser=await chromium.launch({headless:true,...(process.env.TABLOH_CHROMIUM_EXECUTABLE?{executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']});
  const origin='http://127.0.0.1:'+server.address().port;
  const context=await browser.newContext({viewport:{width:1024,height:350},geolocation:{longitude:31.2,latitude:30.03,accuracy:4},permissions:['geolocation'],serviceWorkers:'block'});
  const page=await context.newPage(),errors=[];page.setDefaultTimeout(10000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{localStorage.setItem('3at-lang','en');
   const listeners=new Map();let seq=0;
   const make=(lon,lat,heading,speed)=>({coords:{longitude:lon,latitude:lat,accuracy:4,heading,speed},timestamp:Date.now()});
   navigator.geolocation.getCurrentPosition=ok=>setTimeout(()=>ok(make(31.2,30.03,90,0)),0);
   navigator.geolocation.watchPosition=ok=>{listeners.set(++seq,ok);setTimeout(()=>ok(make(31.2,30.03,90,0)),0);return seq};
   navigator.geolocation.clearWatch=id=>listeners.delete(id);
   globalThis.activeNavigationWatches=()=>listeners.size;
   globalThis.driveTestFix=(lon,lat,heading,speed)=>{if(!listeners.size)throw Error('No active navigation GPS watch');for(const ok of listeners.values())ok(make(lon,lat,heading,speed))};});
  const testTheme=process.env.TABLOH_VISUAL_THEME;
  if(testTheme){
   const C=require('../design-studio/core.js');
   const profile=C.normalize({surface:'drive',theme:testTheme,display:'dark-blue',...C.composition('drive',testTheme)});
   await page.addInitScript(profile=>localStorage.setItem('3al-tabloh:appearance-active:v1',JSON.stringify({version:1,surfaces:{drive:profile}})),profile);
  }
  page.on('dialog',dlg=>dlg.accept());
  await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  let searches=0,routes=0;
  const start=[31.2,30.03],turn=[31.202,30.03],end=[31.202,30.032];
  await page.route('https://photon.komoot.io/reverse?**',r=>{
   searches++;assert.equal(new URL(r.request().url()).searchParams.get('osm_tag'),'amenity:hospital');
   return r.fulfill({json:{features:[{geometry:{type:'Point',coordinates:end},properties:{osm_key:'amenity',osm_value:'hospital',name:'Fixture Hospital'}}]}});
  });
  await page.route('https://router.project-osrm.org/route/**',r=>{
   routes++;return r.fulfill({json:{code:'Ok',routes:[{distance:420,duration:80,geometry:{type:'LineString',coordinates:[start,turn,end]},
    legs:[{steps:[{name:'A',distance:190,maneuver:{type:'depart',location:start}},{name:'A Very Long Junction Name That Must Not Cover the Navigation Map',distance:230,maneuver:{type:'turn',modifier:'left',location:turn}},{name:'',distance:0,maneuver:{type:'arrive',location:end}}]}]}]}});
  });
  await page.goto(origin+'/roadside/index.html');await page.locator('[data-case=traffic]').click();
  assert.equal(await page.locator('[data-case=traffic]').getAttribute('aria-pressed'),'true');
  await page.getByRole('link',{name:'Nearby hospital'}).click();
  const panel=page.locator('#navigationPanel.tabloh-map-expanded');
  const consent=page.locator('#navigationPanel.tabloh-map-consent-only');
  await consent.getByRole('button',{name:'Show the map'}).waitFor();
  assert.equal(searches,0,'no emergency location request before explicit online consent');
  await consent.getByRole('button',{name:'Show the map'}).click();
  await panel.getByRole('button',{name:/Fixture Hospital/}).click();
  assert.equal(searches,1);assert.equal(routes,0);
  await panel.getByRole('button',{name:'Save destination to favorites'}).click();
  const nickname=panel.locator('.tabloh-nav-picker input[maxlength="64"]');
  await nickname.fill('Saved hospital');await nickname.locator('..').getByRole('button',{name:'Save',exact:true}).click();
  await panel.getByRole('button',{name:'Saved hospital',exact:true}).click();
  const card=page.locator('.auto-nav .nav-compass');
  const endTrip=card.getByRole('button',{name:'End trip',exact:true});
  // The current expanded map uses the planner's explicit Directions and Start actions.
  await panel.getByRole('button',{name:'Directions',exact:true}).click();
  const planStart=panel.locator('.tabloh-full-plan-action');
  await panel.locator('.tabloh-nav-guidance[data-mode=preview]').waitFor();
  await page.waitForFunction(()=>{const b=document.querySelector('.tabloh-full-plan-action');return b?.textContent==='Start'&&!b.hidden&&!b.disabled});
  assert.equal(await card.locator('.drive-map-end-trip').count(),0,'route preview does not offer to end a trip');
  assert.equal(routes,1);await planStart.click();
  await panel.locator('.tabloh-nav-guidance[data-mode=live]').waitFor();
  await panel.locator('.tabloh-nav-turn-icon').waitFor();
  await page.evaluate(()=>driveTestFix(31.20025,30.03,90,8));
  // Give the course filter a distinct timed sample; the initial stationary fix is not a heading.
  await page.waitForTimeout(1000);
  await page.evaluate(()=>driveTestFix(31.20033,30.03,90,8));
  await panel.locator('.tabloh-vehicle-marker .tabloh-vehicle-arrow:not([hidden])').waitFor();
  const compass=panel.locator('.tabloh-map-compass');
  assert.equal(await compass.getAttribute('aria-pressed'),'true');
  await page.waitForFunction(()=>Math.abs((document.querySelector('.tabloh-map-compass-needle')?.style.transform.match(/[-.\d]+(?=deg)/)?.[0]||0))>10);
  // Voice/GPS messages can be nonempty during guidance. Physical Leaflet controls
  // stay on the left even when the document switches writing direction.
  for(const dir of ['rtl','ltr'])for(const [width,height] of [[320,568],[640,240],[1024,350]]){
   await page.setViewportSize({width,height});
   const layout=await panel.evaluate((el,dir)=>{
    document.documentElement.dir=dir;
    const status=el.querySelector('.tabloh-nav-status');
    status.textContent='الصوت غير متاح؛ استخدم الإرشادات المكتوبة.';
    const rect=selector=>el.querySelector(selector).getBoundingClientRect();
    const separate=(a,b)=>a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top;
    return separate(status.getBoundingClientRect(),rect('.tabloh-nav-map-tools'))&&
     separate(rect('.tabloh-nav-guidance'),rect('.tabloh-map-compass'))&&
     separate(rect('.tabloh-nav-guidance'),rect('.tabloh-nav-map-tools'))&&
     rect('.tabloh-nav-guidance').width<=256&&rect('.tabloh-nav-guidance').height<=94;
   },dir);
   assert.ok(layout,dir+' '+width+'×'+height+' map controls cover guidance or status');
  }
  const tapHighlight=await panel.locator('.tabloh-map').evaluate(node=>getComputedStyle(node).webkitTapHighlightColor);
  assert.equal(tapHighlight,'rgba(0, 0, 0, 0)');
  if(process.env.TABLOH_MENU_CAPTURES)await page.screenshot({path:path.join(process.env.TABLOH_MENU_CAPTURES,'compact-turn-1024.png')});
  assert.equal(await compass.isDisabled(),true,'heading-up is locked during guidance');
  assert.equal(await page.evaluate(()=>TablohPlatform.handleBack()),'map-card');
  await panel.waitFor({state:'hidden'});
  for(const [width,height] of [[320,568],[1024,350]]){
   await page.setViewportSize({width,height});
   await endTrip.waitFor();
   assert.equal(await endTrip.evaluate(button=>{
    const a=button.getBoundingClientRect(),b=button.parentElement.getBoundingClientRect();
    const cue=button.parentElement.querySelector('.drive-next-turn')?.getBoundingClientRect();
    return a.height>=44&&a.left>=b.left&&a.right<=b.right&&a.top>=b.top&&a.bottom<=b.bottom
     &&(!cue||a.bottom<=cue.top||a.top>=cue.bottom||a.right<=cue.left||a.left>=cue.right);
   }),true,'End trip must fit inside the map and avoid the instruction '+width+'×'+height);
   await endTrip.click({trial:true});
  }
  await endTrip.click();
  await page.waitForFunction(()=>!document.querySelector('#navJourney').classList.contains('tabloh-guiding'));
  await endTrip.waitFor({state:'hidden'});
  assert.equal(await page.locator('#navigationPanel').evaluate(p=>p.open),false,'ending the trip must not reopen the full map');
  assert.equal(await card.getAttribute('data-route-phase'),'preview');
  await page.locator('.auto-nav [data-nav-expand-map]').click();
  await panel.waitFor();
  await page.waitForFunction(()=>activeNavigationWatches()===0);
  // Stop releases the watch. Recenter explicitly requests a fresh stationary fix.
  await panel.locator('.tabloh-map-location-control').getByRole('button',{name:'My location',exact:true}).click();
  await page.waitForFunction(()=>activeNavigationWatches()>0);
  await compass.waitFor();
  await page.waitForFunction(()=>!document.querySelector('.tabloh-map-compass')?.disabled);
  if(await compass.getAttribute('aria-pressed')==='true')await compass.click();
  assert.equal(await compass.getAttribute('aria-pressed'),'false');
  await compass.click();assert.equal(await compass.getAttribute('aria-pressed'),'true');
  await panel.locator('.leaflet-control-zoom-in').click();await panel.locator('.tabloh-map-location-control').getByRole('button',{name:'My location',exact:true}).click();
  assert.equal(await page.evaluate(()=>TablohPlatform.handleBack()),'map-card');await panel.waitFor({state:'hidden'});await page.locator('.auto-nav').waitFor();
  assert.deepEqual(errors,[]);console.log('PASS roadside choice, nearby search, favorite, route preview, Start, turn, compass, zoom, recenter, Stop and Android Back with synthetic GPS and services.');
 } finally {await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
