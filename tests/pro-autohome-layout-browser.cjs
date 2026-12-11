'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const host=process.env.TABLOH_TEST_ORIGIN||'http://127.0.0.1:8787';
const home='/cockpit/index.html?mode=autohome';
const key='3al-tabloh:autohome:pro-layout:v1';
const out=process.env.TABLOH_SCREENSHOTS;
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 for(const [width,height,lang] of [[390,844,'ar'],[1024,600,'ar'],[320,568,'en'],[800,480,'en']]){
  const page=await browser.newPage({viewport:{width,height}});
  const failures=[];
  page.on('pageerror',e=>failures.push(e.message));
  const load=async()=>{await page.goto(host+home);await page.locator('.pro-home-entry').waitFor({state:'attached'});await page.locator('.auto-stage').waitFor()};
  const open=async()=>{await page.evaluate(()=>document.getElementById('driveLauncherPanel').open=true);await page.locator('.pro-home-entry').click();};
  await page.route('**/*',r=>r.request().url().startsWith(host)?r.continue():r.abort());
  await page.addInitScript(({lang})=>localStorage.setItem('3at-lang',lang),{lang});
  await load();
  const stage=page.locator('.auto-stage');
  await stage.evaluate(el=>{window.originalStage=el;window.originalMedia=el.querySelector('.auto-media');window.originalVehicle=el.querySelector('.auto-vehicle')});
  assert.equal(await page.locator('body').getAttribute('data-pro-home-layout'),null);
  for(const id of ['classic','smart','apps','minimal']){
   await open();await page.locator('[data-home-layout='+id+']').click();
   assert.equal(await page.locator('body').getAttribute('data-pro-home-layout'),id);
   assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),null);
   assert.ok(await stage.evaluate(s=>s===originalStage&&s.querySelector('.auto-media')===originalMedia&&s.querySelector('.auto-vehicle')===originalVehicle));
   assert.equal(await stage.locator('.auto-nav').isVisible(),false,'compact map should not render in these presets');
   assert.equal(await stage.locator('.pro-home-open-apps').isVisible(),id==='apps');
   if(out&&lang==='ar'){
    await page.locator('#tablohProHomePreview').evaluate(e=>e.hidden=true);
    await page.screenshot({path:out+'/'+id+'-'+width+'x'+height+'.png'});
    await page.locator('#tablohProHomePreview').evaluate(e=>e.hidden=false);
   }
   const result=await page.evaluate(()=>window.TablohCockpitBack.handle());
   assert.equal(result,'autohome-layout-preview');
   assert.equal(await page.locator('body').getAttribute('data-pro-home-layout'),null);
  }
  await open();await page.locator('[data-home-layout=apps]').click();
  await page.locator('#tablohProHomePreview button').first().click();
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),'apps');
  await load();
  assert.equal(await page.locator('body').getAttribute('data-pro-home-layout'),'apps');
  await stage.locator('.pro-home-open-apps').click();
  await page.waitForFunction(()=>document.getElementById('driveAppsPanel').open);
  await page.evaluate(()=>document.getElementById('driveAppsPanel').open=false);
  await open();await page.locator('[data-home-layout=original]').click();
  await page.locator('#tablohProHomePreview button').first().click();
  assert.equal(await page.locator('body').getAttribute('data-pro-home-layout'),null);
  await page.evaluate(()=>{document.body.dataset.drivingSafety='active';document.getElementById('driveLauncherPanel').open=true});
  await page.waitForFunction(()=>document.querySelector('.pro-home-entry').disabled===true);
  assert.deepEqual(failures,[]);
  console.log('PASS AutoHome original, four live previews, Back, restart, drawer, and motion lock '+width+'×'+height+' '+lang);
  await page.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
