'use strict';
/* Run on the built production site: TABLOH_TEST_SITE=dist-android node tests/five-shared-identities-browser.cjs.
   This is a real-browser geometry check, not an Android-native integration test. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const C=require('../design-studio/core.js');
const root=path.resolve(process.env.TABLOH_TEST_SITE||'dist-android');
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.woff':'font/woff'};
const server=http.createServer(async(req,res)=>{
 const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
 try{const bytes=await fs.readFile(f);res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(bytes)}catch{res.writeHead(404).end()}
});
const sizes=[{width:320,height:568,lang:'ar'},{width:390,height:844,lang:'en'},{width:640,height:360,lang:'ar'},{width:1160,height:570,lang:'en'}];
const intersects=(a,b)=>Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)>2&&Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)>2;
async function box(locator,label){await locator.waitFor({state:'visible',timeout:10000});const b=await locator.boundingBox();assert.ok(b&&b.width>0&&b.height>0,label+' is visible');return b}
async function parked(page){await page.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',timestamp:Date.now(),kmh:0}})))}
(async()=>{
 let browser;const screenshots=process.env.TABLOH_TEST_SCREENSHOTS;
 try{
  await fs.access(path.join(root,'cockpit/index.html'));await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true,executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  assert.equal(C.featured.length,5);if(screenshots)await fs.mkdir(screenshots,{recursive:true});
  for(const surface of ['drive','autohome'])for(const {width,height,lang} of sizes)for(const theme of C.featured){
   const label=surface+'-'+theme+'-'+width+'x'+height+'-'+lang;const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block',reducedMotion:'reduce'});
   try{
    await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
    const profile=C.normalize({surface,theme,...C.composition(surface,theme),display:lang==='en'?'light':'dark-blue'});
    await page.addInitScript(({surface,lang,profile})=>{
     localStorage.setItem('3at-lang',lang);localStorage.setItem('3al-tabloh:cockpit:guide:v1:'+surface,'done');
     localStorage.setItem('3al-tabloh:appearance-active:v1',JSON.stringify({version:1,surfaces:{[surface]:profile}}));
     window.Capacitor={isNativePlatform:()=>true,getPlatform:()=> 'android',isPluginAvailable:()=>false,Plugins:{}};
    },{surface,lang,profile});
    await page.goto(origin+'/cockpit/index.html?mode='+surface);await page.locator('body[data-p7-theme="'+theme+'"]').waitFor({timeout:15000});
    await parked(page);const stage=page.locator('#cockpit>.auto-stage');const sb=await box(stage,label+' stage');
    if(surface==='drive'){
     await page.locator('.auto-stage[data-deck=navigation]').waitFor();const map=await box(stage.locator('.auto-nav'),label+' map'),gauge=await box(stage.locator('.auto-cluster'),label+' cluster');
     assert.equal(await stage.locator('.auto-nav').count(),1,label+' single map');assert.ok(!intersects(map,gauge),label+' map/gauge do not overlap');
     if(height>width){assert.ok(map.y+map.height<=gauge.y+2,label+' map above gauge');assert.ok(map.width>=sb.width*.9,label+' full-width map');assert.ok(map.height>=220,label+' large map')}
     await stage.locator('.deck-more').selectOption('weather');await stage.locator('[data-deck-temporary=weather]').waitFor();assert.equal(await stage.locator('[data-deck-temporary]').count(),1,label+' one temporary card');
     await page.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{guiding:true,phase:'guidance'}})));
     await page.locator('.auto-stage[data-deck=navigation]').waitFor();assert.equal(await stage.locator('[data-deck-temporary]').count(),0,label+' guidance removes optional card');assert.equal(await stage.locator('.deck-more').isDisabled(),true,label+' locked extras');
     await page.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{phase:'idle'}})));await parked(page);
    }else{
     await page.locator('.auto-stage[data-cm-grid]').waitFor();const map=await box(stage.locator('.pro-home-open-map'),label+' map');if(height>width)assert.ok(map.width>=sb.width*.9,label+' full-width map');
     const cards=await stage.locator(':scope > :is(.precision-home-clock,.auto-vehicle,.auto-media,.pro-home-open-map,[data-reference-card],.ah-reference-shortcuts):not([hidden])').evaluateAll(nodes=>nodes.filter(n=>n.getClientRects().length).map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}}));
     for(let i=0;i<cards.length;i++)for(let j=i+1;j<cards.length;j++)assert.ok(!intersects(cards[i],cards[j]),label+' card overlap '+i+'/'+j);
    }
    if(screenshots)await page.screenshot({path:path.join(screenshots,label+'-dashboard.png')});
    // Check the actual cockpit service dialogs, not the standalone app pages.
    assert.equal(await page.evaluate(()=>TablohServiceWindows.openGarage()),true,label+' open garage');
    const garage=page.locator('.cockpit-service-dialog[open]');await box(garage,label+' garage');assert.ok(await garage.locator('.cockpit-service-link').isVisible());
    if(screenshots)await page.screenshot({path:path.join(screenshots,label+'-garage.png')});await garage.locator('header button').click();
    assert.equal(await page.evaluate(()=>TablohServiceWindows.openMaintenance()),true,label+' open maintenance');const maintenance=page.locator('.autohome-maint-detail[open]');await box(maintenance,label+' maintenance');await maintenance.locator('header button').click();
    await page.evaluate(()=>TablohServiceWindows.openObd('connection'));const obd=page.locator('#obdWifi[open]');await box(obd,label+' OBD');assert.equal(await obd.locator('.cockpit-obd-tabs button').count(),4,label+' OBD sections');
    for(const [index,pane] of ['connection','live','diagnostics','recordings'].entries()){await obd.locator('.cockpit-obd-tabs button').nth(index).click();assert.equal(await obd.getAttribute('data-obd-workspace'),pane,label+' OBD '+pane)}
    if(screenshots)await page.screenshot({path:path.join(screenshots,label+'-obd.png')});console.log('PASS '+label);
   }catch(e){if(screenshots)await page.screenshot({path:path.join(screenshots,label+'-failure.png')}).catch(()=>{});throw e}finally{await page.close()}
  }
 }finally{await browser?.close();if(server.listening)await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
