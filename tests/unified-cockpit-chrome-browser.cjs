'use strict';
/* Run against the built site: TABLOH_TEST_SITE=dist node tests/unified-cockpit-chrome-browser.cjs. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const C=require('../design-studio/core.js');
const root=path.resolve(process.env.TABLOH_TEST_SITE||'dist'),mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 try{
  const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!f.startsWith(root+path.sep))throw Error();
  res.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');res.end(await fs.readFile(f));
 }catch{res.writeHead(404).end()}
});
const action=id=>'[data-chrome-action="'+id+'"]';
(async()=>{
 let browser;
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true,executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  for(const mode of ['drive','autohome'])for(const size of [[320,568],[800,420]])for(const theme of C.featured){
   const page=await browser.newPage({viewport:{width:size[0],height:size[1]},serviceWorkers:'block',reducedMotion:'reduce'});
   try{
    await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
    const profile=C.normalize({surface:mode,theme,...C.composition(mode,theme),display:size[0]===320?'dark-blue':'light'});
    await page.addInitScript(({mode,profile,size})=>{
     localStorage.setItem('3at-lang',size[0]===320?'ar':'en');
     localStorage.setItem('3al-tabloh:cockpit:guide:v1:'+mode,'done');
     localStorage.setItem('3al-tabloh:appearance-active:v1',JSON.stringify({version:1,surfaces:{[mode]:profile}}));
     window.Capacitor={isNativePlatform:()=>true,getPlatform:()=> 'android',isPluginAvailable:()=>false,Plugins:{}};
    },{mode,profile,size});
    await page.goto(origin+'/cockpit/index.html?mode='+mode);
    const header=page.locator('#unifiedStatusBar'),dock=page.locator('#unifiedAppDock');
    await header.waitFor();await page.locator('body[data-p7-theme="'+theme+'"]').waitFor();
    await page.evaluate(()=>{
     const previous=TablohDriveNative.plugin.bind(TablohDriveNative);
     TablohDriveNative.plugin=n=>n==='TablohDrive'?{
      cockpitSignals:async()=>({network:'wifi',bluetooth:'connected',location:'enabled'}),
      openCockpitSystemSettings:async({kind})=>{window.systemMenu=kind},
      listApps:async()=>({apps:[{packageName:'test.app.one',label:'Example One'},{packageName:'test.app.two',label:'Example Two'}]}),
      listMediaApps:async()=>({apps:[{packageName:'test.music.one',label:'Example Music'}]}),
      launchApp:async({packageName})=>{window.launchedApp=packageName}
     }:previous(n);
     dispatchEvent(new Event('focus'));
     dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',timestamp:Date.now(),kmh:0}}));
    });
    const names=['settings','wifi','bluetooth','gps','edit','sleep','clock',...(mode==='drive'?['exit']:[])];
    assert.deepEqual(await header.locator('button').evaluateAll(nodes=>nodes.map(n=>n.dataset.chromeAction)),names);
    let edge=(await header.locator('img').boundingBox()).x;
    for(const name of names){const b=await header.locator(action(name)).boundingBox();assert.ok(b&&b.x>=edge&&b.x+b.width<=size[0]+1,name+' fits in physical left to right order');edge=b.x+b.width}
    assert.ok(await dock.isVisible());
    await header.locator(action('settings')).click();assert.ok(await page.locator('#driveLauncherPanel').evaluate(n=>n.open));
    await page.locator('#driveLauncherPanel .runtime-close').click();
    if(size[0]===320&&theme===C.featured[0]){
     await header.locator(action('bluetooth')).click();assert.equal(await page.evaluate(()=>window.systemMenu),'bluetooth');
     await header.locator(action('gps')).click();assert.equal(await page.evaluate(()=>window.systemMenu),'location');
     await header.locator(action('wifi')).click();assert.equal(await page.evaluate(()=>window.systemMenu),'network');
     await header.locator(action('edit')).click();await page.locator('dialog[open]').waitFor();await page.evaluate(()=>document.querySelector('dialog[open]').close());
     await dock.locator(action('add')).click();
     let editor=page.locator('.unified-dock-dialog[open]');
     await editor.getByRole('button',{name:'Example One'}).click();
     const app=dock.getByRole('button',{name:'Example One'});await app.click();assert.equal(await page.evaluate(()=>window.launchedApp),'test.app.one');
     await dock.locator(action('music')).click({button:'right'});await editor.getByRole('button',{name:'Example Music'}).click();
     await dock.locator(action('music')).click();assert.equal(await page.evaluate(()=>window.launchedApp),'test.music.one');
     await dock.locator(action('apps')).click({button:'right'});
     await editor.getByRole('button',{name:'يمين',exact:true}).click();
     assert.equal(await page.locator('body').getAttribute('data-unified-dock'),'right');
     await editor.getByRole('button',{name:'يسار',exact:true}).click();
     assert.equal(await page.locator('body').getAttribute('data-unified-dock'),'left');
     await editor.getByRole('button',{name:'أيقونة فقط',exact:true}).click();
     assert.equal(await dock.locator('button').count(),1);
     await editor.getByRole('button',{name:'مخفي',exact:true}).click();await editor.getByRole('button',{name:'إغلاق',exact:true}).click();
     assert.equal(await dock.isVisible(),false);
     await page.reload();await page.locator('body[data-unified-dock=hidden]').waitFor();
     assert.equal(await page.evaluate(mode=>localStorage.getItem('3al-tabloh:unified-dock:v1:'+(mode==='drive'?'autohome':'drive')),mode),null);
     await header.locator(action('settings')).click();
     assert.ok(await page.locator('#driveLauncherPanel .unified-dock-settings').count());
     await page.evaluate(()=>{document.getElementById('driveLauncherPanel').open=false;document.body.dataset.drivingSafety='active'});
     assert.equal(await header.locator(action('edit')).isDisabled(),true);
    }
    console.log('PASS',mode,theme,size.join('x'));
   }finally{await page.close()}
  }
 }finally{await browser?.close();if(server.listening)await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
