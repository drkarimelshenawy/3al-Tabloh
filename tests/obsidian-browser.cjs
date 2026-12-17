'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http');
const theme=process.env.TABLOH_VISUAL_THEME||'obsidian';
const silver=theme==='silver-light',titanium=theme==='titanium-metal';
const palette=titanium?'rgb(101, 77, 125)':silver?'rgb(45, 99, 141)':'rgb(241, 186, 144)';
const root=path.resolve(process.env.TABLOH_TEST_SITE||'dist-android'),out=process.env.TABLOH_CAPTURE_DIR;
const type={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!file.startsWith(root+path.sep))return res.writeHead(404).end();
 try{const bytes=await fs.readFile(file);res.writeHead(200,{'Content-Type':type[path.extname(file)]||'application/octet-stream'}).end(bytes)}
 catch{if(!res.headersSent)res.writeHead(404);res.end()}
});
(async()=>{
 let browser;
 try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'allow'});
 const errors=[];page.on('pageerror',e=>errors.push(e.stack));
 await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 await page.addInitScript(()=>{
  if(!localStorage.getItem('3at-lang'))localStorage.setItem('3at-lang','ar');
  for(const m of ['drive','autohome'])localStorage.setItem('3al-tabloh:cockpit:guide:v1:'+m,'done');
 });
 await page.goto(origin+'/index.html#/home');await page.locator('.onboarding-v05').waitFor();
 await page.evaluate(()=>new Promise((resolve,reject)=>{
  const q=indexedDB.open('3alTablohDB');q.onerror=()=>reject(q.error);
  q.onsuccess=()=>{
   const db=q.result,tx=db.transaction(['vehicles','settings'],'readwrite');
   tx.objectStore('vehicles').put({id:'obsidian-fixture',status:'active',make:'Chevrolet',model:'Lanos',year:2019,vehicleKind:'car'});
   tx.objectStore('settings').put({id:'activeVehicleId',value:'obsidian-fixture'});
   tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error);
  };
 }));
 for(const mode of ['autohome','drive']){
  await page.goto(origin+'/cockpit/index.html?mode='+mode+'&appearance=1');
  await page.locator('[data-appearance-entry=theme]').click();
  assert.equal(await page.locator('#live-design [data-value]').count(),5);
  await page.locator('#live-design [data-value='+theme+']').click();
  await page.locator('#live-design .live-save').click();
  await page.waitForFunction(({mode,theme})=>JSON.parse(localStorage.getItem('3al-tabloh:appearance-active:v1')||'{}').surfaces?.[mode]?.theme===theme,{mode,theme});
  await page.locator('body[data-p7-theme='+theme+']').waitFor();
  await page.goto(origin+'/cockpit/index.html?mode='+mode);
  await page.locator('#unifiedStatusBar').waitFor();
  await page.locator('body[data-p7-theme='+theme+']').waitFor();
  assert.equal(await page.locator('body').getAttribute('data-p7-theme'),theme);
  for(const [width,height] of [[1280,720],[390,844],[320,568]]){
   await page.setViewportSize({width,height});
   await page.waitForFunction(({width,height})=>window.innerWidth===width&&window.innerHeight===height&&matchMedia('(orientation: landscape)').matches===(width>height),{width,height});
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));

   const status=page.locator('#unifiedStatusBar');await status.waitFor();
   assert.equal(await status.locator('[data-chrome-action=settings]').isVisible(),true);
   const overlaps=await page.locator('#cockpit>.auto-stage').evaluate(stage=>{
    const list=[...stage.children].filter(el=>{const r=el.getBoundingClientRect();return r.width>1&&r.height>1&&getComputedStyle(el).visibility==='visible'&&getComputedStyle(el).position!=='absolute';});
    const hit=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2;
    return list.flatMap((a,i)=>list.slice(i+1).filter(b=>hit(a.getBoundingClientRect(),b.getBoundingClientRect())).map(b=>[a.className,b.className]));
   });
   assert.deepEqual(overlaps,[],theme+' '+mode+' '+width+'×'+height+' has overlapping cards');

   if(mode==='autohome'){
    const car=page.locator('#cockpit .auto-stage > .auto-vehicle');
    await car.locator('.garage-photo').waitFor();
    assert.match(await car.locator('.garage-photo').getAttribute('alt'),/Chevrolet Lanos/);
    const state=await page.evaluate(()=>{
     const box=q=>document.querySelector(q).getBoundingClientRect();
     return {car:box('.auto-stage>.auto-vehicle').toJSON(),time:box('.auto-stage>.precision-home-clock').toJSON(),map:box('.auto-stage>.pro-home-open-map').toJSON(),stage:box('.auto-stage').toJSON()};
    });
    if(width>height)assert.ok((silver||titanium?state.car.right<state.time.left:state.car.left>state.time.right)&&state.car.width>state.stage.width/2);
    if(titanium){
     const feature=await page.locator('.precision-home-clock').evaluate(n=>({panel:getComputedStyle(n).backgroundColor,time:getComputedStyle(n.querySelector('#time')).color}));
     assert.equal(feature.panel,'rgb(59, 49, 70)','Titanium clock must retain dark contrast');
     assert.equal(feature.time,'rgb(255, 248, 245)');
    }
    if(width<height){
     await page.waitForFunction(()=>{
      const stage=document.querySelector('.auto-stage'),map=stage?.querySelector('.pro-home-open-map');
      return stage&&map&&map.getBoundingClientRect().width>=stage.getBoundingClientRect().width*.9;
     },null,{timeout:5000});
    }
   }else{
    const stage=page.locator('.auto-stage');
    assert.equal(await page.locator('body').getAttribute('data-pro-layout'),theme);
    assert.equal(await page.locator('body').getAttribute('data-cockpit-gauge'),titanium?'pro-minimal':silver?'pro-digital':'pro-classic');
    const map=await stage.locator('.auto-nav').boundingBox(),speed=await stage.locator('.auto-cluster').boundingBox();
    if(width>height)assert.ok(titanium?map.y+map.height<=speed.y&&map.width>=width*.92:(silver?map.x+map.width<=speed.x:map.x>=speed.x+speed.width)&&map.width>speed.width*1.5,JSON.stringify({map,speed}));
    else assert.ok(map.y<speed.y&&map.width>=width*.9&&map.height>height*.48,JSON.stringify({map,speed}));
    await page.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{
     phase:'guidance',instruction:'كمّل مستقيم',turnDirection:'straight',distanceLabel:'٣٥٠ متر',tripLabel:'١٢ دقيقة · تجربة',
     points:[{lon:31.22,lat:30.025},{lon:31.23,lat:30.029},{lon:31.235,lat:30.055},{lon:31.27,lat:30.06}]
    }})));
    assert.equal(await page.locator('.drive-route-path').evaluate(n=>getComputedStyle(n).stroke),palette);
    assert.equal(await page.locator('.drive-map-end-trip').isVisible(),true);
   }
   if(out&&width!==320){await page.locator('#tabloh-startup').waitFor({state:'hidden'});await fs.mkdir(out,{recursive:true});await page.screenshot({path:path.join(out,theme+'-'+mode+'-'+width+'.png')});}
  }
  if(mode==='autohome'){
   await page.setViewportSize({width:1280,height:720});
   await page.locator('#tabloh-startup').waitFor({state:'hidden'});
   const edit=page.locator('#unifiedStatusBar [data-chrome-action=edit]'),dialog=page.locator('.home-grid-editor[open]');
   const clock=dialog.locator('[data-grid-slot=clock]'),weather=dialog.locator('[data-grid-slot=weather]');
   const area=slot=>slot.evaluate(n=>n.style.gridArea);
   const weatherCard=page.locator('.auto-stage [data-reference-card=weather]');
   await edit.click();await dialog.waitFor();
   const initialClock=await area(clock),initialWeather=await area(weather);
   await dialog.locator('[aria-label="تبديل مع بطاقة"]').selectOption('weather');
   await dialog.getByRole('button',{name:'تبديل',exact:true}).click();
   assert.equal(await area(clock),initialWeather);
   assert.equal(await area(weather),initialClock);
   const picker=dialog.locator('[aria-label="البطاقة المراد تعديلها"]');
   const toggle=dialog.locator('[data-home-grid-visibility]');
   await picker.selectOption('weather');await toggle.click();assert.equal(await weatherCard.isVisible(),false);
   await toggle.click();assert.equal(await weatherCard.isVisible(),true);
   await toggle.click();assert.equal(await weatherCard.isVisible(),false);
   await picker.selectOption('map');assert.equal(await toggle.isDisabled(),true);
   await picker.selectOption('clock');
   await clock.press('Shift+ArrowLeft');const smaller=await area(clock);
   assert.notEqual(smaller,initialWeather);
   const grip=clock.locator('[data-home-card-move]');
   const bounds=await grip.boundingBox(),board=await dialog.locator('.home-grid-board').boundingBox();
   await page.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
   await page.mouse.down();
   await page.mouse.move(bounds.x+bounds.width/2+(board.width-8)/12,bounds.y+bounds.height/2,{steps:6});
   await page.mouse.up();
   assert.notEqual(await area(clock),smaller,'drag must move an optional card to free space');
   const chosenArea=await area(clock);
   await dialog.getByRole('button',{name:'حفظ',exact:true}).click();await dialog.waitFor({state:'hidden'});
   await page.reload();await page.locator('body[data-p7-theme='+theme+']').waitFor();
   await page.locator('#tabloh-startup').waitFor({state:'hidden'});
   assert.equal(await weatherCard.isVisible(),false);
   assert.equal(await page.locator('.auto-stage').evaluate(n=>n.style.getPropertyValue('--cm-clock-wide').replaceAll(' ','')),chosenArea.replaceAll(' ',''));
   await page.setViewportSize({width:390,height:844});
   await weatherCard.waitFor({state:'visible'});
  }
  if(mode==='drive'){
   await page.setViewportSize({width:1280,height:720});
   await page.reload();
   await page.locator('#tabloh-startup').waitFor({state:'hidden'});
   await page.locator('#unifiedStatusBar [data-chrome-action=edit]').click();
   const editor=page.locator('#pro-drive-layout-editor[open]');
   await editor.waitFor();
   await editor.locator('[data-pro-layout-focus=side]').selectOption(silver||titanium?'end':'start');
   const obd=editor.locator('[data-pro-layout-focus=obd-toggle]');
   await obd.uncheck();assert.equal(await editor.locator('[data-pro-layout-focus=obd-size]').count(),0);
   await editor.locator('.pro-layout-save').click();await editor.waitFor({state:'hidden'});
   await page.locator('#cockpit .auto-stage > .pro-drive-obd').waitFor({state:'hidden'});
   await page.reload();await page.locator('body[data-p7-theme='+theme+']').waitFor();
   assert.equal(await page.evaluate(theme=>TablohCockpitLayout.getState(theme,'landscape').cards.obd),false, 'Drive hide must persist');
   await page.locator('#tabloh-startup').waitFor({state:'hidden'});
   await page.locator('#unifiedStatusBar [data-chrome-action=edit]').click();
   await editor.waitFor();
   await obd.check();
   await editor.locator('[data-pro-layout-focus=side]').selectOption(silver||titanium?'end':'start');
   await editor.locator('[data-pro-layout-focus=obd-size]').selectOption('wide');
   const tint=editor.locator('[data-pro-layout-focus=obd-color]');
   await tint.evaluate(n=>{n.value='#334455';n.dispatchEvent(new Event('change',{bubbles:true}))});
   await editor.locator('.pro-layout-save').click();
   await editor.waitFor({state:'hidden'});
   await page.reload();
   await page.locator('#unifiedStatusBar').waitFor();
  await page.locator('body[data-p7-theme='+theme+']').waitFor();
   const state=await page.evaluate(theme=>['landscape','portrait'].map(orientation=>TablohCockpitLayout.getState(theme,orientation)),theme);
   await page.locator('#cockpit .auto-stage > .pro-drive-obd').waitFor({state:'visible'});
   assert.deepEqual(state.map(x=>[x.side,x.sizes.obd,x.colors?.obd]),[[silver||titanium?'end':'start','wide','#334455'],[silver||titanium?'start':'end','medium',undefined]]);
  }
 }
 assert.deepEqual(errors,[]);
 console.log(theme+': PASS both independent UI pickers, persisted after reload; six mode/size cases, original Garage vehicle, themed route and gauge, and protected portrait map.');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
