'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(process.env.TABLOH_COCKPIT_ROOT||path.join(__dirname,'..',fs.existsSync(path.join(__dirname,'../dist-android/cockpit/index.html'))?'dist-android':'.'));
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
const key='3al-tabloh:autohome:standby:v1';
const layouts=[['signature',1280,640,'ar'],['mono',390,844,'en'],['night',640,240,'ar'],['split',360,780,'ar'],['orbit',1024,480,'en'],['instrument',640,240,'en'],['led',390,844,'ar'],['mono-xl',320,568,'ar'],['flip-gt',640,240,'en'],['champagne',390,844,'ar'],['midnight',1366,768,'en'],['sport-analog',390,844,'ar'],['night-tunnel',320,568,'ar'],['night-tunnel',640,240,'en'],['night-tunnel',1024,350,'ar']];
(async()=>{
 const server=http.createServer((req,res)=>{
  const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!file.startsWith(root+path.sep))return res.writeHead(404).end();
  fs.readFile(file,(err,data)=>res.writeHead(err?404:200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(err?'Not Found':data));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try {
  browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  const base='http://127.0.0.1:'+server.address().port+'/cockpit/index.html';
  const create=async(theme,width,height,lang,withBattery=false)=>{
   const page=await browser.newPage({viewport:{width,height}});page.setDefaultTimeout(5500);
   await page.route('**/*',r=>r.request().url().startsWith(base.split('/cockpit/')[0]+'/')?r.continue():r.abort());
   await page.addInitScript(({key,theme,lang,withBattery})=>{
    localStorage.setItem('3at-lang',lang);
    if(theme&&!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({theme,controls:theme==='night-tunnel',...(withBattery?{battery:true}:{})}));
    if(withBattery)Object.defineProperty(navigator,'getBattery',{value:async()=>Object.assign(new EventTarget(),{level:.64})});
   },{key,theme,lang,withBattery});return page;
  };
  const capture=process.env.TABLOH_STANDBY_CAPTURE;if(capture)fs.mkdirSync(capture,{recursive:true});
  for(const [theme,width,height,lang] of layouts){
   const page=await create(theme,width,height,lang,theme==='orbit'),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base+'?mode=autohome');const start=page.locator('#unifiedStatusBar [data-chrome-action=sleep]');await start.waitFor();
   const [b,a]=await Promise.all([start.boundingBox(),page.locator('#unifiedStatusBar [data-chrome-action=clock]').boundingBox()]);
   assert.ok(b.width>=29&&b.height>=44&&b.x+b.width<=a.x+1,'standby action and clock fit without overlap '+theme);
   if(theme==='night-tunnel')await page.evaluate(()=>{
    const cap=window.Capacitor||{};
    cap.isNativePlatform=()=>true;cap.getPlatform=()=>'android';
    cap.Plugins??={};cap.Plugins.TablohDrive??={setStandbyScreenOn:async({enabled})=>({enabled})};
    window.Capacitor=cap;
   });
   await start.click();
   const dialog=page.locator('.tabloh-standby[open]');await dialog.waitFor();
   assert.equal(await dialog.getAttribute('data-theme'),theme);
   await dialog.locator('.standby-tap-zone').hover({position:{x:8,y:30}});
   const geo=await dialog.evaluate(el=>{
    const box=el.getBoundingClientRect().toJSON(),watch=el.querySelector('.standby-watch').getBoundingClientRect().toJSON();
    const tap=getComputedStyle(el.querySelector('.standby-tap-zone'));
    return {box,watch,bg:getComputedStyle(el).backgroundColor,tapBg:tap.backgroundColor,tapImage:tap.backgroundImage};
   });
   assert.equal(geo.bg,'rgb(0, 0, 0)');
   assert.equal(geo.tapBg,'rgba(0, 0, 0, 0)');assert.equal(geo.tapImage,'none');
   assert.ok(geo.box.width>=width-1&&geo.box.height>=height-1&&geo.watch.height>20&&geo.watch.top>=0&&geo.watch.bottom<=height,JSON.stringify({theme,width,height,geo}));
   if(theme==='night')assert.ok(geo.watch.y+geo.watch.height/2>height*.55,'Night belongs low in the display');
   if(theme==='signature')assert.equal(await dialog.locator('.standby-analog i').count(),63);
   if(theme==='split')assert.equal(await dialog.locator('.standby-split span').count(),2);
   if(theme==='orbit'){await dialog.getByText('Battery 64%').waitFor();assert.match(await dialog.locator('.standby-orbit').getAttribute('style'),/--arc:/)}
   if(theme==='sport-analog'){
    const dial=dialog.locator('.standby-designer-dial svg');
    assert.equal(await dial.locator(':scope > rect').count(),12);
    assert.ok(await dial.locator('.standby-dial-second').getAttribute('transform'));
   }
   if(theme==='night-tunnel'){
    await page.waitForFunction(()=>document.querySelector('.standby-tunnel-art').naturalWidth>0);
    const picture=await dialog.locator('.standby-tunnel-art').boundingBox();
    if(width>height)assert.ok(picture.x>geo.watch.right,'Art and time stay separate in landscape');
    else assert.ok(picture.y>=geo.watch.bottom,'Art follows the time in portrait');
   }
   if(capture)await page.screenshot({path:path.join(capture,theme+'-'+width+'x'+height+'.png'),animations:'disabled'});
   await dialog.locator('.standby-tap-zone').click({position:{x:8,y:30}});await dialog.waitFor({state:'hidden'});
   await start.click();await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
   assert.deepEqual(errors,[]);
   await page.close();
  }
  const page=await create(null,1280,640,'en');
  await page.goto(base+'?mode=autohome');const start=page.locator('#unifiedStatusBar [data-chrome-action=sleep]');await start.waitFor();
  const state=page.locator('.tabloh-standby'),stage=page.locator('.auto-stage');
  const blank=await stage.evaluate(el=>{
   const r=el.getBoundingClientRect();
   for(let y=r.top+8;y<r.bottom-8;y+=8)for(let x=r.left+8;x<r.right-8;x+=8)if(document.elementFromPoint(x,y)===el)return {x,y};
  });
  assert.ok(blank,'wide AutoHome has a genuine blank stage target');
  await page.mouse.dblclick(blank.x,blank.y,{delay:64});await state.waitFor({state:'visible'});await page.keyboard.press('Escape');
  assert.equal(await state.evaluate(d=>d.open),false);
  const media=page.locator('.auto-media');
  await media.evaluate(el=>{for(let i=0;i<2;i++)for(const type of ['pointerdown','pointerup'])el.dispatchEvent(new PointerEvent(type,{bubbles:true,isPrimary:true,button:0,clientX:12,clientY:12}))});
  assert.equal(await state.evaluate(d=>d.open),false,'cards cannot activate standby');
  await page.locator('#unifiedStatusBar [data-chrome-action=settings]').click();
  await page.locator('[data-settings-section="visual"]').click();
  await page.locator('[data-appearance-entry=standby]').click();
  const dialog=page.locator('.standby-settings[open]');
  const savedBefore=await page.evaluate(k=>localStorage.getItem(k),key);
  const time=dialog.getByLabel('Standby appearance',{exact:true});
  const color=dialog.getByLabel('Sport Analog color',{exact:true});
  const preview=dialog.getByRole('button',{name:'Preview full screen',exact:true});
  await time.selectOption('sport-analog');
  for(const palette of ['green','ice','gold']){
   await color.selectOption(palette);await preview.click();await state.waitFor();
   assert.equal(await state.getAttribute('data-palette'),palette);
   assert.equal(await state.getAttribute('data-preview'),'true');
   assert.equal(await state.locator('.standby-lock').isVisible(),false);
   assert.equal(await page.evaluate(()=>history.state?.tablohAutoHomeStandby===true),false);
   await page.keyboard.press('Escape');await state.waitFor({state:'hidden'});
   assert.equal(await dialog.isVisible(),true);
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),savedBefore,'Draft is never saved by preview');
  }
  await time.selectOption('night-tunnel');
  await dialog.getByLabel('Music controls',{exact:true}).check();
  await preview.click();await state.waitFor();
  assert.ok(await state.locator('.standby-transport-play').isDisabled(),'Preview controls are inert');
  await state.getByRole('button',{name:'Close preview',exact:true}).click();await state.waitFor({state:'hidden'});
  await dialog.getByLabel('Music controls',{exact:true}).uncheck();
  await time.selectOption('orbit');
  await dialog.getByLabel('Time format',{exact:true}).selectOption('12');
  await dialog.getByLabel('Clock size',{exact:true}).selectOption('large');
  await dialog.getByLabel('Double-tap the empty background',{exact:true}).uncheck();
  await dialog.getByLabel('Day and date',{exact:true}).check();
  await dialog.getByLabel('Now playing',{exact:true}).check();
  await dialog.getByRole('button',{name:'Save',exact:true}).click();
  await page.locator('#driveLauncherPanel .runtime-close').click();
  await page.mouse.dblclick(blank.x,blank.y,{delay:64});assert.equal(await state.evaluate(d=>d.open),false,'gesture can be disabled');
  await start.click();await state.waitFor({state:'visible'});
  assert.equal(await state.getAttribute('data-theme'),'orbit');assert.equal(await state.getAttribute('data-size'),'large');assert.ok(await state.locator('.standby-date').isVisible());assert.equal(await state.locator('.standby-track').isVisible(),false);
  await page.evaluate(()=>{
   document.getElementById('autoTrack').textContent='Test song';
   document.querySelector('.auto-media [data-auto-action="play"]').setAttribute('aria-pressed','true');
  });
  await state.getByText('Test song').waitFor();
  await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{phase:'guidance'}})));
  await state.waitFor({state:'hidden'});assert.ok(await start.isDisabled());
  await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{phase:'idle'}})));
  await start.click();await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed',{detail:{kmh:20}})));
  await state.waitFor({state:'hidden'});assert.ok(await start.isDisabled());
  await page.waitForFunction(()=>history.state?.tablohAutoHomeStandby!==true);
  await page.reload();await start.click();assert.equal(await state.getAttribute('data-theme'),'orbit','settings persist after reload');
  await page.goto(base+'?mode=drive');await page.locator('.auto-stage').waitFor();
  assert.equal(await page.locator('.standby-open,.tabloh-standby,.standby-config').count(),0);
  console.log('PASS: 15 rendered layout cases, preview and three palettes, true black, header geometry, edit/persist, double-tap guard, widgets, motion/navigation and AutoHome-only.');
 }finally{await browser?.close();server.close()}
})().catch(error=>{console.error(error);process.exitCode=1});

