'use strict';
const {createHash}=require('node:crypto');
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const stageWeather=page=>page.locator('.auto-stage > [data-reference-card=weather]');
const root=path.resolve(process.env.TABLOH_TEST_SITE||'dist-android');
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
 try{const b=await fs.readFile(f);res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(b)}catch{res.writeHead(404).end()}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
  for(const [w,h] of [[541,902],[810,398]]){
   const page=await browser.newPage({viewport:{width:w,height:h},reducedMotion:'reduce'});
   await page.clock.setFixedTime(new Date('2026-12-06T15:16:00Z'));
   await page.goto(origin+'/cockpit/index.html?mode=autohome');
   await page.waitForSelector('[data-vehicle-studio]',{state:'attached'});
   const studioSpeed=async kmh=>page.evaluate(kmh=>dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',kmh,timestamp:Date.now()}})),kmh);
   await page.waitForTimeout(400);
   await studioSpeed(0);
   await page.evaluate(()=>document.querySelector('[data-vehicle-studio]').click());
   const studio=page.locator('.vehicle-studio');
   await studio.waitFor({timeout:2000});
   page.on('pageerror',e=>console.error(e));
   await page.waitForTimeout(200);
   for(const shape of w>h?['sedan','estate','hatch','sports','van','pickup','suv']:['suv']){
    await studio.locator('[data-body-style]').selectOption('horizon-'+shape);
    await page.waitForFunction(shape=>document.querySelector('.vehicle-studio span').textContent.includes('Horizon · '+shape),shape,{timeout:7000});
    await page.waitForTimeout(350);
    await studio.screenshot({path:'Horizon-'+shape+'-'+w+'.png'});
    console.log('PASS',shape,w)
   }
   await page.context().setOffline(true);
   assert.equal(await page.evaluate(async()=>{const pair=await TablohModels.bytes(TablohModels.models.at(-1));return pair.every(b=>new DataView(b).getUint32(0,true)===0x46546c67)}),true);
   await page.context().setOffline(false);
   await studio.evaluate(d=>d.close());await page.waitForTimeout(150);
   for(const car of [{make:'فورد',model:'Explorer',year:2005},{make:'شيفروليه',model:'لانوس',year:2019}]){
    await page.evaluate(car=>{
     document.querySelector('.auto-vehicle').dataset.proGenericVehicle='';
     document.querySelector('.auto-vehicle [data-auto-action=vehicle]').dataset.vehicleId='demo-'+car.year;
     window.TablohActiveVehicle={open:async()=>({close(){}}),list:async()=>({active:{...car,id:'demo-'+car.year}})}
    },car);
    await studioSpeed(0);
    await page.evaluate(()=>document.querySelector('[data-vehicle-studio]').click());
    await page.waitForFunction(()=>/CarMate|MyCar/.test(document.querySelector('.vehicle-studio span').textContent),null,{timeout:4000});
    await page.waitForTimeout(250);
    const before=await studio.locator('canvas').evaluate(c=>c.toDataURL());
    await studio.locator('input[type=color]').evaluate(e=>{e.value='#b41d28';e.dispatchEvent(new Event('input'))});
    await page.waitForTimeout(250);
    assert.ok(before!==await studio.locator('canvas').evaluate(c=>c.toDataURL()));
    await studio.screenshot({path:'Garage-'+car.year+'-'+w+'.png'});
    await studio.evaluate(d=>d.close());await page.waitForTimeout(100);
    console.log('PASS',car.year,w)
   }
   await page.close();
  }
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
