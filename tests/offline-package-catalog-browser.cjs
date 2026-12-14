'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const root=path.resolve(process.env.TABLOH_TEST_SITE||'dist-android');
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!file.startsWith(root+path.sep))return res.writeHead(404).end();
 try{const bytes=await fs.readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(bytes)}
 catch{res.writeHead(404).end()}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox']});
  for(const lang of ['ar','en']){
   const page=await browser.newPage({viewport:lang==='ar'?{width:390,height:844}:{width:1024,height:620},serviceWorkers:'block'});
   page.setDefaultTimeout(6500);
   const errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
   await page.addInitScript(lang=>{
    localStorage.setItem('3at-lang',lang);
    localStorage.setItem('3al-tabloh:cockpit:guide:v1:autohome','done');
    window.catalogFixture={reads:0,downloads:0};
    const plugin={
     info(){
      window.catalogFixture.reads++;
      if(window.catalogFixture.reads===1)return new Promise((_,reject)=>{window.catalogFixture.fail=()=>reject(Error('fixture bridge unavailable'))});
      return Promise.resolve({packages:{}});
     },
     async download(){window.catalogFixture.downloads++}
    };
    window.Capacitor={isNativePlatform:()=>true,getPlatform:()=> 'android',isPluginAvailable:name=>name==='TablohOfflineTrip',Plugins:{TablohOfflineTrip:plugin}};
   },lang);
   try{
    await page.goto(origin+'/cockpit/index.html?mode=autohome');
    await page.locator('#navSettingsDialog').waitFor({state:'attached'});
    await page.evaluate(()=>document.dispatchEvent(new CustomEvent('tabloh-open-navigation-settings')));
    const settings=page.locator('#navSettingsDialog[open]');
    const area=settings.locator('.tabloh-settings-offline');
    await area.locator('summary').first().click();
    const status=area.locator('[data-offline-catalog=status]');
    const retry=area.getByRole('button',{name:lang==='ar'?'حاول تفتح قائمة الحزم تاني':'Retry package list'});
    assert.match(await status.innerText(),lang==='ar'?/جارٍ قراءة/:/Reading available/);
    assert.equal(await retry.isVisible(),false);
    await page.evaluate(()=>window.catalogFixture.fail());
    await retry.waitFor();
    assert.match(await status.innerText(),lang==='ar'?/ما قدرناش نقرأ/:/Could not read/);
    await retry.focus();await page.keyboard.press('Enter');
    await retry.waitFor({state:'hidden'});
    assert.match(await status.innerText(),lang==='ar'?/مفيش حزم/:/No map and road packages/);
    assert.deepEqual(await page.evaluate(()=>({reads:window.catalogFixture.reads,downloads:window.catalogFixture.downloads})),{reads:2,downloads:0});
    assert.deepEqual(errors,[]);
    console.log('PASS '+lang+' packaged navigation: pending, bridge failure, keyboard retry, empty catalogue, no download');
   }finally{await page.close();}
  }
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1});
