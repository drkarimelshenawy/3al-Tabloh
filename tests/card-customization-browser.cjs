'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const root=path.resolve(process.env.TABLOH_TEST_SITE||'dist-android');
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
 try{const b=await fs.readFile(f);res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(b)}catch{res.writeHead(404).end()}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
});
(async()=>{
 let browser;
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  await page.addInitScript(()=>{
   localStorage.setItem('3at-lang','en');
   for(const mode of ['drive','autohome'])localStorage.setItem('3al-tabloh:cockpit:guide:v1:'+mode,'done');
  });
  const drag=async(locator,dx,dy,touch=false)=>{
   await locator.scrollIntoViewIfNeeded();
   const {x,y,width,height}=await locator.boundingBox();
   const origin={x:x+width/2,y:y+height/2};
   if(touch){
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[origin]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:origin.x+dx,y:origin.y+dy}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:false});
    await cdp.detach();
   }else{
    await page.mouse.move(origin.x,origin.y);await page.mouse.down();
    await page.mouse.move(origin.x+dx,origin.y+dy,{steps:8});await page.mouse.up();
   }
  };
  const tint=async(locator,value)=>locator.evaluate((n,v)=>{n.value=v;n.dispatchEvent(new Event('change',{bubbles:true}))},value);
  const choice=async(page,theme)=>{
   const hub=page.locator('.appearance-hub');
   await hub.locator('[data-appearance-entry=theme]').click();
   const editor=page.locator('#live-design');
   await editor.locator('[data-value="'+theme+'"]').click();
   await editor.locator('.live-save').click();
   await editor.waitFor({state:'hidden'});
  };
  await page.goto(origin+'/cockpit/index.html?mode=autohome&appearance=1');
  await choice(page,'titanium');
  await page.locator('#driveLauncherPanel .runtime-close').click();
  const edit=()=>page.locator('#unifiedStatusBar [data-chrome-action=edit]').click();
  const home=page.locator('.home-grid-editor[open]');
  const clock=page.locator('#cockpit .precision-home-clock');
  await edit();
  await home.locator('[data-grid-slot=clock]').click();
  const homeColor=home.locator('[data-home-grid-color]');
  await tint(homeColor,'#a43376');
  assert.equal(await clock.evaluate(n=>n.style.getPropertyValue('--custom-card-tone')),'#a43376');
  const before=await clock.evaluate(n=>getComputedStyle(n).backgroundColor);
  assert.ok(before&&before!=='rgba(0, 0, 0, 0)','tint paints the actual visible tile');
  await home.getByRole('button',{name:'Cancel',exact:true}).click();
  assert.equal(await clock.getAttribute('data-custom-card-tone'),null);
  await edit();await home.locator('[data-grid-slot=clock]').click();
  await tint(homeColor,'#a43376');
  const pitch=(await home.locator('.home-grid-board').boundingBox()).width/12;
  await drag(home.locator('[data-home-card-resize=clock]'),-pitch,0,true);
  const clockGrid=()=>home.locator('[data-grid-slot=clock]').evaluate(n=>n.style.gridArea);
  assert.equal(await clockGrid(),'1 / 1 / 3 / 12','touch resizes the tile itself');
  await home.locator('[data-grid-slot=clock]').press('Shift+ArrowRight');
  assert.equal(await clockGrid(),'1 / 1 / 3 / 13','keyboard resizes the same draft');
  await drag(home.locator('[data-home-card-resize=clock]'),0,50);
  assert.equal(await clockGrid(),'1 / 1 / 3 / 13','tiles cannot expand over their neighbors');

  await home.getByRole('combobox',{name:'Swap with card',exact:true}).selectOption('weather');
  await home.getByRole('button',{name:'Swap',exact:true}).click();
  assert.equal(await home.locator('[data-grid-slot=clock]').evaluate(n=>n.style.gridArea),'3 / 1 / 5 / 7');
  await home.getByRole('button',{name:'Landscape',exact:true}).click();
  assert.equal(await homeColor.inputValue(),'#8094a8');
  await tint(homeColor,'#2244aa');
  await home.getByRole('button',{name:'Save',exact:true}).click();
  await page.reload();assert.equal(await clock.evaluate(n=>n.style.getPropertyValue('--custom-card-tone')),'#a43376');
  await page.setViewportSize({width:900,height:450});
  await page.waitForFunction(()=>document.querySelector('#cockpit .precision-home-clock')?.style.getPropertyValue('--custom-card-tone')==='#2244aa');
  await page.goto(origin+'/cockpit/index.html?mode=autohome&appearance=1');
  await choice(page,'crystal');
  assert.equal(await clock.getAttribute('data-custom-card-tone'),null);
  await page.goto(origin+'/cockpit/index.html?mode=drive&appearance=1');
  await choice(page,'titanium');
  await page.locator('#driveLauncherPanel .runtime-close').click();
  await edit();const drive=page.locator('#pro-drive-layout-editor[open]');
  const pick=id=>drive.locator('[data-pro-layout-focus="'+id+'"]');
  await pick('media-toggle').check();
  const driveGrip=drive.locator('[data-drive-card-resize=media]');
  await driveGrip.press('ArrowRight');
  await driveGrip.press('ArrowRight');
  assert.equal(await pick('media-size').inputValue(),'wide');
  await drag(driveGrip,-70,0);
  assert.equal(await pick('media-size').inputValue(),'compact','drag adjusts the actual selected Drive card size');
  await pick('media-slot').selectOption('end');

  await tint(pick('media-color'),'#3373a4');await tint(pick('navigation-color'),'#884424');
  await pick('primary-space').selectOption('map');
  await drive.getByRole('button',{name:'Save this orientation',exact:true}).click();
  const driveState=()=>page.evaluate(()=>TablohCockpitLayout.getState('hybrid','landscape'));
  assert.equal((await driveState()).emphasis,'map');
  assert.deepEqual((await driveState()).colors,{navigation:'#884424',media:'#3373a4'});
  assert.equal((await driveState()).sizes.media,'compact');assert.equal((await driveState()).slots.media,'end');
  const map=page.locator('#cockpit .auto-nav');
  assert.equal(await map.evaluate(n=>n.style.getPropertyValue('--custom-card-tone')),'#884424');
  await edit();await tint(pick('navigation-color'),'#998811');await drive.getByRole('button',{name:'Cancel',exact:true}).click();
  assert.equal(await map.evaluate(n=>n.style.getPropertyValue('--custom-card-tone')),'#884424');
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>!document.querySelector('#cockpit .auto-nav')?.hasAttribute('data-custom-card-tone'));
  await page.setViewportSize({width:900,height:450});
  await edit();await pick('pattern').selectOption('on-the-road');
  await tint(pick('companion-color'),'#346287');
  await pick('primary-space').selectOption('speed');
  await drive.getByRole('button',{name:'Save this orientation',exact:true}).click();
  const roadCard=page.locator('.on-road-card');
  await roadCard.waitFor();
  assert.equal(await roadCard.evaluate(n=>n.style.getPropertyValue('--custom-card-tone')),'#346287');
  assert.equal(await page.evaluate(()=>TablohCockpitLayout.getState('on-the-road','landscape').emphasis),'speed');
  assert.deepEqual(errors,[]);
  console.log('PASS per-card color, size and position; cancel, reload, both modes, orientations and isolated themes');
 }finally{await browser?.close();if(server.listening)await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
