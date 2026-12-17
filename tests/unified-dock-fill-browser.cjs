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
  for(const [mode,width,height,layout] of [
   ['autohome',390,844,'carmate'],['autohome',1000,620,'carmate'],
   ['drive',390,844,'hybrid'],['drive',1000,620,'hybrid'],['drive',390,844,'on-the-road'],['drive',900,490,'on-the-road']
  ]){
   const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block',reducedMotion:'reduce'});
   try{
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
    const theme='titanium',profile=C.normalize({surface:mode,theme,...C.composition(mode,theme)});
    await page.addInitScript(({mode,profile,layout})=>{
     localStorage.setItem('3at-lang','en');
     localStorage.setItem('3al-tabloh:cockpit:guide:v1:'+mode,'done');
     localStorage.setItem('3al-tabloh:appearance-active:v1',JSON.stringify({version:1,surfaces:{[mode]:profile}}));
     if(layout==='on-the-road')localStorage.setItem('3al-tabloh:pro-layout:v1',JSON.stringify({selected:layout}));
     window.Capacitor={isNativePlatform:()=>true,getPlatform:()=> 'android',isPluginAvailable:()=>false,Plugins:{}};
    },{mode,profile,layout});
    await page.goto(origin+'/cockpit/index.html?mode='+mode);
    const dock=page.locator('#unifiedAppDock'),header=page.locator('#unifiedStatusBar');
    await dock.waitFor();await page.locator('body[data-p7-theme=titanium]').waitFor();
    await page.evaluate(()=>{
     document.body.style.setProperty('--safe-area-inset-bottom','24px');
     dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',timestamp:Date.now(),kmh:0}}));
    });
    async function snapshot(){return page.evaluate(()=>{
     const stage=document.querySelector('#cockpit>.auto-stage');
     const card=stage.querySelector(document.body.dataset.runtime==='autohome'?'.auto-vehicle':'.auto-nav');
     const parent=stage.parentElement;
     return {
      stage:stage.getBoundingClientRect().height,bottom:stage.getBoundingClientRect().bottom,
      card:card.getBoundingClientRect().height,cockpit:parent.getBoundingClientRect().bottom,
      safe:parseFloat(getComputedStyle(document.body).paddingBottom),
      prefs:['3al-tabloh:pro-layout:v1','3al-tabloh:autohome:pro-layout:v1:identity-grids:v1'].map(k=>localStorage.getItem(k))
     };
    })}
    const before=await snapshot();
    await dock.locator(action('apps')).click({button:'right'});
    const editor=page.locator('.unified-dock-dialog[open]');
    await editor.getByRole('button',{name:'Hidden',exact:true}).click();
    await editor.getByRole('button',{name:'Close',exact:true}).click();
    await dock.waitFor({state:'hidden'});
    const after=await snapshot();
    assert.ok(after.stage>before.stage+30,'the hidden rail must give its height back: '+JSON.stringify({mode,width,height,layout,before,after}));
    assert.ok(after.bottom>=after.cockpit-2,'the stage should use the bottom of the cockpit');
    assert.ok(after.bottom<=height-24,'the device inset is retained');
    assert.equal(after.safe,24);
    assert.deepEqual(after.prefs,before.prefs);
    if(mode==='autohome')assert.ok(after.card>before.card+5,'the actual vehicle card grows, not only its stage');
    if(mode==='drive'&&layout==='hybrid')assert.ok(after.card>=before.card-2,'the map does not shrink');
    await page.reload();await header.waitFor();
    assert.equal(await page.locator('body').getAttribute('data-unified-dock'),'hidden');
    await header.locator(action('settings')).click();
    await page.locator('[data-settings-section=shortcut]').click();
    await page.locator('.unified-dock-settings').getByRole('button',{name:"Customize app dock"}).first().click();
    await editor.getByRole('button',{name:'Bottom',exact:true}).click();
    await editor.getByRole('button',{name:'Close',exact:true}).click();
    await dock.waitFor();
    const restored=await snapshot();
    // Reload drops the deliberately simulated device inset. Restore it for comparison.
    await page.evaluate(()=>document.body.style.setProperty('--safe-area-inset-bottom','24px'));
    const withInset=await snapshot();
    assert.ok(Math.abs(withInset.stage-before.stage)<=2,'showing the dock gives it back its own space');
    assert.deepEqual(restored.prefs,before.prefs);
    assert.deepEqual(errors,[]);
    console.log('PASS automatic dock reflow',mode,layout,width,height);
   }finally{await page.close()}
  }
 }finally{await browser?.close();if(server.listening)await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
