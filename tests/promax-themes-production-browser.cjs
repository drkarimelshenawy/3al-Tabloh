'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const C=require('../design-studio/core.js');
const root=path.resolve(process.env.TABLOH_TEST_SITE||'dist-android');
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
 try{const b=await fs.readFile(f);res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(b)}catch{res.writeHead(404).end()}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const ids=Object.keys(C.themes).filter(id=>id.startsWith('cm-'));assert.equal(ids.length,32);
 let b;
 try{
  b=await chromium.launch({headless:true,executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  for(const [surface,width,height,lang] of [['drive',390,844,'ar'],['drive',1160,570,'en'],['autohome',390,844,'ar'],['autohome',1160,570,'en']]){
   const page=await b.newPage({viewport:{width,height},serviceWorkers:'block',reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
   await page.addInitScript(({surface,lang})=>{
    localStorage.setItem('3at-lang',lang);
    localStorage.setItem('3al-tabloh:cockpit:guide:v1:'+surface,'done');
    if(surface==='drive')localStorage.setItem('3al-tabloh:pro-layout:v1', JSON.stringify({selected:'on-the-road',profiles:{}}));
    window.Capacitor={isNativePlatform:()=>true,getPlatform:()=> 'android',isPluginAvailable:()=>false,Plugins:{}};
   },{surface,lang});
   await page.goto(origin+'/cockpit/index.html?mode='+surface);
   const rootElement=page.locator('body');
   const dock=page.locator(surface==='drive'?'.auto-dock':'.precision-sidebar');
   const allow=async()=>await page.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',timestamp:Date.now(),kmh:0}})));
   await dock.locator('[data-auto-action=settings]').click();
   const panel=page.locator('#driveLauncherPanel');
   await panel.locator('[data-settings-section=theme]').click();
   const apply=panel.locator('[data-p7-action=apply]');
   for(const id of ids){
    const display=/alpine|ice|ivory|light|pearl/.test(id)?'light':'dark-blue';
    await page.evaluate(({surface,id,display})=>TablohAppearanceIntegration.saveProfile(localStorage,{version:1,surface,theme:id,display,layout:surface==='drive'?'hybrid':'original'}),{surface,id,display});
    await allow();await apply.click();
    const label=surface+' '+width+'x'+height+' '+id;
    assert.equal(await rootElement.getAttribute('data-p7-theme'),id,label);
    const accent=await rootElement.evaluate(el=>getComputedStyle(el).getPropertyValue('--p7-accent').trim());
    assert.equal(accent,C.resolve({version:1,surface,theme:id,display,layout:surface==='drive'?'hybrid':'original'},false).accent,label+' rendered color');
    if(surface==='drive'){
      assert.equal(await rootElement.getAttribute('data-pro-layout'),'on-the-road',label+' map-first selection not replaced');
      assert.equal(await page.locator('.auto-nav').count(),1,label+' single map');
    }
   }
   await page.evaluate(()=>{document.body.dataset.drivingSafety='active';});
   await page.evaluate(()=>document.querySelector('[data-p7-action=revert]').click());
   assert.equal(await rootElement.getAttribute('data-p7-theme'),ids.at(-1),surface+' active safety must reject changing the palette');
   await page.reload();
   await page.locator('body[data-p7-theme="'+ids.at(-1)+'"]').waitFor();
   await page.close();
   console.log('PASS 32 palettes in '+surface+' '+width+'x'+height+' '+lang+', persistence and safety');
  }
 }finally{await b?.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
