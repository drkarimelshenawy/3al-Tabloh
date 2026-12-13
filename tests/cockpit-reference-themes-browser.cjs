'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const site=path.resolve(__dirname,'..');
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg'};
async function run(){
 const server=http.createServer((req,res)=>{
  const name=path.resolve(site,'.'+new URL(req.url,'http://localhost').pathname);
  if(!name.startsWith(site+path.sep))return res.writeHead(404).end();
  fs.readFile(name,(err,body)=>{
   if(!err&&name.endsWith('/cockpit/index.html'))body=body.toString().replace('</head>','<link rel="stylesheet" href="cockpit-v4.css"><script src="cockpit-v4.js" defer></script></head>');
   res.writeHead(err?404:200,{'Content-Type':mime[path.extname(name)]||'application/octet-stream'}).end(err?null:body);
  });
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']});
  const targets=[['drive',1024,500,'en',['night-gt','day-sport']],['drive',390,844,'ar',['night-gt','day-sport']],['drive',640,240,'ar',['night-gt','day-sport']],['autohome',1024,500,'en',['lounge','studio']],['autohome',390,844,'ar',['lounge','studio']],['autohome',640,240,'ar',['lounge','studio']]];
  for(const [mode,width,height,lang,themes] of (process.env.DRIVE_ONLY==='1'?targets.filter(x=>x[0]==='drive'):targets)){
   const page=await browser.newPage({viewport:{width,height},userAgent:'Mozilla/5.0 Chromium 3al-Tabloh (+https://github.com/drkarimelshenawy/3al-Tabloh)'}),errors=[];
   page.setDefaultTimeout(6000);page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(lang=>{
    localStorage.setItem('3at-lang',lang);
    localStorage.setItem('3al-tabloh:cockpit:guide:v1:drive','done');localStorage.setItem('3al-tabloh:cockpit:guide:v1:autohome','done');
    localStorage.setItem('3al-tabloh:online-map-consent:v2','accepted');
    localStorage.setItem('3al-tabloh:cockpit-live-map:v1','yes');
    window.Capacitor={isNativePlatform:()=>true,getPlatform:()=> 'android',isPluginAvailable:()=>false,Plugins:{}};
   },lang);
   await page.route('**/*',route=>{const uri=new URL(route.request().url());return uri.hostname==='127.0.0.1'||(process.env.TABLOH_THEME_CAPTURES&&uri.hostname==='tile.openstreetmap.org')?route.continue():route.abort()});
   const url='http://127.0.0.1:'+server.address().port+'/cockpit/index.html?mode='+mode;
   const settings=page.locator(mode==='drive'?'.auto-dock [data-auto-action=settings]':'.precision-sidebar [data-auto-action=settings]');
   const host=page.locator('#cockpit-settings-'+mode+'-theme');
   await page.goto(url,{waitUntil:'domcontentloaded'});
   const showTheme=async()=>{
    const panel=page.locator('#driveLauncherPanel');
    if(!await panel.evaluate(e=>e.open))await settings.click();
    if(!await host.isVisible()||!await host.locator('[data-cockpit-choice=theme]').first().isVisible())await panel.locator('[data-settings-section=theme]').click();
    await host.locator('[data-cockpit-choice=theme]').first().waitFor();
   };
   const apply=async selector=>{
    await host.locator(selector).click();
    const dialog=page.locator('#cockpitAppearancePreview');
    await dialog.locator('.cockpit-preview-save').click();
    await dialog.waitFor({state:'hidden'});
   };
   try{
    for(const theme of themes){
     await showTheme();
     assert.equal(await host.locator('[data-cockpit-choice=theme]').count(),3);
     await apply('[data-cockpit-choice=theme][value="'+theme+'"]');
     assert.equal(await host.locator('[data-cockpit-choice=theme][aria-pressed=true]').getAttribute('value'),theme);
     const panel=page.locator('#driveLauncherPanel');
     await panel.locator('.runtime-close').click();await panel.waitFor({state:'hidden'});
     await page.waitForFunction(theme=>document.body.dataset.cockpitTheme===theme,theme);
     const bounds=await page.evaluate(()=>({
      width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,
      dock:document.querySelector(document.body.dataset.runtime==='drive'?'.auto-dock':'.precision-sidebar').getBoundingClientRect().toJSON()
     }));
     assert.ok(bounds.width<=width+1&&bounds.height<=height+1,'Unexpected page overflow: '+JSON.stringify(bounds));
     assert.ok(bounds.dock.y>=0&&bounds.dock.bottom<=height+1,JSON.stringify(bounds.dock));
     if(mode==='drive'){
      const eye=page.locator('[data-nav-live-toggle]');
      if(await eye.getAttribute('aria-pressed')!=='true')await eye.click();
      await page.evaluate(()=>{window.dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',producer:'fixture',kmh:68,timestamp:Date.now()}}));
       const fix={lat:30.047,lon:31.235,heading:20,accuracy:4,timestamp:Date.now()};
       window.dispatchEvent(new CustomEvent('tabloh-gps-fix',{detail:{phase:'tracking',kmh:68,fix,mapFix:fix}}));
       const points=[{lat:30.045,lon:31.234},{lat:30.047,lon:31.235},{lat:30.050,lon:31.236},{lat:30.052,lon:31.234},{lat:30.054,lon:31.231}];
       window.dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{phase:'guidance',points,routeId:'theme-fixture',step:1,turnDirection:'left',turnLabel:'Turn left',instruction:'Turn left',distanceLabel:'400 m',tripLabel:'23:16 · 19 min · 14 km'}}));});
      assert.equal(await page.locator('.dial-inner b').textContent(),'68');
      const baseGauge=theme==='night-gt'?'hybrid':'digital';
      assert.equal(await page.locator('body').getAttribute('data-cockpit-gauge'),baseGauge);
      await page.locator('.cockpit-v4-map').waitFor();
      await page.locator('.drive-reference-eta').waitFor({state:width>=730&&height>=320?'visible':'hidden'});
      if(process.env.TABLOH_THEME_CAPTURES&&width!==640){
       await page.waitForFunction(()=>!!document.querySelector('.cockpit-v4-map img.leaflet-tile-loaded'),null,{timeout:6500}).catch(()=>{});
       await page.screenshot({path:path.join(process.env.TABLOH_THEME_CAPTURES,theme+'-'+width+'.png')});
      }
      await page.locator('.auto-nav .navigation-tools [data-choose-destination]').click();
      const dest=page.locator('#navDestination');await dest.waitFor();await dest.fill('دمنهور');
      assert.ok(await page.evaluate(()=>TablohCockpitBack.handle()));
      await page.locator('#navigationPanel').waitFor({state:'hidden'});
     }else{
      assert.equal(await page.locator('body').getAttribute('data-cockpit-gauge'),null);
      assert.equal(await page.locator('#time').count(),1);
      assert.ok(await page.locator('.precision-home-clock').isVisible(),'Clock stays readable');
     }
     if(mode==='autohome'&&process.env.TABLOH_THEME_CAPTURES&&width!==640){
      await page.screenshot({path:path.join(process.env.TABLOH_THEME_CAPTURES,theme+'-'+width+'.png')});
     }
    }
    await page.reload();await page.waitForFunction(t=>document.body.dataset.cockpitTheme===t,themes.at(-1));
    await showTheme();
    if(mode==='drive'){
     await apply('[data-cockpit-choice=gauge][value=sport-bar]');
     assert.equal(await page.locator('body').getAttribute('data-cockpit-gauge'),'sport-bar');
     await apply('[data-cockpit-choice=theme][value=night-gt]');
     assert.equal(await page.locator('body').getAttribute('data-cockpit-gauge'),'sport-bar','Manual gauge survives theme change');
     await page.evaluate(()=>{document.body.dataset.drivingSafety='active'});
     await host.locator('[data-cockpit-choice=theme][value=day-sport]').click();
     assert.equal(await page.locator('body').getAttribute('data-cockpit-theme'),'night-gt','No appearance changes during Driving Safety');
     await page.evaluate(()=>{document.body.dataset.drivingSafety='off'});
     await apply('[data-cockpit-choice=gauge][value=theme]');
    }
    await apply('[data-cockpit-choice=theme][value=original]');
    assert.equal(await page.locator('body').getAttribute('data-cockpit-theme'),null);
    assert.deepEqual(errors,[]);
    console.log(mode,width,height,lang,themes.join(', '),'passed');
   }finally{await page.close()}
  }
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve))}
}
run().catch(e=>{console.error(e);process.exitCode=1});
