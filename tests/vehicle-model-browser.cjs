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
   await studio.locator('input[type=checkbox]').uncheck({timeout:5000});
   await page.waitForTimeout(400);await studioSpeed(0);
   page.on('pageerror',e=>console.log(e.message));
   page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,120))});
   await studio.locator('[data-sedan]').click({timeout:2500});
   await page.waitForFunction(()=>document.querySelector('.vehicle-studio span').textContent.includes('Mint'),null,{timeout:5000});
   await page.waitForTimeout(300);
   await studio.screenshot({path:'mint-'+w+'.png'});
   await page.context().setOffline(true);
   assert.equal(await page.evaluate(async()=> (await TablohModels.bytes(TablohModels.models[0])).byteLength),1881256);
   await studio.evaluate(d=>d.close());await page.waitForTimeout(100);
   await page.evaluate(()=>document.querySelector('[data-vehicle-studio]').click());
   await page.waitForFunction(()=>document.querySelector('.vehicle-studio span').textContent.includes('Mint'),null,{timeout:5000});
   await page.context().setOffline(false);
   await page.waitForTimeout(400);
   const input=studio.locator('input[type=color]');
   const original=await studio.locator('canvas').evaluate(c=>c.toDataURL());
   await input.evaluate(e=>{e.value='#e03828';e.dispatchEvent(new Event('input'))});
   await page.waitForTimeout(250);
   assert.notEqual(original,await studio.locator('canvas').evaluate(c=>c.toDataURL()));
   const hash=()=>studio.locator('canvas').evaluate(c=>c.toDataURL());
   const start=await hash();
   const bounds=await studio.locator('canvas').boundingBox();
   await page.mouse.move(bounds.x+40,bounds.y+60);await page.mouse.down();
   await page.mouse.move(bounds.x+150,bounds.y+60);await page.mouse.up();
   await page.waitForTimeout(100);
   assert.notEqual(start,await hash());
   await studio.getByText('¾',{exact:true}).click({timeout:2000});
   await page.waitForTimeout(100);
   assert.equal(start===await hash(),true);
   await studio.getByText('+',{exact:true}).click({timeout:2000});
   await page.waitForTimeout(100);
   assert.notEqual(start,await hash());
   await studioSpeed(38);
   assert(await studio.locator('input[type=color]').isDisabled());
   await page.waitForTimeout(100);const roll=await hash();await page.waitForTimeout(100);assert.notEqual(roll,await hash());
   await studioSpeed(0);
   await page.evaluate(()=>{document.querySelector('.auto-vehicle').dataset.proGenericVehicle='';document.querySelector('.auto-vehicle [data-auto-action=vehicle]').dataset.vehicleId='A'});
   await studio.waitFor({state:'hidden',timeout:1500});
   await page.waitForTimeout(80);
   await page.evaluate(()=>document.querySelector('[data-vehicle-studio]').click());
   const send=(vehicleId,age,connected=true)=>page.evaluate(({vehicleId,age,connected})=>dispatchEvent(new CustomEvent('tabloh-obd-readings',{detail:{vehicleId,connected,rows:[{pid:'2F',timestamp:Date.now()-age,reading:{value:63,unit:'%'}}]}})),{vehicleId,age,connected});
   for(const [id,age,on,visible] of [['B',0,true,false],['A',0,true,true],['A',6000,true,false],['A',0,false,false]]){
    await send(id,age,on);assert.equal((await studio.innerText()).includes('63 %'),visible)
   }
   console.log('PASS 3D: zoom, moving lock, rotation, vehicle binding and expiry');
   await studio.evaluate(d=>d.close());
   const result=await page.evaluate(async()=>{
    const car={id:'A',make:'Example',model:'One',vehicleKind:'car'};
    window.TablohActiveVehicle={open:async()=>({close(){}}),list:async()=>({active:car})};
    window.confirm=()=>true;
    const host=document.createElement('div');
    host.innerHTML='<article class="tabloh-garage-bay"><button data-view="A"></button></article>';
    TablohModels.decorate(host);
    const button=host.querySelector('[data-garage-model]');
    await button.onclick({stopPropagation(){}});
    const linked=!!TablohModels.selected(car);
    const unrelated=['make','model','vehicleKind','id'].some(k=>TablohModels.selected({...car,[k]:'different'}));
    await button.onclick({stopPropagation(){}});
    return [linked,unrelated,!!TablohModels.selected(car)]
   });
   assert.deepEqual(result,[true,false,false]);
   console.log('PASS Garage link, isolation, unlink',w,h);
   await page.close();
  }
 } finally{await browser?.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});

