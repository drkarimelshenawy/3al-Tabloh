'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp'};
(async()=>{
 const server=http.createServer((req,res)=>{
  const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!file.startsWith(root+path.sep))return res.writeHead(404).end();
  fs.readFile(file,(err,data)=>res.writeHead(err?404:200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(err?'Not Found':data));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  browser=await chromium.launch({headless:true,...(process.env.TABLOH_CHROMIUM_EXECUTABLE?{executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']});
  for(const [width,height] of [[640,240],[390,844],[768,1024]]){
   const page=await browser.newPage({viewport:{width,height}}),errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   await page.addInitScript(()=>localStorage.setItem('3at-lang','en'));
   await page.clock.setFixedTime(new Date('2026-12-07T12:00:00Z'));
   const weather={timezone:'Africa/Cairo',current:{time:'2026-12-07T14:00',temperature_2m:24,weather_code:2,is_day:1},daily:{time:['2026-12-07'],temperature_2m_max:[26],temperature_2m_min:[17]}};
   let requests=0;
   await page.route('https://api.open-meteo.com/**',r=>{requests++;return r.fulfill({json:weather})});
   await page.goto('http://127.0.0.1:'+server.address().port+'/cockpit/index.html?mode=autohome');
   const slot=page.locator('.auto-vehicle'),editor=page.locator('.autohome-card-editor'),config=page.locator('.autohome-card-config');
   async function choose(label){
    if(!await config.isVisible())await page.locator('.precision-sidebar [data-auto-action=settings]').click();
    if(!await config.isVisible())await page.locator('#driveLauncherPanel [data-settings-section=visual]').click();
    await config.click();await editor.getByRole('button',{name:/^Vehicle/}).click();await editor.getByRole('radio',{name:label,exact:true}).check();
    await editor.getByRole('button',{name:'Save',exact:true}).click();
    const settings=page.locator('#driveLauncherPanel');if(await settings.evaluate(el=>el.open))await settings.locator('.runtime-close').click();
    await editor.waitFor({state:'hidden'});
   }
   await slot.waitFor({state:'visible'});
   await page.evaluate(()=>document.fonts.ready.then(()=>{}));
   const original=await slot.boundingBox();
   assert.ok(original&&original.width>0&&original.height>0,'visible default vehicle slot required');
   await choose('Prayer times');
   assert.deepEqual(await slot.boundingBox(),original,'prayer must not move vehicle slot');
   await slot.getByRole('button',{name:'Choose prayer-times location'}).click();
   const prayer=page.locator('dialog.autohome-prayer-settings');await prayer.locator('select').selectOption('cairo');if(await prayer.evaluate(el=>el.open))await prayer.getByRole('button',{name:'Close'}).click();
   const compact=slot.locator('.prayer-summary');
   if(await compact.isVisible()){
    await compact.click();
    const full=page.locator('.prayer-full[open]');
    await full.locator('.prayer-time').first().waitFor();
    assert.equal(await full.locator('.prayer-time:visible').count(),5);
    assert.match(await full.locator('.prayer-source').textContent(),/Calculated/);
    await full.getByRole('button',{name:'Close'}).click();
   }else{
    const prayers=slot.locator('.prayer-time');
    await prayers.first().waitFor();assert.equal(await prayers.count(),5);
    assert.match(await slot.locator('.prayer-source').textContent(),/Calculated/);
   }
   await choose('Today’s weather');
   assert.equal(requests,0,'weather must not fetch until chosen');
   await slot.getByRole('button',{name:'Choose weather location'}).click();
   const weatherSettings=page.locator('dialog.ah-weather-dialog');await weatherSettings.locator('select').selectOption('cairo');await weatherSettings.getByRole('button',{name:'Use city'}).click();
   await slot.getByText('24°',{exact:true}).waitFor();
   assert.equal(requests,1);
   assert.ok(await slot.evaluate(el=>{
    const main=el.querySelector('.ah-weather-main').getBoundingClientRect(),foot=el.querySelector('.ah-weather-footer').getBoundingClientRect();
    return main.bottom<=foot.top+1;
   }),'temperature and freshness must not overlap');
   assert.deepEqual(await slot.boundingBox(),original,'weather must not move vehicle slot');
   await choose('Upcoming maintenance');
   assert.equal(await slot.locator('[data-card=maintenance]').count(),1);
   assert.deepEqual(await slot.boundingBox(),original,'maintenance must not move vehicle slot');
   await choose('Original card');
   assert.equal(await slot.locator('.autohome-card-replacement').count(),0);
   assert.deepEqual(errors,[]);
   await page.close();
  }
  console.log('PASS actual cockpit integrated prayer, weather, maintenance and exact slot positions on head unit, phone and tablet');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
