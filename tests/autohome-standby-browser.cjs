'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(process.env.TABLOH_COCKPIT_ROOT||path.join(__dirname,'..',fs.existsSync(path.join(__dirname,'../dist-android/cockpit/index.html'))?'dist-android':'.'));
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
const key='3al-tabloh:autohome:standby:v1';
const layouts=[['signature',1280,640,'ar'],['mono',390,844,'en'],['night',640,240,'ar'],['split',360,780,'ar'],['orbit',1024,480,'en'],['instrument',640,240,'en'],['led',390,844,'ar']];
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
    if(theme&&!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({theme,...(withBattery?{battery:true}:{} )}));
    if(withBattery)Object.defineProperty(navigator,'getBattery',{value:async()=>Object.assign(new EventTarget(),{level:.64})});
   },{key,theme,lang,withBattery});return page;
  };
  const capture=process.env.TABLOH_STANDBY_CAPTURE;if(capture)fs.mkdirSync(capture,{recursive:true});
  for(const [theme,width,height,lang] of layouts){
   const page=await create(theme,width,height,lang,theme==='orbit'),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base+'?mode=autohome');const start=page.locator('.standby-open');await start.waitFor();
   const exit=page.locator('.auto-status>button:not(.standby-open)');
   const [b,a]=await Promise.all([start.boundingBox(),exit.boundingBox()]);
   assert.ok(b.width>=44&&b.height>=44&&b.x+b.width<=a.x+1,'touch target and separate header actions '+theme);
   await start.click();
   const dialog=page.locator('.tabloh-standby[open]');await dialog.waitFor();
   assert.equal(await dialog.getAttribute('data-theme'),theme);
   await dialog.locator('.standby-tap-zone').hover();
   const geo=await dialog.evaluate(el=>{
    const box=el.getBoundingClientRect().toJSON(),watch=el.querySelector('.standby-watch').getBoundingClientRect().toJSON();
    const tap=getComputedStyle(el.querySelector('.standby-tap-zone'));
    return {box,watch,bg:getComputedStyle(el).backgroundColor,tapBg:tap.backgroundColor,tapImage:tap.backgroundImage};
   });
   assert.equal(geo.bg,'rgb(0, 0, 0)');
   assert.equal(geo.tapBg,'rgba(0, 0, 0, 0)');assert.equal(geo.tapImage,'none');
   assert.ok(geo.box.width>=width-1&&geo.box.height>=height-1&&geo.watch.height>20&&geo.watch.top>=0&&geo.watch.bottom<=height);
   if(theme==='night')assert.ok(geo.watch.y+geo.watch.height/2>height*.55,'Night belongs low in the display');
   if(theme==='signature')assert.equal(await dialog.locator('.standby-analog i').count(),63);
   if(theme==='split')assert.equal(await dialog.locator('.standby-split span').count(),2);
   if(theme==='orbit'){await dialog.getByText('Battery 64%').waitFor();assert.match(await dialog.locator('.standby-orbit').getAttribute('style'),/--arc:/)}
   if(capture)await page.screenshot({path:path.join(capture,theme+'.png')});
   await dialog.locator('.standby-tap-zone').click();await dialog.waitFor({state:'hidden'});
   await start.click();await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
   assert.deepEqual(errors,[]);
   await page.close();
  }
  const page=await create(null,1280,640,'en');
  await page.goto(base+'?mode=autohome');const start=page.locator('.standby-open');await start.waitFor();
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
  await page.locator('.precision-sidebar [data-auto-action=settings]').click();
  await page.getByRole('button',{name:'Customize standby',exact:true}).click();
  const dialog=page.locator('.standby-settings[open]');
  await dialog.getByLabel('Clock theme',{exact:true}).selectOption('orbit');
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
  console.log('PASS: 7 rendered themes, true black, header geometry, edit/persist, double-tap guard, widgets, motion/navigation and AutoHome-only.');
 }finally{await browser?.close();server.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
