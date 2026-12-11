'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.TABLOH_ROOT||process.cwd(), out=process.env.SHOTS||path.join(require('node:os').tmpdir(),'altabloh-plan-shots');
const title='استاد دمنهور',dest=[30.4922,31.0471],gps=[30.4607,31.0256];
const keep=new Set(['drive-runtime.js','sovereign-ui.js','precision-ui.js','leaflet.js','cockpit-back.js','map-heading.js','map-tiles.js','navigation-core.js','routing-service.js','offline-trip.js','offline-routing.js','hybrid-navigation.js','drive-route-card.js']);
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
   window.fix=()=>{const fix={lat:gps[1],lon:gps[0],accuracy:5,heading:42,timestamp:Date.now()};window.dispatchEvent(new CustomEvent('tabloh-gps-fix',{detail:{phase:'tracking',kmh:0,fix,mapFix:fix}}));};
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
  await q.locator('.tabloh-plan-row').first().click();
  await click(q,'بحث');
  await q.locator('#navDestination').fill('محطة دمنهور');await click(q,'بحث عن الوجهة');
  await q.getByRole('button',{name:/محطة دمنهور/}).click();
  await q.locator('.tabloh-route-choices button').first().waitFor();
  assert.deepEqual(returned.at(-1),[30.4602,31.0362]);assert.equal(await q.getByRole('button',{name:'ابدأ',exact:true}).isVisible(),false);
  await click(q,'ملء الشاشة');
  await page.locator('#navigationPanel.tabloh-map-expanded').waitFor();
  await nav.locator('.tabloh-map').waitFor();
  await nav.locator('.tabloh-route-choices button').first().waitFor();
  assert.equal(await nav.locator('.tabloh-plan-row').nth(1).textContent(),'إلى'+title+' · دمنهور · البحيرة');
  const mapTools=nav.locator('.tabloh-nav-map-tools');
  const fullPanel=nav.locator('#navJourney > .tabloh-route-plan');
  const clearControls=async()=>{
   await page.waitForFunction(()=>{
    const box=document.querySelector('#navJourney .tabloh-nav-map-tools').getBoundingClientRect();
    const plan=document.querySelector('#navJourney > .tabloh-route-plan').getBoundingClientRect();
    return plan.top >= box.bottom + 4;
   });
   const targets=await mapTools.locator(':scope > button:visible').evaluateAll(buttons=>
    buttons.map(b=>({width:b.getBoundingClientRect().width,height:b.getBoundingClientRect().height})));
   assert.ok(targets.every(t=>t.width>=44&&t.height>=44),'every visible main map action stays at least 44px');
   const cueBox=await nav.locator('.tabloh-nav-cue').boundingBox();
   assert.ok(cueBox&&cueBox.width>=120,'preview labels are not squeezed into the turn-icon column');
   const panelBox=await fullPanel.boundingBox();
   const alternativesBox=await nav.locator(':scope #navJourney > .tabloh-route-choices').boundingBox();
   assert.ok(panelBox&&alternativesBox&&panelBox.y+panelBox.height<=alternativesBox.y+1,'expanded planner and alternatives must not overlap');
  };
  await clearControls();
  await page.screenshot({path:path.join(out,'3-full-plan-'+name+'.png')});
  // Font/label wrapping can happen after the route panel opened. It must stay
  // below the measured toolbar rather than overlap a fixed 59px y-offset.
  await mapTools.evaluate(node=>{node.style.maxWidth='150px'});
  await clearControls();
  await mapTools.evaluate(node=>{node.style.removeProperty('max-width')});
  await clearControls();

  await nav.locator('.tabloh-plan-row').first().click();await click(nav,'تحديد البداية من الخريطة');
  const big=nav.locator('.tabloh-map');const b=await big.boundingBox();
  await big.click({position:{x:Math.floor(b.width*.27),y:Math.floor(b.height*.63)}});
  await page.waitForFunction(()=>document.querySelector('#navigationPanel .tabloh-plan-row bdi')?.textContent.includes(','));
  await click(nav,'تصغير الخريطة والعودة إلى الكارت');
  await card.locator('.cockpit-v4-map').waitFor();
  const spot=await card.boundingBox();
  await page.mouse.click(spot.x+spot.width*.45,spot.y+spot.height*.48);
  await page.locator('#navigationPanel.tabloh-map-expanded').waitFor();
  assert.ok((await nav.locator('.tabloh-plan-row').nth(1).textContent()).includes(title),'card click must not replace destination');
  const voice=nav.locator('.tabloh-map-voice');
  await voice.click();
  const voiceChoices=nav.locator('#tablohMapVoiceChoices');
  await voiceChoices.waitFor();
  await click(voiceChoices,'التنبيهات فقط');
  assert.equal(await voice.getAttribute('aria-expanded'),'false');
  assert.match(await voice.getAttribute('aria-label'),/التنبيهات فقط/);
  assert.equal(await page.evaluate(()=>localStorage.getItem('tabloh.nav.voiceMode.v1')),'alerts');
  await voice.click();await voiceChoices.waitFor();
  assert.equal(await page.evaluate(()=>TablohCockpitBack.handle()),'cockpit-navigation-audio');
  assert.equal(await voiceChoices.isVisible(),false);
  assert.equal(await nav.evaluate(el=>el.classList.contains('tabloh-map-expanded')),true);
  await page.evaluate(()=>document.dispatchEvent(new CustomEvent('tabloh-open-navigation-settings')));
  const settings=page.locator('#navSettingsDialog');
  await settings.getByText('تشخيص الملاحة',{exact:true}).click();
  await settings.getByText('محرك العرض',{exact:true}).waitFor();
  await page.screenshot({path:path.join(out,'4-diagnostics-'+name+'.png')});
  await click(settings,'نسخ التقرير');
  await settings.getByText(/اتنسخ التقرير|التقرير جاهز للنسخ/).waitFor();
  await click(settings,'إغلاق');
  assert.deepEqual(errors,[]);
  console.log(name+' PASS: actual Drive shell and both sheets, preserved route, GPS/custom start/search/map, card click');
 }catch(e){await page.screenshot({path:path.join(out,'error-'+name+'.png')});console.error(errors);throw e}
 finally{await page.close()}
}
(async()=>{fs.mkdirSync(out,{recursive:true});const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});try{await show('landscape',{width:1130,height:560},b);await show('portrait',{width:430,height:880},b)}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
