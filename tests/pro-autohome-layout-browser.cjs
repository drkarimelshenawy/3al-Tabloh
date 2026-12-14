'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.json':'application/json'};
async function serve(){
 const root=path.resolve(__dirname,fs.existsSync(path.join(__dirname,'../dist-android/cockpit/index.html'))?'../dist-android':'..');
 const server=http.createServer((req,res)=>{
  const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!file.startsWith(root+path.sep))return res.writeHead(404).end();
  fs.readFile(file,(error,data)=>res.writeHead(error?404:200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(error?'Not found':data));
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 return server;
}
const home='/cockpit/index.html?mode=autohome';
const key='3al-tabloh:autohome:pro-layout:v1';
const out=process.env.TABLOH_SCREENSHOTS;
(async()=>{
 const server=process.env.TABLOH_TEST_ORIGIN?null:await serve();
 const host=process.env.TABLOH_TEST_ORIGIN||'http://127.0.0.1:'+server.address().port;
 let browser;
 try{
 browser=await chromium.launch({headless:true,executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
 for(const [width,height,lang] of [[390,844,'ar'],[1024,600,'ar'],[320,568,'en'],[800,480,'en']]){
  const page=await browser.newPage({viewport:{width,height}});
  const failures=[];
  page.on('pageerror',e=>failures.push(e.message));
  const load=async()=>{await page.goto(host+home);await page.locator('#driveLauncherPanel .pro-home-entry:not([data-touch-lock]):not([data-vehicle-studio])').waitFor({state:'attached'});await page.locator('.auto-stage').waitFor()};
  const openSettings=async(section)=>{
   const selected=page.locator('[data-settings-section='+section+']');
   if(!await page.locator('#driveLauncherPanel').evaluate(el=>el.open))await page.locator('.precision-sidebar [data-auto-action=settings]').click();
   if(await selected.isVisible())await selected.click();
   else await page.evaluate(section=>document.dispatchEvent(new CustomEvent('tabloh-open-cockpit-settings',{detail:{section}})),section);
  };
  const open=async()=>{await openSettings('visual');await page.locator('#driveLauncherPanel .pro-home-entry:not([data-touch-lock]):not([data-vehicle-studio])').click();};
  await page.route('**/*',r=>r.request().url().startsWith(host)?r.continue():r.abort());
  await page.addInitScript(({lang})=>localStorage.setItem('3at-lang',lang),{lang});
  await load();
  const stage=page.locator('.auto-stage');
  await stage.evaluate(el=>{window.originalStage=el;window.originalMedia=el.querySelector('.auto-media');window.originalVehicle=el.querySelector('.auto-vehicle')});
  assert.equal(await page.locator('body').getAttribute('data-pro-home-layout'),null);
  for(const id of ['classic','smart','apps','minimal']){
   await open();await page.locator('[data-home-layout='+id+']').click();
   assert.equal(await page.locator('body').getAttribute('data-pro-home-layout'),id);
   assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),null);
   assert.ok(await stage.evaluate(s=>s===originalStage&&s.querySelector('.auto-media')===originalMedia&&s.querySelector('.auto-vehicle')===originalVehicle));
   assert.equal(await stage.locator('.auto-nav').isVisible(),false,'compact map should not render in these presets');
   assert.equal(await stage.locator('.pro-home-open-apps').isVisible(),id==='apps');
   if(out&&lang==='ar'){
    await page.locator('#tablohProHomePreview').evaluate(e=>e.hidden=true);
    await page.screenshot({path:out+'/'+id+'-'+width+'x'+height+'.png'});
    await page.locator('#tablohProHomePreview').evaluate(e=>e.hidden=false);
   }
   const result=await page.evaluate(()=>window.TablohCockpitBack.handle());
   assert.equal(result,'autohome-layout-preview');
   assert.equal(await page.locator('body').getAttribute('data-pro-home-layout'),null);
  }
  await open();await page.locator('[data-home-layout=apps]').click();
  await page.locator('#tablohProHomePreview button').first().click();
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),'apps');
  await load();
  assert.equal(await page.locator('body').getAttribute('data-pro-home-layout'),'apps');
  await stage.locator('.pro-home-open-apps').click();
  await page.waitForFunction(()=>document.getElementById('driveAppsPanel').open);
  await page.evaluate(()=>document.getElementById('driveAppsPanel').open=false);
  await open();await page.locator('[data-home-layout=original]').click();
  await page.locator('#tablohProHomePreview button').first().click();
  assert.equal(await page.locator('body').getAttribute('data-pro-home-layout'),null);
  await open();
  await page.getByLabel(lang==='ar'?'إظهار كارت الخريطة في اللوحة الذكية وشبكة CarMate':'Show map in Smart and CarMate dashboards',{exact:true}).check();
  await page.locator('[data-home-layout=smart]').click();
  assert.equal(await stage.locator('.auto-nav').isVisible(),true);
  const clock=stage.locator('.precision-home-clock');
  const before=await clock.evaluate(e=>getComputedStyle(e).gridArea);
  await page.getByRole('button',{name:lang==='ar'?'ترتيب الكروت':'Arrange cards',exact:true}).click();
  await page.locator('.pro-home-card-editor [data-move="clock:1"]').click();
  await page.locator('.pro-home-card-editor .pro-home-card-row').nth(1).locator('select').selectOption('compact');
  await page.getByRole('button',{name:lang==='ar'?'عرض المعاينة':'View preview',exact:true}).click();
  const after=await clock.evaluate(e=>getComputedStyle(e).gridArea);
  assert.notEqual(after,before);
  assert.equal(await clock.getAttribute('data-pro-home-card-size'),'compact');
  assert.equal(await page.evaluate(key=>localStorage.getItem(key+':cards'),key),null);
  await page.locator('#tablohProHomePreview button').first().click();
  await load();assert.equal(await clock.evaluate(e=>getComputedStyle(e).gridArea),after);
  await open();
  await page.locator('.pro-home-clock-settings').getByLabel(lang==='ar'?'شكل الساعة':'Clock face',{exact:true}).selectOption('analog');
  await page.locator('.pro-home-clock-settings').getByLabel(lang==='ar'?'التاريخ':'Date',{exact:true}).selectOption('false');
  await page.keyboard.press('Escape');
  assert.equal(await stage.locator('.pro-home-analog').isVisible(),true);
  assert.equal(await stage.locator('#today').isVisible(),false);
  await load();
  assert.equal(await stage.locator('.pro-home-analog').isVisible(),true);
  assert.equal(await stage.locator('#today').isVisible(),false);
  await openSettings('safety');
  await page.locator('[data-touch-lock]').click();
  assert.equal(await page.locator('.pro-home-touch-lock').isVisible(),true);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.pro-home-touch-lock').isVisible(),false);
  await page.evaluate(()=>{document.body.dataset.drivingSafety='active';document.getElementById('driveLauncherPanel').open=true});
  await page.waitForFunction(()=>document.querySelector('#driveLauncherPanel .pro-home-entry:not([data-touch-lock]):not([data-vehicle-studio])').disabled===true);
  assert.deepEqual(failures,[]);
  console.log('PASS AutoHome original, four live previews, Back, restart, drawer, and motion lock '+width+'×'+height+' '+lang);
  await page.close();
 }

 for(const [width,height,lang] of [[390,844,'ar'],[1024,600,'en']]){
  const ref=await browser.newPage({viewport:{width,height}});
  await ref.route('**/*',r=>r.request().url().startsWith(host)?r.continue():r.abort());
  await ref.addInitScript(({lang,key})=>{
   localStorage.setItem('3at-lang',lang);
   localStorage.setItem('3al-tabloh:cockpit:guide:v1:autohome','done');
   localStorage.setItem(key,'apps');
   const autohome={version:1,surface:'autohome',theme:'cm-app-carmate',display:'dark-blue',layout:'carmate',date:true,background:'none',performance:'balanced'};
   localStorage.setItem('3al-tabloh:appearance-active:v1',JSON.stringify({version:1,surfaces:{autohome}}));
  },{lang,key});
  await ref.goto(host+home);
  await ref.locator('body[data-pro-home-layout=carmate]').waitFor();
  await ref.locator('.precision-sidebar [data-auto-action=settings]').click();
  const visual=ref.locator('[data-settings-section=visual]');
  if(await visual.isVisible())await visual.click();
  else await ref.evaluate(()=>document.dispatchEvent(new CustomEvent('tabloh-open-cockpit-settings',{detail:{section:'visual'}})));
  await ref.locator('#driveLauncherPanel .pro-home-entry:not([data-touch-lock]):not([data-vehicle-studio])').click();
  const current=ref.locator('dialog[open] [data-home-layout][aria-pressed=true]');
  assert.equal(await current.getAttribute('data-home-layout'),'carmate','the active appearance, not earlier Apps, is marked current');
  const toggle=ref.locator('dialog[open] .pro-home-mini-opt input');
  await toggle.check();
  assert.equal(await ref.locator('body').getAttribute('data-pro-home-layout'),'carmate','map preference must not switch away from the active appearance');
  assert.equal(await ref.locator('body').getAttribute('data-pro-home-mini-map'),'true');
  await toggle.uncheck();
  assert.equal(await ref.locator('body').getAttribute('data-pro-home-layout'),'carmate');
  assert.equal(await ref.locator('body').getAttribute('data-pro-home-mini-map'),null);
  const settings=ref.locator('.pro-home-clock-settings');
  const format=settings.getByLabel(lang==='ar'?'نظام الوقت':'Time format',{exact:true});
  const dateToggle=settings.getByLabel(lang==='ar'?'التاريخ':'Date',{exact:true});
  assert.equal(await ref.locator('#today').isVisible(),true);
  const clockText=()=>ref.evaluate(()=>{
   const now=new Date(2026,11,14,17,41);
   dispatchEvent(new CustomEvent('tabloh-cockpit-clock',{detail:{epoch:now.getTime()}}));
   return document.getElementById('time').textContent;
  });
  assert.match(await clockText(),/17:41/);
  await format.selectOption('12');
  assert.equal(await ref.locator('body').getAttribute('data-pro-home-layout'),'carmate','clock settings must not deactivate the theme');
  assert.match(await clockText(),/05:41/);
  await dateToggle.selectOption('false');
  assert.equal(await ref.locator('#today').isVisible(),false);
  const clockState=()=>ref.evaluate(()=>({
   profile:TablohAppearanceRuntime.current('autohome').appearance,
   overrides:JSON.parse(localStorage.getItem('3al-tabloh:autohome:clock-display:v1:themes'))['cm-app-carmate'],
   fallback:localStorage.getItem('3al-tabloh:autohome:clock-display:v1')
  }));
  const beforeClockReload=await clockState();
  assert.equal(beforeClockReload.profile.theme,'cm-app-carmate');
  assert.equal(beforeClockReload.profile.clockFormat,'24');
  assert.deepEqual(beforeClockReload.overrides,{mode:'original',format:'12',date:false});
  assert.equal(beforeClockReload.fallback,null,'an active profile does not change the fallback clock');
  await ref.keyboard.press('Escape');
  await ref.reload();await ref.locator('body[data-pro-home-layout=carmate]').waitFor();
  assert.deepEqual(await clockState(),beforeClockReload);
  assert.equal(await ref.locator('#today').isVisible(),false);
  await ref.locator('.precision-sidebar [data-auto-action=settings]').click();
  if(await visual.isVisible())await visual.click();
  else await ref.evaluate(()=>document.dispatchEvent(new CustomEvent('tabloh-open-cockpit-settings',{detail:{section:'visual'}})));
  await ref.locator('#driveLauncherPanel .pro-home-entry:not([data-touch-lock]):not([data-vehicle-studio])').click();
  await format.selectOption('original');await dateToggle.selectOption('null');
  assert.match(await clockText(),/17:41/);
  assert.equal(await ref.locator('#today').isVisible(),true);
  assert.equal(await ref.locator('body').getAttribute('data-pro-home-layout'),'carmate');
  await ref.keyboard.press('Escape');
  assert.equal(await ref.evaluate(key=>localStorage.getItem(key),key),'apps','toggling the map never overwrites the saved fallback layout');
  assert.equal(await ref.evaluate(()=>localStorage.getItem('3al-tabloh:online-map-consent:v2')),null);
  await ref.close();
 }
 console.log('PASS active CarMate survives map and clock changes, reload and theme defaults in AR portrait and EN landscape');

 const idle=await browser.newPage({viewport:{width:900,height:500}});
 await idle.route('**/*',r=>r.request().url().startsWith(host)?r.continue():r.abort());
 await idle.clock.install();
 await idle.addInitScript(()=>localStorage.setItem('3al-tabloh:autohome:standby:v1',JSON.stringify({idleSeconds:60})));
 await idle.goto(host+home);
 await idle.locator('.standby-open').waitFor();
 const show=()=>idle.locator('.tabloh-standby').isVisible();
 const stop=()=>idle.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',timestamp:Date.now(),kmh:0}})));
 await idle.clock.fastForward(61000);assert.equal(await show(),false,'no stationary fix');
 await idle.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{phase:'guidance'}})));
 await stop();await idle.clock.fastForward(1000);assert.equal(await show(),false,'no standby during navigation');
 await idle.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{phase:'idle'}})));
 await idle.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-trip-summary',{detail:{phase:'recording'}})));
 await idle.clock.fastForward(61000);await stop();await idle.clock.fastForward(1000);
 assert.equal(await show(),false,'a recording trip blocks idle standby even with a fresh stationary fix');
 await idle.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-trip-summary',{detail:{phase:'idle'}})));
 await idle.clock.fastForward(61000);
 assert.equal(await show(),false,'the last fix goes stale; stopping a recording does not trigger standby by itself');
 await stop();await idle.clock.fastForward(1000);assert.equal(await show(),true,'fresh stationary fix after idle timeout');
 await idle.keyboard.press('Escape');assert.equal(await show(),false);
 console.log('PASS automatic standby respects location freshness, navigation, and trip recording');
 await idle.close();

 const drawer=await browser.newPage({viewport:{width:1000,height:620}});
 await drawer.route('**/*',r=>r.request().url().startsWith(host)?r.continue():r.abort());
 await drawer.addInitScript(()=>{
  const apps=[{packageName:'example.a',label:'Alpha'},{packageName:'example.b',label:'Bravo'},{packageName:'example.z',label:'Zulu'}];
  window.Capacitor={isNativePlatform:()=>true,getPlatform:()=> 'android',Plugins:{TablohDrive:{
   listApps:async()=>({apps}),launchApp:async o=>{window.testPackage=o.packageName},
   addListener:async()=>({remove:async()=>{}})
  }}};
  localStorage.setItem('3at-lang','en');
  localStorage.setItem('3al-tabloh:cockpit:guide:v1:autohome','done');
  localStorage.setItem('3al-tabloh:drive:launcher-setup:v1','never');
  localStorage.setItem('3al-tabloh:drive:favorites:v1',JSON.stringify([apps[2]]));
 });
 const openDrawer=async()=>{
  await drawer.goto(host+home);
  await drawer.locator('.precision-sidebar [data-auto-action=apps]').click();
  await drawer.locator('#driveAppsList [aria-label="Alpha"]').waitFor();
  await drawer.getByRole('button',{name:'Manage apps'}).click();
 };
 await openDrawer();
 await drawer.getByLabel('Columns',{exact:true}).selectOption('5');
 await drawer.getByLabel('App labels',{exact:true}).selectOption('no');
 await drawer.getByLabel('Sort',{exact:true}).selectOption('favorites');
 const cards=drawer.locator('#driveAppsList .drive-app-button');
 assert.equal(await cards.first().getAttribute('aria-label'),'Zulu');
 assert.equal(await cards.first().locator('.drive-app-label').isVisible(),false);
 assert.equal(await drawer.locator('#driveAppsList').evaluate(e=>e.style.getPropertyValue('--drawer-cols')),'5');
 await openDrawer();
 assert.equal(await drawer.getByLabel('Columns',{exact:true}).inputValue(),'5');
 assert.equal(await drawer.getByLabel('App labels',{exact:true}).inputValue(),'no');
 await cards.first().click();
 assert.equal(await drawer.evaluate(()=>window.testPackage),'example.z');
 console.log('PASS launcher drawer grid preferences and existing Android launch interface with test double');
 await drawer.close();
 }finally{await browser?.close();if(server)await new Promise(resolve=>server.close(resolve))}
})().catch(e=>{console.error(e);process.exitCode=1});
