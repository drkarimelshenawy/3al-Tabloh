'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const path=require('node:path'),http=require('node:http');
(async()=>{
 const dist=path.resolve(__dirname,'..',fs.existsSync(path.join(__dirname,'../dist-android/cockpit/index.html'))?'dist-android':'.');
 const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.webp':'image/webp'};
 const server=http.createServer((req,res)=>{
  const filename=path.resolve(dist,'.'+new URL(req.url,'http://localhost').pathname);
  if(!filename.startsWith(dist+path.sep)){res.writeHead(404).end();return}
  fs.readFile(filename,(err,data)=>res.writeHead(err?404:200,{'Content-Type':types[path.extname(filename)]||'application/octet-stream'}).end(err?'Not Found':data));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try {
  browser=await chromium.launch({headless:true,...(process.env.TABLOH_CHROMIUM_EXECUTABLE?{executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']});
  const base='http://127.0.0.1:'+server.address().port+'/cockpit/index.html';
  for(const [mode,width,height,en] of [['drive',1160,570,false],['autohome',390,844,true]]){
   const page=await browser.newPage({viewport:{width,height}}),errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   await page.addInitScript(en=>{if(en)localStorage.setItem('3at-lang','en')},en);
   // Simulate a slow WebView: hold back the script that completes the final layout.
   let release,requested;
   const gate=new Promise(resolve=>{release=resolve}),loading=new Promise(resolve=>{requested=resolve});
   await page.route('**/precision-ui.js?*',async route=>{requested();await gate;await route.continue()});
   const panel=mode==='autohome'?'&panel=launcher':'';
   try {
    await page.goto(base+'?mode='+mode+panel,{waitUntil:'commit'});
    await loading;
    await page.locator('#cockpitEntry').waitFor();
    assert.equal(await page.locator('#cockpit').isVisible(),false);
    assert.equal(await page.locator('.module-app-header,.unified-module-nav,.clock-tile:visible,.drive-hub,.links-tile').count(),0);
   } finally {release()}
   await page.locator('.auto-stage').waitFor();
   assert.equal(await page.locator('.auto-stage').count(),1);
   assert.equal(await page.locator('#cockpitEntry,.cockpit-grid,.topbar,.module-app-header,.unified-module-nav,.drive-hub,.links-tile,.clock-tile,#config').count(),0);
   assert.equal(await page.locator('#time').count(),1);
   assert.notEqual(await page.locator('#time').textContent(),'--:--');
   assert.equal(await page.locator('#gpsDescription').count(),1);
   if(panel){
    await page.locator('#driveLauncherPanel[open]').waitFor();
    await page.locator('#driveLauncherPanel .runtime-close').click();
   }
   const tile=page.locator('.auto-nav .drive-route-caption');
   await tile.waitFor();
   assert.match(await tile.textContent(),en?/No route selected/:/لم يتم اختيار مسار/);
   assert.equal(await page.locator('.drive-route-line').count(),0);
   const points=[{lat:30.03,lon:31.20},{lat:30.03,lon:31.22},{lat:30.045,lon:31.226},{lat:30.045,lon:31.241}];
   const publish=(phase,more={})=>page.evaluate(detail=>window.dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail})),{phase,points,...more});
   await publish('preview',{destination:en?'Cairo test track':'مسار تجربة في القاهرة'});
   await page.locator('.drive-route-path').waitFor();
   assert.equal(await page.locator('.drive-route-point').count(),2);
   assert.equal(await page.locator('.nav-compass').getAttribute('data-route-phase'),'preview');
   assert.match(await tile.textContent(),en?/Cairo test track/:/مسار تجربة/);
   if(process.env.TABLOH_QA_CAPTURE_DIR){fs.mkdirSync(process.env.TABLOH_QA_CAPTURE_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.TABLOH_QA_CAPTURE_DIR,mode+'-sample-route.png')})}
   await publish('guidance',{instruction:en?'Turn left':'لف شمال',distanceLabel:en?'120 m':'١٢٠ م'});
   assert.match(await tile.textContent(),en?/120 m.*Turn left/:/١٢٠ م.*لف شمال/);
   await publish('waiting');
   assert.match(await tile.textContent(),/GPS/);
   await publish('idle');
   assert.equal(await page.locator('.drive-route-line').count(),0);
   await page.locator('.auto-nav .nav-compass').press('Enter');
   assert.equal(await page.locator('#navigationPanel').evaluate(p=>p.open),true);
   await page.keyboard.press('Escape');
   await page.locator('.auto-dock [data-auto-action="media"]').evaluate(button=>button.click());
   const choose=page.getByRole('button',{name:en?'Choose a local audio file':'اختيار ملف صوتي من الجهاز'});
   await choose.click();
   assert.equal(await page.locator('#localMediaPanel').evaluate(p=>p.open),true);
   await page.keyboard.press('Escape');
   for(const [action,id] of [['gps','gpsPanel'],['obd','obdWifi']]){
    // Open from the finished UI; never start a real adapter, GPS, or audio session.
    await page.locator('.auto-dock [data-auto-action="'+action+'"]').evaluate(button=>button.click());
    assert.equal(await page.locator('#'+id).evaluate(p=>p.open),true);
    await page.keyboard.press('Escape');
   }
   await page.reload();
   assert.equal(await page.locator('.auto-stage').count(),1);
   assert.equal(await page.locator('#mediaPlayer').count(),1);
   assert.deepEqual(errors,[]);
   await page.close();
  }
  const preview=await browser.newPage({viewport:{width:390,height:844}});
  await preview.goto(base);
  await preview.locator('.cockpit-grid').waitFor();
  assert.equal(await preview.locator('#driveHub').isVisible(),true);
  assert.equal(await preview.locator('.auto-stage').count(),0);
  await preview.locator('#driveHub [data-drive-panel="gps"]').click();
  assert.equal(await preview.locator('#gpsPanel').evaluate(p=>p.open),true);
  await preview.close();
  const failure=await browser.newPage();
  await failure.route('**/precision-ui.js?*',route=>route.abort());
  await failure.goto(base+'?mode=drive');
  assert.match(await failure.locator('#cockpitEntryStatus').textContent(),/تعذر فتح/);
  assert.equal(await failure.locator('#cockpit').isVisible(),false);
  assert.equal(await failure.locator('#cockpitEntry a').getAttribute('href'),'../index.html#/home');
  await failure.close();
 }finally{await browser?.close();server.close()}
 console.log('PASS first-paint gate, modes, legacy standalone preview, failure recovery and route cards');
})().catch(e=>{console.error(e);process.exitCode=1});
