'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const scripts=['drive-runtime.js','../assets/vendor/leaflet/leaflet.js','navigation-core.js','routing-service.js','hybrid-navigation.js','sovereign-ui.js','precision-ui.js','cockpit-v4.js','integration-live.js'];
const html=fs.readFileSync('cockpit/index.html','utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
 .replace(/<meta[^>]*http-equiv="Content-Security-Policy"[^>]*>/i,'')
 .replace('</head>',scripts.map(p=>'<script defer src="'+p+'"></script>').join('')+'</head>');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
  for(const viewport of [{width:390,height:844},{width:873,height:403}]){
   const page=await browser.newPage({viewport});
   page.setDefaultTimeout(4500);const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(()=>{
    window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'android',
     isPluginAvailable:name=>name==='TablohIntegration',Plugins:{TablohIntegration:{
      startLive:async()=>{},stopLive:async()=>{},snapshot:async()=>({access:false})
     }}};
    window.TablohGpsScreen={startIfGranted(){},acquireNavigation(){},releaseNavigation(){}};
   });
   await page.route('**/*',async route=>{
    const url=new URL(route.request().url()),path=url.pathname.slice(1);
    if(url.hostname==='test.invalid'&&path==='cockpit/index.html')return route.fulfill({body:html,contentType:'text/html; charset=utf-8'});
    if(url.hostname==='test.invalid'&&fs.existsSync(path)&&fs.statSync(path).isFile())
     return route.fulfill({body:fs.readFileSync(path),contentType:path.endsWith('.css')?'text/css':path.endsWith('.js')?'application/javascript; charset=utf-8':'application/octet-stream'});
    return route.fulfill({status:404,body:''});
   });
   await page.goto('https://test.invalid/cockpit/index.html?mode=drive');await page.locator('.automotive').waitFor();
   const mapButton=page.locator('.navigation-tools [data-nav-expand-map]'),settingsButton=page.locator('.navigation-tools [data-nav-settings]'),searchButton=page.locator('.navigation-tools [data-choose-destination]');
   const input=page.locator('#navDestination'),panel=page.locator('#navigationPanel');
   const prefs=page.getByRole('dialog',{name:'إعدادات الملاحة'});
   await settingsButton.click();await prefs.waitFor();assert.equal(await panel.evaluate(x=>x.open),false);assert.equal(await prefs.locator('#navDestination').count(),0);
   const eye=page.locator('.navigation-tools [data-nav-live-toggle]');
   assert.equal(await eye.count(),1);assert.equal(await eye.getAttribute('aria-pressed'),'false');
   await page.keyboard.press('Escape');await prefs.waitFor({state:'hidden'});
   await page.locator('.nav-compass').click({position:{x:45,y:65}});
   assert.equal(await panel.evaluate(x=>x.open),false,'tapping the card must not open any panel');
   await mapButton.click();await panel.locator('.tabloh-search-consent').waitFor();assert.equal(await input.isVisible(),false);
   await panel.getByRole('button',{name:'اعرض الخريطة'}).click();
   await page.locator('#navigationPanel.tabloh-map-expanded').waitFor();
   assert.equal(await input.isVisible(),false);
   await panel.locator('.tabloh-map-back').click();
   assert.equal(await panel.evaluate(x=>x.open),false);
   assert.equal(await mapButton.evaluate(x=>document.activeElement===x),true);
   await searchButton.click();await input.waitFor();
   assert.equal(await panel.evaluate(x=>x.classList.contains('tabloh-map-expanded')),false);
   await input.fill('دمنهور');
   await panel.getByRole('button',{name:'إعدادات الملاحة',exact:true}).click();await prefs.waitFor();
   assert.equal(await prefs.locator('#navDestination').count(),0);
   await prefs.getByRole('button',{name:'إغلاق',exact:true}).click();
   await prefs.waitFor({state:'hidden'});assert.equal(await input.inputValue(),'دمنهور');
   assert.deepEqual(errors,[]);
   await page.close();console.log('PASS independent search, expand/return, and settings',viewport);
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
