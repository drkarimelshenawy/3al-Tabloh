'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),{chromium}=require('playwright');
const repo=path.resolve(process.env.TABLOH_TEST_SITE||path.join(__dirname,'..'));
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
(async()=>{
 const server=http.createServer((req,res)=>{
  const p=path.resolve(repo,'.'+new URL(req.url,'http://localhost').pathname);
  if(!p.startsWith(repo+path.sep))return res.writeHead(404).end();
  fs.readFile(p,(err,bytes)=>res.writeHead(err?404:200,{'Content-Type':types[path.extname(p)]||'application/octet-stream'}).end(err?'not found':bytes));
 });
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const url='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  for(const [mode,width,height,lang] of [['autohome',390,844,'ar'],['autohome',1024,600,'en'],['drive',390,844,'en'],['drive',640,240,'ar']]){
   const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block'});
   page.setDefaultTimeout(5000);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>r.request().url().startsWith(url+'/')?r.continue():r.abort());
   await page.addInitScript(({lang,mode})=>{
    localStorage.setItem('3at-lang',lang);
    localStorage.setItem('3al-tabloh:cockpit:guide:v1:'+mode,'done');
    localStorage.setItem('3al-tabloh:unified-dock:v1:'+mode,JSON.stringify({position:'bottom',legacyFavoritesImported:true}));
    const allowed=[{packageName:'com.google.android.apps.maps',label:'Maps'},{packageName:'com.spotify.music',label:'Spotify'}];
    const choices=Array.from({length:150},(_,i)=>({packageName:'com.example.drawer'+i,label:i===0?'خَرَائِط الإسكندريّة':i===1?'Café Radio':'Example '+String(i).padStart(3,'0')}));
    const catalog=[...allowed,...choices];
    localStorage.setItem('3al-tabloh:drive:favorites:v1',JSON.stringify([allowed[0],choices[2],allowed[1],choices[3],choices[4]]));
    localStorage.setItem('3al-tabloh:autohome:favorite-order:v1',JSON.stringify(['app:com.spotify.music']));
    window.launched=[];
    window.Capacitor={isNativePlatform:()=>true,isPluginAvailable:()=>false,Plugins:{TablohDrive:{
     listApps:async()=>({apps:catalog}),launchApp:async({packageName})=>window.launched.push(packageName),
     getAppIcon:async()=>({dataUrl:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jQioAAAAASUVORK5CYII='})
    }}};
   },{lang,mode});
   await page.goto(url+'/cockpit/index.html?mode='+mode);
   const dock=page.locator('#unifiedAppDock [data-chrome-action=apps]');
   await dock.click();
   const drawer=page.locator('#driveAppsPanel[open]'),search=drawer.locator('#driveAppsSearch'),scroll=drawer.locator('.drive-app-scroll'),strip=drawer.locator('.drive-app-pin-grid button'),items=scroll.locator('.drive-app-button');
   await strip.first().waitFor();await search.waitFor();
   assert.equal(await strip.count(),4);
   assert.equal(await strip.first().getAttribute('aria-label'),mode==='autohome'?'Spotify':'Maps');
   assert.equal(await search.evaluate(e=>document.activeElement===e),false);
   assert.equal(await drawer.locator('.drive-app-pages').count(),0);
   assert.equal(await items.first().evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
   assert.ok(await items.count()<150,'catalog must render in scroll batches');
   const fixedBefore=await search.boundingBox();
   await scroll.hover();await page.mouse.wheel(0,3000);
   await page.waitForFunction(()=>document.querySelector('#driveAppsList').childElementCount>48);
   assert.ok(await scroll.evaluate(e=>e.scrollTop>0));
   assert.equal(await drawer.evaluate(e=>e.scrollTop),0);
   assert.equal((await search.boundingBox()).y,fixedBefore.y);
   const bounds=await drawer.boundingBox();
   assert.ok(bounds&&bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=width+1&&bounds.y+bounds.height<=height+1,JSON.stringify(bounds));
   await search.fill('الاسكندرية خرائط');
   assert.equal(await strip.count(),0);assert.equal(await items.count(),1);
   await search.fill('radio cafe');assert.equal(await items.count(),1);
   await items.first().click();assert.deepEqual(await page.evaluate(()=>launched),['com.example.drawer1']);
   if(mode==='drive'){
    await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed',{detail:{kmh:38}})));
    await search.waitFor({state:'hidden'});
    assert.equal(await drawer.locator('.drive-app-toolbar button:visible').count(),0);
    assert.equal(await items.count(),0);
    assert.deepEqual(await strip.evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-label'))),['Maps','Spotify']);
    await strip.first().click();
    assert.deepEqual(await page.evaluate(()=>launched),['com.example.drawer1','com.google.android.apps.maps']);
    await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed',{detail:{kmh:0}})));
    await search.waitFor();
    assert.equal(await search.inputValue(),'');
   }
   if(process.env.TABLOH_DRAWER_CAPTURE)await page.screenshot({path:path.join(process.env.TABLOH_DRAWER_CAPTURE,mode+'-'+width+'.png')});
   await drawer.locator('.runtime-close').click();
   await drawer.waitFor({state:'hidden'});
   assert.deepEqual(errors,[]);
   console.log('PASS drawer',mode,width+'x'+height,lang);
   await page.close();
  }
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1});
