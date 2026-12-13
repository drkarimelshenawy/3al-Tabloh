'use strict';
// GPS replay for test only; intercept routing and tiles so no fix leaves Chromium.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const scripts=['assets/vendor/leaflet/leaflet.js','assets/vendor/leaflet-rotate/leaflet-rotate.js','cockpit/map-heading.js','cockpit/navigation-core.js','cockpit/routing-service.js','cockpit/hybrid-navigation.js','cockpit/cockpit-v4.js'];
const styles=['assets/vendor/leaflet/leaflet.css','cockpit/hybrid-navigation.css','cockpit/map-heading.css','cockpit/cockpit-v4.css'];
const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><style>.nav-compass{position:relative; display:block;width:100%;height:280px}.cockpit-v4-map{height:270px}body{margin:0}#navJourney{height:80vh}</style>${styles.map(p=>'<link rel="stylesheet" href="/'+p+'">').join('')}</head><body data-runtime="drive"><div class="auto-nav precision-ui"><div><div class="nav-compass"></div></div></div><button id="gpsStart"></button><details id="navigationPanel"><summary>Navigation</summary><div id="navJourney"></div><div id="navSettings"><input id="navDestination"><select id="navMode"><option value="driving">Drive</option></select><input id="navAvoidTolls"><input id="navAvoidHighways"></div></details>${scripts.map(p=>'<script src="/'+p+'"></script>'+(p.endsWith('/leaflet.js')?'<script>window.maps=[]; L.Map.addInitHook(function(){maps.push(this)})</script>':'')).join('')}</body></html>`;
const loc=[[31,30],[31,29.9992],[31.0008,29.9992],[31.0018,29.9992]];
const routed={distance:270,duration:40,geometry:{type:'LineString',coordinates:loc},legs:[{steps:[
 {name:'South Rd',maneuver:{type:'depart',location:loc[0]}},{name:'East Rd',maneuver:{type:'turn',modifier:'left',location:loc[1]}},{name:'End',maneuver:{type:'arrive',location:loc[3]}}
 ]}]};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 const page=await browser.newPage({hasTouch:true,viewport:{width:420,height:860},reducedMotion:process.env.REDUCED_MOTION||'reduce',userAgent:'3al-Tabloh (+https://github.com/drkarimelshenawy/3al-Tabloh)'});
 page.setDefaultTimeout(4000); const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE:',e.message)});page.on('dialog',d=>d.accept());
 const photonRequests=[];let windowTileDelay=0;
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url()),n=u.pathname.slice(1);
  if(u.hostname==='test.invalid'&&n==='')return r.fulfill({body:html,contentType:'text/html'});
  if(u.hostname==='test.invalid'&&[...scripts,...styles].includes(n))return r.fulfill({body:fs.readFileSync(n),contentType:n.endsWith('.js')?'application/javascript; charset=utf-8':'text/css; charset=utf-8'});
  if(u.hostname==='photon.komoot.io'){
   photonRequests.push(Object.fromEntries(u.searchParams));
   const place=(name,city,coordinates)=>({properties:{name,city},geometry:{type:'Point',coordinates}});
   return r.fulfill({json:{features:u.searchParams.get('q')==='شل دمنهور'?[place('شل','القاهرة',[31.0001,30]),place('شِل','دمنهور',[30.47,31.04])]:[]}});
  }
  if(u.hostname==='tile.openstreetmap.org'){await new Promise(resolve=>setTimeout(resolve,windowTileDelay));return r.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64')});}
  if(u.hostname==='router.project-osrm.org')return r.fulfill({json:{code:'Ok',routes:[routed]}});
  return r.fulfill({status:404,body:''});
 });
 await page.addInitScript(()=>{
  window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'android'};
  window.TablohGpsScreen={startIfGranted(){},acquireNavigation(){},releaseNavigation(){}};
  localStorage.setItem('3al-tabloh:cockpit-live-map:v1','yes');
  localStorage.setItem('3al-tabloh:map-orientation:v1','north');
  localStorage.setItem('3al-tabloh:online-map-consent:v2','accepted');
  window.addEventListener('tabloh-drive-navigation-summary',e=>window.report=e.detail);
  window.fix=(lat,lon,heading)=>{const fix={lat,lon,heading,accuracy:4,timestamp:Date.now()};window.dispatchEvent(new CustomEvent('tabloh-gps-fix',{detail:{phase:'tracking',kmh:36,fix,mapFix:fix}}))};
 });
 await page.goto('http://test.invalid/',{timeout:5000});
 await page.evaluate(()=>document.dispatchEvent(new Event('tabloh-cockpit-ready')));
 await page.evaluate(()=>document.dispatchEvent(new CustomEvent('tabloh-drive-live-card-toggle')));
 await page.evaluate(()=>fix(30,31,180));
 const compact=page.locator('.cockpit-v4-map');
 await compact.locator('.tabloh-vehicle-marker').waitFor();
 assert.equal(await compact.locator('.tabloh-vehicle-arrow').evaluate(e=>e.style.transform),'rotate(180deg)');
 const assertLocationIcon=async control=>{
  assert.equal((await control.textContent()).trim(),'');
  assert.equal(await control.locator('svg[aria-hidden="true"] circle').count(),2);
  assert.equal(await control.evaluate(e=>getComputedStyle(e,'::after').content),'none');
 };
 const compactLocation=compact.getByRole('button',{name:'My location',exact:true,includeHidden:true});
 await assertLocationIcon(compactLocation);
 await page.evaluate(()=>document.dispatchEvent(new CustomEvent('tabloh-open-navigation-map')));
 const full=page.locator('#navigationPanel .tabloh-map');
 await full.waitFor({state:'visible'});
 await page.evaluate(()=>document.querySelector('#navJourney button.tabloh-map-destination').click());
 await page.evaluate(()=>Array.from(document.querySelectorAll('button')).find(e=>e.textContent==='Choose on map').click());
 await assertLocationIcon(full.getByRole('button',{name:'My location',exact:true,includeHidden:true}));
 await full.getByRole('button',{name:'My location',exact:true,includeHidden:true}).evaluate(e=>e.click());
 await page.waitForTimeout(50);
 await page.evaluate(()=>fix(30,31,180));
 await full.locator('.tabloh-vehicle-marker').waitFor();
 assert.equal(await full.locator('.tabloh-vehicle-arrow').evaluate(e=>e.style.transform),'rotate(180deg)');
 await page.evaluate(()=>{const b=document.querySelector('#navJourney button.tabloh-map-destination');if(b.getAttribute('aria-expanded')!=='true')b.click()});
 await page.locator('#navDestination').evaluate(input=>{input.value='شِل دمنهور';input.dispatchEvent(new Event('input',{bubbles:true}))});
 await page.getByRole('button',{name:'Search destination',exact:true,includeHidden:true}).evaluate(e=>e.click());
 const found=page.locator('.tabloh-nav-results button').first();
 await found.waitFor({state:'visible'});
 assert.match(await found.textContent(),/شِل · دمنهور/);
 assert.deepEqual(photonRequests.map(x=>[x.q,x.lon,x.lat,x.limit]),[['شِل دمنهور',undefined,undefined,'24'],['شل دمنهور',undefined,undefined,'24']]);
 await found.click();
 assert.match(await page.locator('#navDestination').inputValue(),/دمنهور/);
 await page.evaluate(()=>{const b=document.querySelector('#navJourney button.tabloh-map-destination');if(b.getAttribute('aria-expanded')==='true')b.click()});
 await page.evaluate(()=>maps[1].fire('click',{latlng:L.latLng(29.9992,31.0018)}));
 assert.equal(await page.locator('#navDestination').inputValue(),'29.999200,31.001800');
 await page.evaluate(()=>Array.from(document.querySelectorAll('button')).find(e=>e.textContent==='Preview route').click());
 await page.waitForFunction(()=>report?.phase==='preview').catch(async e=>{console.log(await page.locator('.tabloh-nav-status').textContent(),await page.evaluate(()=>window.report));throw e});
 await page.evaluate(()=>Array.from(document.querySelectorAll('button')).find(e=>e.textContent==='Start guidance').click());
 await page.waitForFunction(()=>report?.phase==='guidance');
 await page.context().setOffline(true);
 await page.waitForFunction(()=>document.querySelector('.tabloh-nav-status')?.textContent.includes('following the current route'));
 assert.equal(await page.evaluate(()=>report?.phase),'guidance');
 await page.context().setOffline(false);
 await page.waitForFunction(()=>[...document.querySelectorAll('#navigationPanel .leaflet-tile')].some(img=>img.naturalWidth>0));
 windowTileDelay=800;
 await page.evaluate(()=>fix(29.99955,31,180));
 await page.waitForFunction(()=>report.routeIndex>0);
 await page.evaluate(()=>fix(29.99918,31.00032,90));
 await page.waitForFunction(()=>report.instruction!=='Turn left · East Rd'&&report.routeIndex>1);
 const arrow=full.locator('.tabloh-vehicle-arrow');
 await page.waitForFunction(()=>Math.abs(maps[1].getBearing()-270)<1);
 assert.equal(await arrow.evaluate(e=>e.style.transform),'rotate(0deg)');
 const m=full.locator('.tabloh-vehicle-marker');
 const pivot=await m.boundingBox(),zoom=await page.evaluate(()=>maps[1].getZoom());
 await full.locator('.leaflet-control-zoom-in').click();
 await page.waitForFunction(z=>maps[1].getZoom()>z,zoom);
 const zoomed=await m.boundingBox();
 assert.ok(Math.hypot(zoomed.x-pivot.x,zoomed.y-pivot.y)<3,'zoom sticks to the vehicle');
 await full.locator('.leaflet-control-zoom-out').click();
 await page.waitForFunction(z=>maps[1].getZoom()===z,zoom);
 const touch=await page.context().newCDPSession(page);
 const pinchBox=await full.boundingBox(),cx=pinchBox.x+pinchBox.width*.55,cy=pinchBox.y+pinchBox.height*.43;
 function fingers(radius,angle=0){
  const dx=Math.cos(angle)*radius,dy=Math.sin(angle)*radius;
  return [{x:cx-dx,y:cy-dy,id:1},{x:cx+dx,y:cy+dy,id:2}];
 }
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:fingers(27)});
 for(const radius of [33,42,55,72])await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:fingers(radius)});
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await page.waitForFunction(z=>maps[1].getZoom()>z,zoom);
 const pinched=await m.boundingBox();
 assert.ok(Math.hypot(pinched.x-pivot.x,pinched.y-pivot.y)<4,'touch zoom stays on vehicle');
 while(await page.evaluate(()=>maps[1].getZoom())>zoom)await full.locator('.leaflet-control-zoom-out').click();

 // Establish a visible loaded-tile baseline at the restored zoom before
 // measuring bearing-only continuity. Keep the every-sample assertion below.
 await page.waitForFunction(()=>{
  const box=maps[1].getContainer().getBoundingClientRect();
  return [...maps[1].getContainer().querySelectorAll('.leaflet-tile-loaded')].some(img=>{
   const r=img.getBoundingClientRect();
   return img.naturalWidth>0&&r.bottom>box.top&&r.top<box.bottom&&r.right>box.left&&r.left<box.right;
  });
 },null,{timeout:4000});

 // Follow a sharp bend and two consistent reverse-heading fixes. Monitor the anchor throughout,
 // including frames where Leaflet's rotate plugin formerly reset the entire base view.
 const beat=async(lat,lon,h)=>{
  await page.evaluate(([la,lo,course])=>fix(la,lo,course),[lat,lon,h]);await page.waitForTimeout(420);
 };
 await page.evaluate(()=>{
  window.coverage=[];window.resets=0;window.screenError=[];window.renderedTiles=[];maps[1].on('viewreset',()=>resets++);
  window.sample=setInterval(()=>{const m=maps[1],p=m.latLngToContainerPoint(m._tablohPinchAnchor?.()||L.latLng(0,0)),size=m.getSize();coverage.push(Math.hypot(p.x-size.x/2,p.y-size.y*.65));const box=m.getContainer().getBoundingClientRect();const dot=m.getContainer().querySelector('.tabloh-vehicle-marker')?.getBoundingClientRect();if(dot)screenError.push(Math.hypot(dot.left+dot.width/2-box.left-size.x/2,dot.top+dot.height/2-box.top-size.y*.65));renderedTiles.push([...m.getContainer().querySelectorAll('.leaflet-tile-loaded')].some(img=>{const r=img.getBoundingClientRect();return img.naturalWidth>0&&r.bottom>box.top&&r.top<box.bottom&&r.right>box.left&&r.left<box.right}));},25);
 });
 await beat(29.99919,31.0004,15);
 await beat(29.99919,31.00045,285);
 await beat(29.99919,31.0005,270);
 await beat(29.99919,31.00054,90); // isolated reverse jump; wait for a second consistent fix
 await beat(29.99919,31.00055,93);
 await page.waitForFunction(()=>Math.abs(maps[1].getBearing()-267)<2);
 const observed=await page.evaluate(()=>{clearInterval(sample);return {max:Math.max(...coverage),markerMax:Math.max(...screenError),n:coverage.length,resets,tiles:renderedTiles.every(Boolean)}});
 assert.ok(observed.n>8&&observed.max<3,'anchor remained visible: '+JSON.stringify(observed));
 assert.ok(observed.markerMax<4,'rendered marker stayed anchored: '+JSON.stringify(observed));
 assert.equal(observed.resets,0,'bearing frames did not reset map tiles');
 assert.equal(observed.tiles,true,'at least one visible loaded tile stayed on screen each sample');
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:fingers(50)});
 for(const angle of [.14,.32,.57,.8])await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:fingers(50,angle)});
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await page.waitForFunction(()=>!maps[1]._tablohPinchAnchor());


 const box=await full.boundingBox(),x=box.x+35,y=box.y+box.height*.54;
 await page.evaluate(()=>maps[1].on('dragstart',()=>window.dragged=true));
 for(let i=0;i<2;i++){
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+320,y,{steps:16});await page.mouse.up();
  await page.waitForTimeout(250);
 }
 assert.equal(await page.evaluate(()=>window.dragged),true);
 await page.evaluate(()=>fix(29.9992,31.00058,90));
 await page.waitForTimeout(80);
 assert.equal(await full.locator('.tabloh-map-recenter').getAttribute('aria-label'),'Return to my location');
 await assertLocationIcon(full.getByRole('button',{name:'Return to my location',exact:true}));
 await full.locator('.tabloh-map-recenter').click();await page.waitForTimeout(550);
 assert.equal(await full.locator('.tabloh-map-recenter').getAttribute('aria-label'),'My location');
 const m2=await m.boundingBox(),r2=await full.boundingBox();
 assert.ok(m2.x>=r2.x&&m2.x<=r2.x+r2.width&&m2.y>=r2.y&&m2.y<=r2.y+r2.height);
 assert.match(await arrow.evaluate(e=>e.style.transform),/^rotate\([0-9.]+deg\)$/);
 await page.keyboard.press('Escape');
 await compact.locator('.tabloh-vehicle-marker').waitFor({state:'visible'});
 assert.equal(await page.evaluate(()=>report.phase),'guidance');
 await page.waitForFunction(()=>Math.abs(maps[0].getBearing()-270)<.5);
 assert.equal(await compact.locator('.tabloh-map-compass').isDisabled(),true,'no accidental north-up toggle during guidance');
 await page.setViewportSize({width:860,height:420});
 await page.evaluate(()=>fix(29.9992,31.0007,90));
 await page.waitForFunction(()=>document.querySelector('.cockpit-v4-map .tabloh-vehicle-arrow').style.transform==='rotate(0deg)');
 assert.deepEqual(errors,[]);
 await page.context().setOffline(false);
 console.log('PASS: Automatic heading-up despite stored north, visible anchored zoom, stable sharp turn, offline guidance, recenter, and landscape preserve the active route.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
