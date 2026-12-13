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
  const base='http://127.0.0.1:'+server.address().port+'/cockpit/index.html';
  for(const [mode,width,height,en] of [['drive',1160,570,false],['autohome',390,844,true]]){
   const page=await browser.newPage({viewport:{width,height}}),errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   await page.addInitScript(en=>{if(en)localStorage.setItem('3at-lang','en')},en);
   // Simulate a slow WebView: hold back the script that completes the final layout.
   let release,requested;
   const gate=new Promise(resolve=>{release=resolve}),loading=new Promise(resolve=>{requested=resolve});
   await page.route('**/precision-ui.js?*',async route=>{requested();await gate;await route.continue()});
   const panel=mode==='autohome'?'&panel=launcher':'';
   try {
    await page.goto(base+'?mode='+mode+panel,{waitUntil:'commit'});
    await loading;
    await page.locator('#cockpitEntry').waitFor({state:'attached'});
    if(mode==='drive'){
     assert.equal(await page.locator('#cockpitEntry').isVisible(),false,'no preparation screen during normal Drive entry');
     await page.locator('#tabloh-startup .tabloh-drive-boot').waitFor();
     assert.equal(await page.locator('#tabloh-startup img').count(),0,'Drive animation does not wait on cover art');
    }else await page.locator('#cockpitEntry').waitFor();
    assert.equal(await page.locator('#cockpit').isVisible(),false);
    assert.equal(await page.locator('.module-app-header,.unified-module-nav,.clock-tile:visible,.drive-hub,.links-tile').count(),0);
   } finally {release()}
   await page.locator('.auto-stage').waitFor();
   assert.equal(await page.locator('.auto-stage').count(),1);
   assert.equal(await page.locator('#cockpitEntry,.cockpit-grid,.topbar,.module-app-header,.unified-module-nav,.drive-hub,.links-tile,.clock-tile,#config').count(),0);
   assert.equal(await page.locator('#time').count(),1);
   assert.notEqual(await page.locator('#time').textContent(),'--:--');
   assert.equal(await page.locator('#gpsDescription').count(),1);
   if(mode==='drive'){
    const layout=await page.evaluate(()=>{
     const stage=document.querySelector('.auto-stage');
     const box=s=>{const r=stage.querySelector(s).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};
     return {stage:stage.clientWidth,map:box('.auto-nav'),dial:box('.auto-cluster'),car:box('.auto-vehicle'),media:box('.auto-media'),trip:box('.precision-trip')};
    });
    assert.ok(layout.map.w>=layout.stage*.47&&layout.map.right<=layout.dial.x);
    assert.equal(layout.dial.y,layout.car.y);
    assert.ok(layout.dial.right<=layout.car.x&&layout.car.bottom<=layout.media.y&&layout.media.bottom<=layout.trip.y);
    await page.setViewportSize({width:390,height:844});
    for(const [w,h] of [[390,844],[320,568],[768,1024]]){
     await page.setViewportSize({width:w,height:h});
     const portrait=await page.evaluate(()=>{
      const stage=document.querySelector('.auto-stage');
      const box=s=>{const r=stage.querySelector(s).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};
      return {stage:stage.clientWidth,full:stage.scrollWidth,stageHeight:stage.clientHeight,scrollHeight:stage.scrollHeight,map:box('.auto-nav'),dial:box('.auto-cluster'),car:box('.auto-vehicle'),media:box('.auto-media'),trip:box('.portrait-trip-bar'),play:box('[data-auto-action="play"]'),volume:box('.portrait-media-volume')};
     });
     assert.ok(portrait.map.w>=portrait.stage*.94 && portrait.map.bottom<=portrait.trip.y,JSON.stringify({w,h,portrait}));
     assert.equal(portrait.dial.y,portrait.media.y);
     assert.ok(portrait.trip.bottom<=portrait.media.y && portrait.media.right<=portrait.dial.x);
     assert.equal(portrait.car.h,0,'portrait must not show the duplicate vehicle card');
     assert.ok(portrait.scrollHeight<=portrait.stageHeight+1,'portrait controls must fit without scrolling');
     assert.ok(portrait.play.h>=44 && portrait.volume.h>=44 && portrait.full<=portrait.stage+1);
    }
    await page.setViewportSize({width,height});
   }
   if(panel){
    await page.locator('#driveLauncherPanel[open]').waitFor();
    await page.locator('#driveLauncherPanel .runtime-close').click();
   }
   const tile=page.locator('.auto-nav .drive-route-caption');
   await tile.waitFor({state:'attached'});
   assert.equal(await tile.isVisible(),false,'idle map does not carry a route banner');
   assert.equal(await page.locator('.drive-route-line').count(),0);
   const points=[{lat:30.03,lon:31.20},{lat:30.03,lon:31.22},{lat:30.045,lon:31.226},{lat:30.045,lon:31.241}];
   const publish=(phase,more={})=>page.evaluate(detail=>window.dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail})),{phase,points,...more});
   await publish('preview',{destination:en?'Cairo test track':'مسار تجربة في القاهرة'});
   await page.locator('.drive-route-path').waitFor();
   assert.equal(await page.locator('.drive-route-point').count(),2);
   assert.equal(await page.locator('.nav-compass').getAttribute('data-route-phase'),'preview');
   assert.match(await tile.textContent(),en?/Cairo test track/:/مسار تجربة/);
   if(process.env.TABLOH_QA_CAPTURE_DIR){fs.mkdirSync(process.env.TABLOH_QA_CAPTURE_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.TABLOH_QA_CAPTURE_DIR,mode+'-sample-route.png')})}
   await publish('guidance',{instruction:en?'Turn left':'انعطف يسارًا، شارع الاختبار',turnDirection:'left',turnLabel:en?null:'لف شمال',distanceLabel:en?'120 m':'١٢٠ م'});
   assert.match(await tile.textContent(),en?/120 m.*Turn left/:/١٢٠ م.*انعطف يسارًا/);
   if(mode==='drive'){
    const cue=page.locator('.drive-next-turn[data-direction=left]');
    await cue.waitFor();
    assert.equal(await cue.locator('.drive-next-turn-distance').textContent(),'بعد ١٢٠ م');
    assert.equal(await cue.locator('.drive-next-turn-words').textContent(),'لف شمال');
    assert.equal(await cue.locator('svg path').count(),2);
    await page.setViewportSize({width:430,height:930});
    await cue.waitFor();
    const fit=await cue.evaluate(el=>{const box=el.getBoundingClientRect(),map=el.parentElement.getBoundingClientRect();return box.left>=map.left&&box.right<=map.right&&box.top>=map.top&&box.bottom<=map.bottom});
    assert.equal(fit,true,'turn cue stays inside resized map');
    await page.setViewportSize({width,height});
   }else assert.equal(await page.locator('.drive-next-turn').count(),0);
   await publish('waiting');
   assert.equal(await page.locator('.drive-next-turn').count(),0,'never show a stale turn while waiting for GPS');
   assert.match(await tile.textContent(),/GPS/);
   await publish('idle');
   assert.equal(await page.locator('.drive-route-line').count(),0);
   await page.route('https://tile.openstreetmap.org/**',route=>route.abort());
   await page.evaluate(()=>localStorage.setItem('3al-tabloh:online-map-consent:v2','accepted'));
   if(mode==='drive'){
    await page.locator('.auto-nav .navigation-tools [data-auto-action="navigation"]').click();
   }else{
    await page.locator('.auto-nav .nav-compass').press('Enter');
   }
   // Consent is read when the controller initializes, not on late storage writes.
   // Both language/mode entry points must accept the actual inline consent UI.
   const consent=page.locator('#navigationPanel.tabloh-map-consent-only');
   const expandedMap=page.locator('#navigationPanel.tabloh-map-expanded .tabloh-map');
   await consent.or(expandedMap).first().waitFor({state:'visible'});
   if(await consent.isVisible())await consent.getByRole('button',{name:en?'Show the map':'اعرض الخريطة',exact:true}).click();
   const expanded=page.locator('#navigationPanel.tabloh-map-expanded .tabloh-map');
   await expanded.waitFor();
   const expandedBox=await expanded.boundingBox();
   assert.ok(expandedBox.width>=width-2&&expandedBox.height>=height-2,'expanded map fills the viewport independently of Leaflet inline styles');
   if(mode==='drive'){
    const box=await expanded.boundingBox();
    await page.mouse.move(box.x+box.width*.55,box.y+Math.min(box.height*.35,90));
    await page.mouse.down();
    try{await page.waitForFunction(()=>document.getElementById('navDestination').value.includes(','),null,{timeout:2500})}
    finally{await page.mouse.up()}
    const input=page.locator('#navDestination');const pin=await input.inputValue();
    const picker=page.locator('.tabloh-map-destination');
    // The selected pin now opens destination options directly.
    assert.equal(await picker.getAttribute('aria-expanded'),'true');
    await picker.click();
    assert.equal(await picker.getAttribute('aria-expanded'),'false');
    await picker.click();
    assert.equal(await picker.getAttribute('aria-expanded'),'true');
    await page.getByRole('button',{name:'حفظ الوجهة في المفضلة',exact:true}).click();
    await page.getByRole('textbox',{name:'اسم المكان'}).fill('نقطة اختبار');
    await page.getByRole('button',{name:'حفظ',exact:true}).click();
    await input.fill('');
    await page.getByRole('button',{name:'نقطة اختبار',exact:true}).click();
    assert.equal(await input.inputValue(),'نقطة اختبار');
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('3al-tabloh:nav-favorites:v1'))[0]);
    const [lat,lon]=pin.split(',').map(Number);
    assert.equal(saved.name,'نقطة اختبار');
    assert.ok(Math.abs(saved.point[0]-lon)<0.000001&&Math.abs(saved.point[1]-lat)<0.000001);
    assert.equal(await page.locator('.tabloh-nav-guidance').isVisible(),false);
   }
   await page.locator('#navigationPanel .tabloh-map-back').click();
   assert.equal(await page.locator('#navigationPanel').evaluate(p=>p.open),false);
   assert.equal(await page.locator('.parked-video-entry').isVisible(),false);
   await page.locator('.precision-media-source').evaluate(button=>button.click());
   const choose=page.getByRole('button',{name:en?'Choose a local audio file':'اختيار ملف صوتي من الجهاز'});
   await choose.click();
   assert.equal(await page.locator('#localMediaPanel').evaluate(p=>p.open),true);
   await page.keyboard.press('Escape');
   if(mode==='drive'){
    assert.equal(await page.locator('.auto-dock [data-auto-action="gps"]').count(),0);
    await page.locator('.drive-speed-source-shortcut').click();
    await page.locator('#cockpit-settings-drive-speed select').waitFor();
    await page.keyboard.press('Escape');await page.keyboard.press('Escape');
   }
   await page.locator('.auto-signals button').last().evaluate(button=>button.click());
   assert.equal(await page.locator('#obdWifi').evaluate(p=>p.open),true);
   await page.keyboard.press('Escape');
   await page.reload();
   assert.equal(await page.locator('.auto-stage').count(),1);
   assert.equal(await page.locator('#mediaPlayer').count(),1);
   assert.deepEqual(errors,[]);
   await page.close();
  }
  const native=await browser.newPage({viewport:{width:1160,height:570},userAgent:'Chromium 3al-Tabloh (+https://github.com/drkarimelshenawy/3al-Tabloh)'});
  const nativeErrors=[];
  native.on('pageerror',error=>nativeErrors.push(error.message));
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64');
  let tiles=0;
  await native.route('https://tile.openstreetmap.org/**',route=>{tiles++;return route.fulfill({contentType:'image/png',body:png})});
  await native.route('**/cockpit/index.html?mode=drive*',async route=>{
   const response=await route.fetch();
   let html=await response.text();
   if(!/src="cockpit-v4\.js(?:\?[^"]*)?"/.test(html))html=html.replace('</head>','<link rel="stylesheet" href="cockpit-v4.css"><script src="integration-live.js" defer></script><script src="cockpit-v4.js" defer></script></head>');
   await route.fulfill({response,body:html});
  });
  await native.addInitScript(()=>{
   localStorage.setItem('3at-lang','en');
   const gps=window.gpsMock={watches:0,requests:0,clears:0,granted:false,refresh:null};
   window.wazeMock={error:'NAVIGATION_APP_UNAVAILABLE',calls:[]};
   window.Capacitor={isNativePlatform:()=>true,isPluginAvailable:name=>['Geolocation','TablohIntegration'].includes(name),
    Plugins:{Geolocation:{
     checkPermissions:async()=>({location:gps.granted?'granted':'prompt'}),
     requestPermissions:async()=>{gps.requests++;return {location:gps.granted?'granted':'denied'}},
     watchPosition:async(o,cb)=>{gps.watches++;gps.refresh=cb;return String(gps.watches)},
     clearWatch:async()=>{gps.clears++}
    },TablohIntegration:{startLive:async()=>{},stopLive:async()=>{},snapshot:async()=>({access:false}),navigate:async args=>{wazeMock.calls.push(args);throw new Error(wazeMock.error)}}}
   };
  });
  const acceptMap=async accept=>{
   native.once('dialog',dialog=>accept?dialog.accept():dialog.dismiss());
   await native.getByRole('button',{name:'Show live map',exact:true}).click();
  };
  await native.goto(base+'?mode=drive');
  const quick=native.getByRole('button',{name:'Show live map',exact:true});
  await quick.waitFor();
  assert.equal(await native.evaluate(()=>gpsMock.requests),0);
  assert.equal(tiles,0);
  await acceptMap(false);
  assert.equal(await native.evaluate(()=>gpsMock.requests),0);
  await acceptMap(true);
  await native.getByRole('button',{name:'Retry location'}).waitFor();
  assert.match(await native.locator('#liveMapHint').textContent(),/Allow precise location/);
  assert.equal(tiles,0);
  await native.evaluate(()=>gpsMock.granted=true);
  await native.getByRole('button',{name:'Retry location'}).click();
  await native.getByRole('button',{name:'Finding your location…'}).waitFor();
  await native.waitForFunction(()=>typeof gpsMock.refresh==='function');
  await native.evaluate(()=>gpsMock.refresh(null,{code:'OS-PLUG-GLOC-0010'}));
  assert.equal(await native.getByRole('button',{name:'Retry location',exact:true}).isVisible(),false);
  await native.waitForFunction(()=>gpsMock.watches===2&&gpsMock.clears===1);
  assert.equal(await native.evaluate(()=>gpsMock.requests),1,'automatic recovery does not prompt again');
  const tileSeen=native.waitForResponse(response=>response.url().startsWith('https://tile.openstreetmap.org/'));
  await native.evaluate(()=>gpsMock.refresh({timestamp:Date.now(),coords:{latitude:30.04,longitude:31.23,accuracy:110,speed:8,heading:50}}));
  await native.locator('.cockpit-v4-map').waitFor();
  await tileSeen;
  assert.ok(tiles>0);
  await native.getByText('Approximate location',{exact:true}).waitFor();
  assert.equal(await native.locator('.cockpit-v4-map .tabloh-vehicle-marker').count(),1);
  assert.equal(await native.locator('.cockpit-v4-map .tabloh-vehicle-arrow:not([hidden])').count(),0);
  await native.evaluate(()=>gpsMock.refresh({timestamp:Date.now(),coords:{latitude:30.04,longitude:31.23,accuracy:15,speed:null}}));
  await native.locator('#liveMapHint').waitFor({state:'hidden'});
  await native.evaluate(()=>gpsMock.refresh({timestamp:Date.now(),coords:{latitude:30.04,longitude:31.23,accuracy:170,speed:null}}));
  assert.equal(await native.locator('.cockpit-v4-stale').count(),0,'one poor sample should not hide a fresh map');
  assert.equal(await native.locator('.cockpit-v4-quick-map').isVisible(),false);
  const mini=native.locator('.cockpit-v4-map');
  await native.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{phase:'guidance',turnDirection:'right',instruction:'Turn right',distanceLabel:'90 m',points:[{lat:30.04,lon:31.23},{lat:30.041,lon:31.231}]}})));
  await mini.locator('.leaflet-overlay-pane canvas').waitFor({state:'attached'});
  await native.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{phase:'idle'}})));
  await mini.locator('.leaflet-overlay-pane canvas').waitFor({state:'detached'});
  const panelOpen=()=>native.locator('#navigationPanel').evaluate(p=>p.open);
  assert.equal(await panelOpen(),false);
  await mini.locator('.leaflet-control-zoom-in').click();
  assert.equal(await panelOpen(),false);
  await mini.getByRole('button',{name:'My location',exact:true}).click();
  assert.equal(await panelOpen(),false);
  assert.equal(await mini.locator('.tabloh-vehicle-arrow:not([hidden])').count(),0);
  await native.evaluate(()=>gpsMock.refresh({timestamp:Date.now(),coords:{latitude:30.04,longitude:31.23,accuracy:5,speed:10,heading:null}}));
  await new Promise(resolve=>setTimeout(resolve,1900));
  await native.evaluate(()=>gpsMock.refresh({timestamp:Date.now(),coords:{latitude:30.04,longitude:31.23021,accuracy:5,speed:10,heading:null}}));
  const movingArrow=mini.locator('.tabloh-vehicle-arrow:not([hidden])');
  await movingArrow.waitFor();
  const turn=await movingArrow.evaluate(n=>parseFloat(n.style.transform.replace('rotate(','')));
  assert.ok(Math.abs(turn-90)<1,'moving marker derives east when GPS omits bearing');
  await native.evaluate(()=>gpsMock.refresh({timestamp:Date.now(),coords:{latitude:30.04,longitude:31.23021,accuracy:5,speed:0,heading:90}}));
  // While stationary the last reliable course may be retained; never adopt GPS yaw.
  const stopped=await mini.locator('.tabloh-vehicle-arrow').evaluate(el=>({hidden:el.hidden,angle:parseFloat(el.style.transform.replace('rotate(',''))}));
  assert.ok(stopped.hidden||Math.abs(stopped.angle-turn)<5);
  // The Android bridge reports GPS course separately from phone heading.
  await native.evaluate(()=>gpsMock.refresh({timestamp:Date.now(),coords:{latitude:30.0406,longitude:31.2306,accuracy:12,speed:4,heading:90,course:38}}));
  await mini.locator('.tabloh-vehicle-arrow:not([hidden])').waitFor();
  const compass=mini.locator('.tabloh-map-compass');
  // Preview orientation is user-controlled; guidance locks heading-up in the separate replay suite.
  if(await compass.getAttribute('aria-pressed')==='true')await compass.click();
  assert.equal(await compass.getAttribute('aria-pressed'),'false');
  await compass.click();
  assert.equal(await compass.getAttribute('aria-pressed'),'true');
  await native.waitForFunction(()=>document.querySelector('.cockpit-v4-map .tabloh-map-compass-needle')?.style.transform!=='rotate(0deg)');
  await compass.click();
  assert.equal(await compass.getAttribute('aria-pressed'),'false');
  assert.equal(await panelOpen(),false,'compass does not open the large map');
  const miniBox=await mini.boundingBox();
  native.once('dialog',dialog=>dialog.accept());
  await native.mouse.click(miniBox.x+miniBox.width*.68,miniBox.y+miniBox.height*.48);
  const liveLarge=native.locator('#navigationPanel.tabloh-map-expanded .tabloh-map');
  await liveLarge.waitFor();
  const marker=liveLarge.locator('.leaflet-marker-pane > :first-child');
  await marker.waitFor();
  assert.equal(await native.evaluate(()=>gpsMock.watches),2);
  // The real Leaflet marker crosses intermediate positions, not just the final coordinate.
  const motion=await native.evaluate(async()=>{
   const el=document.querySelector('#navigationPanel .leaflet-marker-pane').firstElementChild;
   const positions=new Set();
   const observer=new MutationObserver(()=>positions.add(el.style.transform));
   observer.observe(el,{attributes:true,attributeFilter:['style']});
   gpsMock.refresh({timestamp:Date.now(),coords:{latitude:30.041,longitude:31.231,accuracy:10,speed:4,heading:90,course:43}});
   try{
    const limit=performance.now()+1500;
    while(positions.size<4&&performance.now()<limit)await new Promise(requestAnimationFrame);
    return positions.size;
   }finally{observer.disconnect()}
  });
  assert.ok(motion>=4,'expected intermediate live marker positions; observed '+motion);
  const locate=liveLarge.getByRole('button',{name:'My location',exact:true});
  await locate.waitFor();
  const view=await liveLarge.boundingBox();
  await native.mouse.move(view.x+view.width*.6,view.y+view.height*.42);
  await native.mouse.down();
  await native.mouse.move(view.x+view.width*.75,view.y+view.height*.64,{steps:12});
  await native.mouse.up();
  const markerOffset=async()=>{
   const mapBounds=await liveLarge.boundingBox(),pin=await marker.boundingBox();
   return Math.hypot(pin.x+pin.width/2-mapBounds.x-mapBounds.width/2,pin.y+pin.height/2-mapBounds.y-mapBounds.height/2);
  };
  const destinationBeforeLocate=await native.locator('#navDestination').inputValue();
  await locate.click();
  for(let i=0;i<20&&(await markerOffset())>6;i++)await new Promise(r=>setTimeout(r,50));
  assert.ok((await markerOffset())<=6,'the large map centers on the position marker');
  assert.equal(await native.locator('#navDestination').inputValue(),destinationBeforeLocate,'location control does not choose a destination');
  assert.equal(await native.evaluate(()=>gpsMock.watches),2,'a fresh fix does not start another GPS watch');

  await native.route('https://photon.komoot.io/reverse?**',route=>{
   const query=new URL(route.request().url()).searchParams;
   assert.equal(query.get('osm_tag'),'amenity:fuel');
   // The nearby service deliberately receives a rounded location for privacy.
   assert.equal(query.get('lat'),(30.041).toFixed(2));
   assert.equal(query.get('lon'),(31.231).toFixed(2));
   return route.fulfill({json:{features:[{geometry:{type:'Point',coordinates:[31.2345,30.041]},properties:{name:'Test Fuel',osm_key:'amenity',osm_value:'fuel'}}]}});
  });
  await native.locator('.tabloh-map-destination').click();
  await native.locator('.tabloh-nav-nearby > summary').filter({hasText:'Nearby places'}).click();
  await native.getByRole('button',{name:'Fuel station',exact:true}).click();
  await native.getByRole('button',{name:/Test Fuel/}).click();
  assert.equal(await native.locator('#navDestination').inputValue(),'Test Fuel');
  await native.getByRole('button',{name:'Save destination to favorites',exact:true}).click();
  await native.getByRole('textbox',{name:'Place name'}).fill('QA station');
  await native.getByRole('button',{name:'Save',exact:true}).click();
  await native.locator('#navDestination').fill('');
  await native.getByRole('button',{name:'QA station',exact:true}).click();
  assert.equal(await native.locator('#navDestination').inputValue(),'QA station');
  assert.equal(await native.getByRole('button',{name:'Start guidance'}).count(),0);
  await native.evaluate(()=>gpsMock.refresh(null,{message:'Temporary signal loss after transfer'}));
  assert.match(await native.locator('#liveMapHint').textContent(),/Last known location/);
  assert.match(await native.locator('#navigationPanel .tabloh-nav-status').textContent(),/Last known location/);
  assert.equal(await liveLarge.locator('.leaflet-marker-pane > :first-child').count(),1);
  assert.equal(await native.getByRole('button',{name:'Start guidance'}).count(),0);
  await native.setViewportSize({width:390,height:844});
  await locate.waitFor();
  await locate.click();
  await native.waitForFunction(()=>gpsMock.watches===3&&gpsMock.clears===2);
  await native.evaluate(()=>gpsMock.refresh({timestamp:Date.now(),coords:{latitude:30.042,longitude:31.232,accuracy:10,speed:4,heading:90,course:45}}));
  await liveLarge.locator('.tabloh-vehicle-marker .tabloh-vehicle-arrow:not([hidden])').waitFor();
  assert.equal(await native.locator('#navDestination').inputValue(),'QA station');
  await native.locator('#navigationPanel .tabloh-map-back').click();
  await native.setViewportSize({width:930,height:430});
  assert.equal(await panelOpen(),false);
  await native.locator('.auto-nav .navigation-tools [data-auto-action="navigation"]').click();
  assert.equal(await native.locator('#navigationPanel').evaluate(p=>p.open),true);
  assert.equal(await native.locator('#tabloh-integration-nav[open]').count(),0);
  assert.equal(await native.locator('#navExternal').evaluate(p=>p.open),false);
  assert.equal(await native.locator('#navSettingsDialog').evaluate(p=>p.open),false);
  assert.equal(await native.getByRole('button',{name:'Start guidance',exact:true}).count(),0);
  // A valid route should be visible even with a stopped vehicle and no heading.
  const from=[31.232,30.042],turnPoint=[31.232,30.0422],end=[31.2312,30.0422];
  await native.route('https://router.project-osrm.org/route/**',r=>r.fulfill({json:{
   code:'Ok',routes:[{distance:100,duration:30,geometry:{type:'LineString',coordinates:[from,turnPoint,end]},legs:[{steps:[
    {name:'First Street',distance:22,maneuver:{type:'depart',location:from}},
    {name:'Second Street',distance:78,maneuver:{type:'turn',modifier:'left',location:turnPoint}},
    {distance:0,maneuver:{type:'arrive',location:end}}
   ]}]}]
  }}));
  await liveLarge.waitFor();
  await native.evaluate(()=>gpsMock.refresh({timestamp:Date.now(),coords:{latitude:30.042,longitude:31.232,accuracy:6,speed:0,heading:null}}));
  await native.locator('.tabloh-map-destination').click();
  await native.locator('#navDestination').fill('30.0422,31.2312');
  await native.getByRole('button',{name:'Search destination',exact:true}).click();
  await native.getByRole('button',{name:'Directions',exact:true}).click();
  await native.locator('.tabloh-nav-guidance[data-mode=preview]').waitFor();
  await native.locator('.tabloh-full-plan-action').filter({hasText:/^Start$/}).click();
  await native.locator('.tabloh-nav-guidance[data-mode=live]').waitFor();
  await liveLarge.locator('.tabloh-vehicle-marker').waitFor();
  await native.waitForFunction(()=>{
   const c=document.querySelector('#navigationPanel .leaflet-overlay-pane canvas');
   if(!c||!c.width||!c.height)return false;
   const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   let route=false;
   for(let i=0;i<pixels.length;i+=4){
    // Route palette varies by active theme; the vector must contain actual painted pixels.
    if(pixels[i+3]>200)route=true;
    if(route)return true;
   }
   return false;
  },null,{timeout:4000});
  await native.locator('#navigationPanel .tabloh-map-back').click();
  await mini.locator('.leaflet-overlay-pane canvas').waitFor({state:'attached'});
  await native.evaluate(()=>{
   for(let i=0;i<5;i++)window.dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',producer:'watch',kmh:0,timestamp:Date.now()-8000+i*2000}}));
  });
  assert.equal(await native.locator('.parked-video-entry,.parked-video-panel,script[src="parked-video.js"]').count(),0);
  // The card button opens the expanded map. External links are in the compact panel.
  await native.goto(base+'?mode=drive&panel=navigation');
  await native.locator('#navigationPanel[open] #navExternal > summary').click();
  await native.locator('#navDestination').fill('30.049196,31.370129');
  await native.getByRole('link',{name:'Open Waze',exact:true}).click();
  await native.getByText('Android could not open Waze.',{exact:false}).waitFor();
  const wazeHref=new URL(await native.locator('#navWazeWeb').getAttribute('href'));
  assert.equal(wazeHref.searchParams.get('ll'),'30.049196,31.370129');
  assert.deepEqual(await native.evaluate(()=>wazeMock.calls),[{provider:'waze',destination:'30.049196,31.370129'}]);
  await native.evaluate(()=>wazeMock.error='INVALID_DESTINATION');
  await native.locator('#navDestination').fill('Alexandria');
  await native.getByRole('link',{name:'Open Waze',exact:true}).click();
  await native.getByText('Invalid destination.',{exact:false}).waitFor();
  assert.equal(await native.locator('#navWazeWeb').isVisible(),false);
  await native.locator('#navigationPanel').getByRole('button',{name:'Navigation settings',exact:true}).click();
  const settings=native.locator('#navSettingsDialog');
  await settings.waitFor();
  await settings.getByRole('button',{name:/Full guidance/}).waitFor();
  await settings.getByRole('button',{name:'Close',exact:true}).click();
  assert.deepEqual(nativeErrors,[]);
  await native.close();
  const preview=await browser.newPage({viewport:{width:390,height:844}});
  await preview.goto(base);
  await preview.locator('.cockpit-grid').waitFor();
  assert.equal(await preview.locator('#driveHub').isVisible(),true);
  assert.equal(await preview.locator('.auto-stage').count(),0);
  await preview.locator('#driveHub [data-drive-panel="gps"]').click();
  assert.equal(await preview.locator('#gpsPanel').evaluate(p=>p.open),true);
  await preview.close();
  const failure=await browser.newPage();
  await failure.route('**/precision-ui.js?*',route=>route.abort());
  await failure.goto(base+'?mode=drive');
  await failure.locator('#cockpitEntryStatus').waitFor();
  assert.match(await failure.locator('#cockpitEntryStatus').textContent(),/تعذر فتح/);
  assert.equal(await failure.locator('#cockpit').isVisible(),false);
  assert.equal(await failure.locator('#cockpitEntry a').getAttribute('href'),'../index.html#/home');
  await failure.close();
 }finally{await browser?.close();server.close()}
 console.log('PASS first-paint gate, modes, legacy standalone preview, failure recovery, direct location map and route cards');
})().catch(e=>{console.error(e);process.exitCode=1});
