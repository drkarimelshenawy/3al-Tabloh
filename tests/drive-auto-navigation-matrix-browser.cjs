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
  const boxes=[['drive',320,690,'ar'],['drive',390,844,'en'],['drive',390,844,'ar'],['drive',640,240,'ar'],['drive',800,480,'en'],['drive',1160,570,'ar'],['drive',1440,720,'en'],['autohome',320,690,'ar'],['autohome',390,844,'en'],['autohome',640,240,'ar'],['autohome',800,480,'en'],['autohome',1160,570,'ar'],['autohome',1440,720,'en']];
  for(const mode of ['drive','autohome']){
   for(const [width,height,lang] of [[320,568,'ar'],[768,1024,'en'],[1024,350,'ar'],[1366,768,'en']])boxes.push([mode,width,height,lang]);
  }
  for(const mode of ['drive','autohome'])for(const [width,height] of [[390,844],[1160,570]])boxes.push([mode,width,height,'ar','pearl']);
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64');
  const outputs=process.env.TABLOH_MATRIX_CAPTURE;
  if(outputs)fs.mkdirSync(outputs,{recursive:true});
  const contexts=await Promise.all([0,1,2].map(()=>browser.newContext()));
  await Promise.all(contexts.map(async(context,group)=>{
  for(let at=group;at<boxes.length;at+=contexts.length){
   const [mode,width,height,lang,skin]=boxes[at],errors=[];
   const page=await context.newPage();await page.setViewportSize({width,height});
   page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(lang=>{
    localStorage.setItem('3at-lang',lang);
    localStorage.setItem('3al-tabloh:online-map-consent:v2','accepted');
   },lang);
   await page.route('https://tile.openstreetmap.org/**',route=>route.fulfill({contentType:'image/png',body:png}));
   page.on('dialog',dlg=>dlg.accept());
   await page.goto(base+'?mode='+mode);const stage=page.locator('.auto-stage');await stage.waitFor();
   // Keep coverage for the Pearl palette without restoring the retired Drive Studio preference.
   if(skin)await page.evaluate(value=>{document.body.dataset.driveSkin=value},skin);
   const layout=await stage.evaluate(el=>{
    const box=sel=>el.querySelector(sel)?.getBoundingClientRect().toJSON();
    const drive=document.body.dataset.runtime==='drive',portrait=matchMedia('(orientation: portrait)').matches;
    const controls=drive&&portrait?['.portrait-vehicle-pick','.portrait-trip-action'].map(box):[];
    const media=drive&&portrait?Object.fromEntries(Object.entries({track:'.precision-media-metadata',source:'.precision-media-source',seek:'.precision-seek',play:'.auto-transport [data-auto-action=play]',previous:'.precision-media-previous',next:'.precision-media-next',raise:'.portrait-media-volume button:last-child',lower:'.portrait-media-volume button:first-child',select:'.auto-vehicle [data-active-vehicle]'}).map(([k,v])=>[k,box(v)])):{};
    const header=document.querySelector('.runtime-bar.auto-status'),bounds=n=>n?.getBoundingClientRect().toJSON();
    return {media,header:bounds(header),headerCells:[...header?.children||[]].filter(n=>n.getClientRects().length>0&&getComputedStyle(n).visibility!=='hidden').map(bounds),signals:[...header?.querySelectorAll('.auto-signals button')||[]].map(bounds),dockKeys:[...document.querySelectorAll('.auto-dock button')].map(bounds),dock:document.querySelector('.auto-dock')?.getBoundingClientRect().toJSON(),stageBottom:el.getBoundingClientRect().bottom,scrollH:el.scrollHeight,clientH:el.clientHeight,scrollW:el.scrollWidth,clientW:el.clientWidth,controls,legacyTrip:box('.precision-trip'),panels:[box('.auto-nav'),box('.auto-media'),box('.auto-vehicle'),...(drive?[box('.auto-cluster'),box(portrait?'.portrait-trip-bar':'.precision-trip')]:[])],rail:[...document.querySelectorAll('.precision-sidebar button')].map(n=>n.getBoundingClientRect().toJSON())}
   });const key=mode+'-'+width+'x'+height+'-'+lang+(skin?'-'+skin:'');
   if(skin==='pearl'){
    const selector=mode==='drive'?'.dial-inner b':'.precision-home-clock .clock';
    assert.equal(await page.locator(selector).evaluate(el=>getComputedStyle(el).color),'rgb(20, 46, 66)',key+' daylight foreground contrast');
    if(mode==='autohome'){
     const card=page.locator('.precision-home-clock');
     assert.match(await card.evaluate(el=>getComputedStyle(el).backgroundImage), /rgb\(255, 255, 255\)/,key+' daylight clock background contrast');
    }
   }
   assert.ok(layout.scrollW<=layout.clientW+2,key+': '+JSON.stringify(layout));assert.ok(layout.panels.every((b,i)=>mode==='drive'&&width<height&&i===2?b?.height===0:b&&b.height>=25&&b.width>=45),key+' collapsed card: '+JSON.stringify(layout));
   if(mode==='drive'&&width<height){
    const [map,music,vehicle,cluster,trip]=layout.panels;
    assert.ok(layout.controls[0].right<=layout.controls[1].left+1,key+' start control must be on the right');
    assert.equal(layout.legacyTrip?.height,0,key+' duplicate trip entry');
    assert.ok(layout.controls.every(b=>b&&b.height>=44&&b.width>=44),key+' trip controls too small');
    assert.ok(map.bottom<=trip.top+1&&trip.bottom<=Math.min(music.top,cluster.top)+1,key+' portrait trip row misplaced');
    assert.equal(vehicle.height,0,key+' separate vehicle card must be hidden in portrait Drive Mode');
    assert.ok(map.height>=height*.32,key+' map not using the space reclaimed: '+map.height);
    assert.ok(layout.header.height<=54&&layout.headerCells.every(b=>b.left>=layout.header.left&&b.right<=layout.header.right),key+' header must fit on one line: '+JSON.stringify({header:layout.header,cells:layout.headerCells}));
    assert.ok(layout.signals.length===2&&layout.signals.every(b=>b.height>=44&&b.width>=44&&b.top>=layout.header.top&&b.bottom<=layout.header.bottom)&&Math.abs(layout.signals[0].top-layout.signals[1].top)<1,key+' GPS/OBD moved out of header or too small');
    assert.ok(layout.dock.height<=50&&layout.dockKeys.every(b=>b.height>=44&&b.top>=layout.dock.top&&b.bottom<=layout.dock.bottom),key+' dock must fit without shrinking touch height');
    assert.ok(layout.scrollH<=layout.clientH+2,key+' portrait should not scroll: '+JSON.stringify(layout));
    assert.ok(Math.max(music.bottom,cluster.bottom)<=Math.min(layout.stageBottom,layout.dock.top)+1,key+' controls under dock');
    assert.ok(music.right<=cluster.left+1&&Math.abs(music.top-cluster.top)<=1,key+' music must be left of the dial');
    const {track,source,seek,play,previous,next,raise,lower,select}=layout.media;
    assert.equal(select?.height??0,0,key+' duplicate vehicle picker');
    for(const [name,b] of Object.entries({track,source,seek,play,previous,next,raise,lower})){
     assert.ok(b&&b.width>0&&b.left>=music.left-1&&b.right<=music.right+1&&b.top>=music.top-1&&b.bottom<=music.bottom+1,key+' clipped '+name+': '+JSON.stringify(layout.media));
    }
    for(const b of [source,play,previous,next,raise,lower])assert.ok(b.width>=44&&b.height>=44,key+' undersized media button');
    assert.ok(Math.abs(play.width-play.height)<=1,key+' play control is not round');
    assert.ok(Math.max(track.bottom,source.bottom)<=seek.top+1&&seek.bottom<=play.top+1&&play.bottom<=previous.top+1&&play.bottom<=next.top+1&&raise.bottom<=lower.top+1,key+' media controls are not in reference order');
   }
   const overlaps=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2;
   for(let i=0;i<layout.panels.length;i++)for(let j=i+1;j<layout.panels.length;j++)assert.equal(overlaps(layout.panels[i],layout.panels[j]),false,key+' overlap '+i+' '+j+' '+JSON.stringify(layout));
   const points=[{lat:30.03,lon:31.20},{lat:30.03,lon:31.22},{lat:30.045,lon:31.226},{lat:30.045,lon:31.241}];
   await page.evaluate(({lang,points})=>window.dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{phase:'guidance',points,turnDirection:'right',turnLabel:lang==='ar'?'لف يمين':null,instruction:lang==='ar'?'انعطف يمينًا إلى طريق الاختبار':'Turn right onto test road',distanceLabel:lang==='ar'?'١٢٠ م':'120 m'}})),{lang,points});
   if(mode==='drive'){
    const fits=await page.locator('.drive-next-turn').evaluate(x=>{let a=x.getBoundingClientRect(),b=x.parentElement.getBoundingClientRect();return a.right<=b.right+1&&a.bottom<=b.bottom+1&&a.top>=b.top-1});
    assert.equal(fits,true,key+' turn cue clipped');
   }
   if(outputs)await page.screenshot({path:path.join(outputs,key+'.png'),animations:'disabled'});
   if(mode==='drive'&&width===390&&height===844){
    for(const [label,id] of [['GPS','gpsPanel'],['OBD','obdWifi']]){
     await page.locator('.auto-signals').getByRole('button',{name:new RegExp('^'+label)}).click();
     if(label==='GPS'){
      const speed=page.locator('#cockpit-settings-drive-speed');
      await speed.waitFor();
      await speed.getByRole('button',{name:lang==='ar'?'قراءة GPS والأذونات':'GPS reading and permissions',exact:true}).click();
     }
     const panel=page.locator('#'+id+'[open]');
     await panel.waitFor();
     await panel.locator('.runtime-close').click();
     await panel.waitFor({state:'hidden'});
     if(label==='GPS'){
      const settings=page.locator('#driveLauncherPanel[open]');
      await settings.waitFor();
      await settings.locator('.runtime-close').click();
      await settings.waitFor({state:'hidden'});
     }
    }
    const player=page.locator('#mediaPlayer');
    await player.evaluate(x=>x.volume=.5);
    await page.locator('.portrait-media-volume button:last-child').click();
    assert.ok(Math.abs(await player.evaluate(x=>x.volume)-.6)<.001,key+' volume up');
    await page.locator('.portrait-media-volume button:first-child').click();
    assert.ok(Math.abs(await player.evaluate(x=>x.volume)-.5)<.001,key+' volume down');
   }
   if(mode==='autohome'&&(width===390||width===640)){
    await page.evaluate(()=>{
     const api={listApps:async()=>({apps:Array.from({length:10},(_,i)=>({packageName:'com.tabloh.fixture'+i,label:'Sample App '+i}))}),launchApp:async({packageName})=>{window.drawerFixtureLaunch=packageName}};
     window.Capacitor={...(window.Capacitor||{}),Plugins:{...window.Capacitor?.Plugins,TablohDrive:api},isNativePlatform:()=>true};
    });
    await page.locator('.precision-sidebar [data-auto-action=apps]').click();
    const drawer=page.locator('#driveAppsPanel'),tiles=drawer.locator('.drive-app-button');
    await tiles.first().waitFor();
    assert.equal(await tiles.count(),width>height?8:10,key+' drawer first page size');
    const size=await tiles.first().evaluate(el=>{
     const tile=el.getBoundingClientRect(),icon=el.querySelector('.drive-app-symbol').getBoundingClientRect(),label=el.querySelector('.drive-app-label').getBoundingClientRect();
     return {tile:tile.height,icon:icon.width,separate:icon.bottom<=label.top+1,plain:getComputedStyle(el).backgroundColor==='rgba(0, 0, 0, 0)'};
    });
    assert.ok(size.tile>=44&&size.tile<=92&&size.icon>=22&&size.icon<=56&&size.separate&&size.plain,key+' AutoHome app tiles should be compact and unframed: '+JSON.stringify(size));
    if(outputs)await page.screenshot({path:path.join(outputs,key+'-apps.png'),animations:'disabled'});
    await drawer.getByRole('button',{name:'Sample App 0',exact:true}).click();
    assert.equal(await page.evaluate(()=>window.drawerFixtureLaunch),'com.tabloh.fixture0',key+' compact tile did not launch selected app');
    await drawer.locator('.runtime-close').click();
   }
   if(mode==='drive'&&width<height){
    const canReach=await stage.locator('.auto-transport [data-auto-action=play]').evaluate(el=>{const b=el.getBoundingClientRect();return el.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2));});
    assert.equal(canReach,true,key+' player unreachable without scrolling');
    await stage.evaluate(el=>{el.scrollTop=0;});
   }
   if(mode==='drive'||width===640){
    await page.locator('.auto-nav .nav-compass').press('Enter');
    const full=page.locator('#navigationPanel.tabloh-map-expanded .tabloh-map');await full.waitFor();
    const size=await full.boundingBox();assert.ok(size.width>=width-2&&size.height>=height-2,key+' full map clipped');
    const back=page.locator('#navigationPanel .tabloh-map-back');assert.ok((await back.boundingBox()).height>=44);
    await back.click();
   }
   if(mode==='drive'&&width===390&&height===844&&lang==='en'){
    await page.goto(base+'?mode=drive&panel=navigation');
    const title=page.getByRole('heading',{name:'Navigation & directions',exact:true});
    await title.waitFor();
    assert.ok(await title.evaluate(el=>{
     const range=document.createRange();
     range.selectNodeContents(el);
     const lines=range.getClientRects(),bounds=el.getBoundingClientRect();
     return lines.length===1&&lines[0].left>=bounds.left-1&&lines[0].right<=bounds.right+1;
    }),key+' navigation title must fit on one line');
   }
   assert.deepEqual(errors,[],key);await page.close();
  }
  }));
  console.log('PASS: '+boxes.length+' Drive/AutoHome configurations, layout, route cue and expanded map');
 } finally {await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
