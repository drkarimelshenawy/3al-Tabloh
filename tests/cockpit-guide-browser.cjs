'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=process.env.TABLOH_TEST_PUBLIC_ROOT||path.resolve(__dirname,'..');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
(async()=>{
 const server=http.createServer((q,r)=>{
  const file=path.resolve(root,'.'+new URL(q.url,'http://localhost').pathname);
  if(!file.startsWith(root+path.sep))return r.writeHead(404).end();
  fs.readFile(file,(e,b)=>r.writeHead(e?404:200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(e?'not found':b));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  browser=await chromium.launch({headless:true,...(process.env.TABLOH_CHROMIUM_EXECUTABLE?{executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']});
  const url='http://127.0.0.1:'+server.address().port+'/cockpit/index.html?mode=';
  async function pageFor(native,lang,width,height,saved={}){
   const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
   const faults=[];page.on('pageerror',e=>faults.push(e.stack));
   await page.route(/^https:\/\//,r=>r.abort());
   await page.addInitScript(({native,lang,saved})=>{
    localStorage.setItem('3at-lang',lang);
    for(const [id,v] of Object.entries(saved))if(localStorage.getItem(id)===null)localStorage.setItem(id,v);
    window.guidePermissionCalls=0;
    if(native){
     const TablohDrive={
      status:async()=>({isDefault:false}),shortcutSetupStatus:async()=>({pinSupported:true,notificationsAllowed:false}),
      openHomeSettings:async()=>{window.guidePermissionCalls++},setChrome:async()=>({}),
      pinCockpitShortcut:async()=>({}),
      requestLauncherNotifications:async()=>{window.guidePermissionCalls++;return {allowed:true}}
     };
     window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'android',Plugins:{TablohDrive}};
    }
   },{native,lang,saved});
   return {page,faults};
  }
  async function settings(page) {
   const b=page.locator('.cockpit-guide-replay');
   if(!await b.isVisible())await page.locator('[data-auto-action="settings"]:visible').first().click();
   if(!await b.isVisible())await page.locator('#driveLauncherPanel [data-settings-section=shortcut]').click();
   await b.waitFor();
   return b;
  }
  const guide=page=>page.locator('#tablohCockpitGuide');
  const skip=page=>guide(page).locator('.cockpit-guide-skip');
  const skipAll=page=>guide(page).locator('.cockpit-guide-skip-all');
  const title=page=>guide(page).locator('h2').textContent();
  {
   const {page,faults}=await pageFor(true,'en',640,240);
   await page.goto(url+'autohome');await guide(page).waitFor();
   assert.equal(await title(page),'Choose your AutoHome cards');
   assert.equal(await page.evaluate(()=>guidePermissionCalls),0);
   await skip(page).click();
   assert.equal(await title(page),'Prayer times for your city');
   await guide(page).locator('.cockpit-guide-action').click();
   const real=page.locator('.autohome-prayer-settings[open]');
   await real.waitFor();
   await real.locator('select').selectOption('cairo');
   await guide(page).waitFor();
   assert.equal(await title(page),'Prayer times for your city');
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem('3al-tabloh:autohome:prayer-place:v1')).id==='cairo');
   const geometry=await guide(page).evaluate(el=>({scroll:el.scrollHeight,client:el.clientHeight,top:el.getBoundingClientRect().top,bottom:el.getBoundingClientRect().bottom}));
   assert.ok(geometry.top>=0&&geometry.bottom<=240&&geometry.scroll<=geometry.client+1,JSON.stringify(geometry));
   if(process.env.TABLOH_GUIDE_CAPTURE)await page.screenshot({path:process.env.TABLOH_GUIDE_CAPTURE});
   await skipAll(page).click();await guide(page).waitFor({state:'hidden'});
   await page.reload();const again=await settings(page);
   assert.equal(await guide(page).isVisible(),false);
   await again.click();await guide(page).waitFor();assert.equal(await title(page),'Choose your AutoHome cards');
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('3al-tabloh:autohome:prayer-place:v1')).id),'cairo');
   await page.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-speed',{detail:{kmh:35,source:'gps'}})));
   await guide(page).waitFor({state:'hidden'});
   assert.equal(await again.isDisabled(),true);
   assert.equal(await page.evaluate(()=>guidePermissionCalls),0);
   assert.deepEqual(faults,[]);
   await page.close();
  }
  {
   const {page,faults}=await pageFor(true,'ar',390,844);
   await page.goto(url+'drive');await guide(page).waitFor();
   assert.equal(await title(page),'الخريطة والملاحة');
   assert.equal(await guide(page).getAttribute('dir'),'rtl');
   for(let i=0;i<4;i++)await skip(page).click();
   assert.equal(await title(page),'الإشعارات');
   assert.equal(await page.evaluate(()=>guidePermissionCalls),0);
   await guide(page).locator('.cockpit-guide-action').click();
   await guide(page).getByRole('status').filter({hasText:'الإشعارات مفعّلة'}).waitFor();
   assert.equal(await page.evaluate(()=>guidePermissionCalls),1);
   await skipAll(page).click();
   await (await settings(page)).click();await guide(page).waitFor();
   for(let i=0;i<4;i++)await skip(page).click();
   assert.equal(await guide(page).locator('.cockpit-guide-action').isHidden(),true);
   assert.equal(await page.evaluate(()=>guidePermissionCalls),1);
   assert.deepEqual(faults,[]);
   await page.close();
  }
  {
   const {page,faults}=await pageFor(false,'en',320,568);
   await page.goto(url+'drive');const b=await settings(page);
   assert.equal(await guide(page).isVisible(),false);
   await b.click();await guide(page).waitFor();
   await guide(page).locator('.cockpit-guide-action').click();
   const nav=page.locator('#navigationPanel[open]');
   await nav.waitFor();
   assert.equal(await guide(page).isVisible(),false);
   await nav.locator('.runtime-close').click();
   await guide(page).waitFor();
   assert.equal(await title(page),'Maps and navigation');
   assert.deepEqual(faults,[]);
   await page.close();
  }
  {
   const legacy='3al-tabloh:autohome:setup:v1';
   const {page,faults}=await pageFor(true,'en',768,450,{[legacy]:'never'});
   await page.goto(url+'autohome');const b=await settings(page);
   await page.waitForFunction(()=>localStorage.getItem('3al-tabloh:cockpit:guide:v1:autohome')==='done');
   assert.equal(await guide(page).isVisible(),false);
   assert.equal(await page.locator('#tablohAutoHomeSetup[open]').count(),0);
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),legacy),'never');
   await b.click();await guide(page).waitFor();assert.equal(await title(page),'Choose your AutoHome cards');
   await skipAll(page).click();
   assert.equal(await page.evaluate(()=>guidePermissionCalls),0);
   assert.deepEqual(faults,[]);
   await page.close();
  }
  console.log('PASS actual cockpit: native first run per mode, legacy preservation, prayer editor, compact layout, skip, safe replay, native permission gate and navigation settings');
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
