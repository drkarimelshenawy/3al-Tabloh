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
  for(const [mode,lang,width,height] of [['autohome','ar',320,568],['drive','en',390,844],['drive','ar',800,420]]){
   const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block',reducedMotion:'reduce'});
   page.setDefaultTimeout(8000);
   try{
    const errors=[];page.on('pageerror',err=>errors.push(err.message));
    await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
    await page.addInitScript(({mode,lang})=>{
     localStorage.setItem('3at-lang',lang);
     localStorage.setItem('3al-tabloh:cockpit:guide:v1:'+mode,'done');
     window.Capacitor={isNativePlatform:()=>true,getPlatform:()=> 'android',isPluginAvailable:()=>false,Plugins:{}};
    },{mode,lang});
    await page.goto(origin+'/cockpit/index.html?mode='+mode);
    const header=page.locator('#unifiedStatusBar');
    await header.waitFor();
    await page.evaluate(()=>{
     const real=TablohDriveNative.plugin.bind(TablohDriveNative);
     TablohDriveNative.plugin=n=>n==='TablohDrive'?{
      cockpitSignals:async()=>({network:window.netFixture,bluetooth:'unsupported',location:'enabled'}),
      openCockpitSystemSettings:async({kind})=>{window.lastSystemPanel=kind}
     }:real(n);
    });
    const network=header.locator(action('wifi'));
    const refresh=async(state,icon)=>{
     await page.evaluate(value=>{window.netFixture=value;dispatchEvent(new Event('focus'))},state);
     await page.waitForFunction(([s,i])=>{
      const button=document.querySelector('#unifiedStatusBar [data-chrome-action=wifi]');
      return button.dataset.signal===s&&button.dataset.networkIcon===i;
     },[state,icon]);
     return network.locator('path').getAttribute('d');
    };
    const wifiPath=await refresh('wifi','wifi');
    const cellularPath=await refresh('cellular','cellular');
    assert.notEqual(wifiPath,cellularPath);
    assert.equal(await refresh('cellularNoInternet','cellular'),cellularPath);
    assert.notEqual(await refresh('offline','internet'),cellularPath);
    assert.equal(await refresh('wifi','wifi'),wifiPath);
    assert.ok(await header.evaluate(el=>[...el.querySelectorAll('button')].every(x=>x.getBoundingClientRect().right<=el.getBoundingClientRect().right+1)),'status controls must stay in range');
    const sleep=header.locator(action('sleep')),standby=page.locator('.tabloh-standby');
    if(mode==='drive')assert.equal(await sleep.isDisabled(),true,'Drive standby needs a verified stop');
    const stop=()=>page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',timestamp:Date.now(),kmh:0}})));
    await stop();await page.waitForFunction(()=>!document.querySelector('#unifiedStatusBar [data-chrome-action=sleep]').disabled);
    await network.click();assert.equal(await page.evaluate(()=>lastSystemPanel),'network');
    await sleep.click();await standby.waitFor();assert.equal(await page.evaluate(()=>document.body.dataset.runtime),mode);
    await standby.locator('.standby-tap-zone').click();await standby.waitFor({state:'hidden'});
    await page.waitForFunction(()=>!history.state?.tablohDriveStandby&&!history.state?.tablohAutoHomeStandby);
    await stop();
    await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-trip-summary',{detail:{phase:'recording'}})));
    assert.equal(await sleep.isDisabled(),true);
    await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-trip-summary',{detail:{phase:'idle'}})));
    await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{phase:'guidance'}})));
    assert.equal(await sleep.isDisabled(),true);
    await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{phase:'idle'}})));
    await stop();
    await sleep.click();await standby.waitFor();
    await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',timestamp:Date.now(),kmh:14}})));
    await standby.waitFor({state:'hidden'});assert.equal(await sleep.isDisabled(),true);
    assert.deepEqual(errors,[]);
    console.log('PASS network transport switching, standby, and safety',mode,lang,width);
   }finally{await page.close()}
  }
 }finally{await browser?.close();if(server.listening)await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
