'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.TABLOH_ROOT||process.cwd(), out=process.env.SHOTS||path.join(require('node:os').tmpdir(),'altabloh-plan-shots');
const title='استاد دمنهور',dest=[30.4922,31.0471],gps=[30.4607,31.0256];
const keep=new Set(['drive-runtime.js','sovereign-ui.js','precision-ui.js','leaflet.js','leaflet-rotate.js','cockpit-back.js','map-heading.js','map-tiles.js','navigation-core.js','routing-service.js','offline-trip.js','offline-routing.js','hybrid-navigation.js','drive-route-card.js']);
const template=fs.readFileSync(path.join(root,'cockpit/index.html'),'utf-8').replace(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/g,(all,src)=>keep.has(src.split('?')[0].split('/').at(-1))?all:'')
.replace('</head>','<link rel="stylesheet" href="cockpit-v4.css"><link rel="stylesheet" href="drive-route-card.css"></head>').replace('</body>','<script src="cockpit-v4.js" defer></script></body>');
const route=(a,b,alt)=>{const dx=b[0]-a[0],dy=b[1]-a[1],points=[a,[a[0]+dx*.27+alt*.004,a[1]+dy*.21-alt*.002],[a[0]+dx*.48+alt*.006,a[1]+dy*.67-alt*.003],[a[0]+dx*.76,a[1]+dy*.84],b];return {distance:alt?5200:4300,duration:alt?780:600,geometry:{coordinates:points,type:'LineString'},legs:[{steps:[{name:'شارع الجيش',maneuver:{type:'depart',location:a}},{name:'شارع الكورنيش',maneuver:{type:'turn',modifier:'right',location:points[1]}},{name:title,maneuver:{type:'arrive',location:b}}]}]};};
const tileFallback=(x,y)=>{const seed=(x*374761393+y*668265263)>>>0,rand=i=>((Math.sin(seed+i*31.5)*10000)%1+1)%1;let grid='';for(let i=0;i<14;i++){const a=rand(i)*256,b=rand(i+14)*256;grid+='<path d="M'+a+' 0 L'+(a-80)+' 256 M0 '+b+' L256 '+(b+57)+'"/>'}return '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><rect width="256" height="256" fill="#e9eee3"/><rect x="65" y="35" width="159" height="177" rx="14" fill="#eef0e9"/><g fill="none" stroke="#c8d2ca" stroke-width="2">'+grid+'</g><path d="M0 180 C85 170 150 160 256 190" fill="none" stroke="#f9f4da" stroke-width="9"/></svg>'};
async function show(name,viewport,browser){
 const page=await browser.newPage({viewport,deviceScaleFactor:1,userAgent:'3al-Tabloh (+https://github.com/drkarimelshenawy/3al-Tabloh)'});
 const errors=[], returned=[];page.on('pageerror',e=>errors.push(e.stack));page.setDefaultTimeout(7000);
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url());
  if(u.hostname==='capture.invalid'){
   if(u.pathname==='/cockpit/index.html')return r.fulfill({body:template,contentType:'text/html; charset=utf-8'});
   const f=path.join(root,u.pathname.slice(1));
   if(u.pathname.endsWith('/leaflet.js'))return r.fulfill({contentType:'application/javascript',body:fs.readFileSync(f,'utf8')+'\nwindow.motionMaps=[];L.Map.addInitHook(function(){motionMaps.push(this)});'});
   if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f,contentType:f.endsWith('.js')?'application/javascript; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':undefined});
   return r.fulfill({status:404,body:''});
  }
  if(u.hostname==='tile.openstreetmap.org'){const [z,x,y]=u.pathname.slice(1).split('/').map(parseFloat);return r.fulfill({contentType:'image/svg+xml',body:tileFallback(x,y)});}
  if(u.hostname==='router.project-osrm.org'){
   const [a,b]=u.pathname.split('/').at(-1).split(';').map(q=>q.split(',').map(Number));returned.push(a);
   return r.fulfill({json:{code:'Ok',routes:[route(a,b,0),route(a,b,1)]},headers:{'Access-Control-Allow-Origin':'*'}});
  }
  if(u.hostname==='photon.komoot.io'){
   const points=u.searchParams.get('q').includes('محطة')?
    [['محطة دمنهور',[30.4602,31.0362]],['موقف دمنهور',[30.4719,31.03]]]:
    [[title,dest],['شارع الاستاد',[30.4902,31.0451]],['مركز شباب دمنهور',[30.484,31.043]]];
   return r.fulfill({json:{features:points.map(([name,coordinates])=>({properties:{name,city:'دمنهور',state:'البحيرة',countrycode:'EG'},geometry:{type:'Point',coordinates}}))},headers:{'Access-Control-Allow-Origin':'*'}});
  }
  return r.fulfill({status:404,body:''});
 });
 await page.addInitScript(gps=>{
   localStorage.setItem('3al-tabloh:online-map-consent:v2','accepted');
   window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'android',isPluginAvailable:()=>false};
   window.TablohGpsScreen={acquireNavigation(){},releaseNavigation(){},startIfGranted:async()=>true};
   window.fix=(p=gps,heading=42)=>{const fix={lat:p[1],lon:p[0],accuracy:5,heading,timestamp:Date.now()};window.dispatchEvent(new CustomEvent('tabloh-gps-fix',{detail:{phase:'tracking',kmh:0,fix,mapFix:fix}}));};
 },gps);
 await page.goto('http://capture.invalid/cockpit/index.html?mode=drive');
 const q=page.locator('#tablohQuickNav'), card=page.locator('.auto-nav .nav-compass');
 const search=page.locator('[data-choose-destination]');
 const click=async (p,n)=>p.getByRole('button',{name:n,exact:true}).click();
 const nav=page.locator('#navigationPanel');
 try{
  await search.waitFor();await page.evaluate(()=>{document.getElementById('time').textContent='١٦:٠٩';window.fix()});
  await page.locator('[data-nav-live-toggle]').click();await page.evaluate(()=>window.fix());
  await page.locator('.cockpit-v4-map').waitFor();
  await search.click();await q.waitFor();
  const canSee=await q.boundingBox(), m=await card.boundingBox();
  if(name==='landscape'){assert.ok(canSee.x>=m.x+m.width-1||canSee.x+canSee.width<=m.x+1,'quick overlaps map horizontally');assert.ok(canSee.y>=m.y-1&&canSee.y+canSee.height<=m.y+m.height+1,'quick exceeds map height');}
  else assert.ok(canSee.y>=m.y+m.height-1,'quick overlaps map vertically');
  await q.locator('#navDestination').fill('استاد دمنهور');
  await click(q,'بحث عن الوجهة');
  await q.locator('.tabloh-nav-results button').first().waitFor();
  await page.screenshot({path:path.join(out,'1-quick-search-'+name+'.png')});
  await q.getByRole('button',{name:/استاد دمنهور/}).click();
  await click(q,'الاتجاهات');await page.evaluate(()=>fix());
  await q.locator('.tabloh-route-choices button').first().waitFor();
  await page.screenshot({path:path.join(out,'2-quick-plan-'+name+'.png')});
  assert.deepEqual(returned[0],gps);
  await click(q,'ملء الشاشة');
  await nav.locator('.tabloh-map').waitFor();
  await nav.getByRole('button',{name:'ابدأ',exact:true}).first().click();
  const position=async()=>page.evaluate(()=>{
   const m=motionMaps.find(x=>x.getContainer().classList.contains('tabloh-map'));
   const point=m?._tablohPinchAnchor?.();
   if(!point)return null;
   const marker=m.latLngToContainerPoint(point), size=m.getSize();
   return {lon:point[1],x:marker.x,y:marker.y,w:size.x,h:size.y,zoom:m.getZoom()};
  });
  await page.waitForFunction(()=>motionMaps.some(x=>x.getContainer().classList.contains('tabloh-map')&&x._tablohPinchAnchor?.()));
  await page.evaluate(()=>{const m=motionMaps.find(x=>x.getContainer().classList.contains('tabloh-map'));m.zoomIn(5);});
  await page.waitForFunction(()=>motionMaps.some(x=>x.getContainer().classList.contains('tabloh-map')&&x.getZoom()===21));
  await page.waitForTimeout(500);
  await page.evaluate(([lon,lat])=>fix([lon+0.0001,lat+0.00008],12),gps);
  const a=await position();await page.waitForTimeout(180);const b=await position();await page.waitForTimeout(180);const c=await position();
  assert.equal(c.zoom,21,'manual zoom must survive tracking');
  assert.ok(a.lon<b.lon&&b.lon<c.lon,'recorded GPS should interpolate through multiple distinct screen frames');
  for(const p of [a,b,c]){
    assert.ok(Math.abs(p.x-p.w/2)<=1,'x anchored');
    assert.ok(Math.abs(p.y-p.h*(p.h<230?.59:.65))<=1,'y anchored');
  }
  await page.setViewportSize({width:viewport.height,height:viewport.width});
  await page.evaluate(([lon,lat])=>fix([lon+0.00011,lat+0.00009],14),gps);
  await page.waitForTimeout(250);
  assert.equal((await position()).zoom,21,'screen orientation must retain manual zoom');
  assert.equal(returned.length,1,'screen orientation must not recalculate route');
  assert.equal(await nav.getByRole('button',{name:/إيقاف التوجيه/}).first().count(),1);
  assert.deepEqual(errors,[]);
  console.log(name+' PASS: actual Drive shell and both sheets, preserved route, GPS/custom start/search/map, card click');
 }catch(e){await page.screenshot({path:path.join(out,'error-'+name+'.png')});console.error(errors);throw e}
 finally{await page.close()}
}
(async()=>{fs.mkdirSync(out,{recursive:true});const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});try{await show('landscape',{width:1130,height:560},b);await show('portrait',{width:430,height:880},b)}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
