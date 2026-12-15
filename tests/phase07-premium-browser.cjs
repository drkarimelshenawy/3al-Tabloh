'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const types = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css',
  '.json':'application/json', '.webp':'image/webp' };
const server = http.createServer(async (req,res) => {
  const file = path.resolve(root, '.'+new URL(req.url,'http://localhost').pathname);
  if (!file.startsWith(root+path.sep)) return res.writeHead(404).end();
  try {
    const bytes = await fs.readFile(file);
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }).end(bytes);
  } catch { res.writeHead(404).end(); }
});
const shots = process.env.TABLOH_SCREENSHOTS;
const themes = ['signature','luxury','motorsport','future','minimal','retro'];
const displays = ['dark-blue','light','amoled','automatic'];

async function capture(page, stem, selector) {
  if (!shots) return;
  await fs.mkdir(shots,{recursive:true});
  const options={path:path.join(shots,stem+'.png'),animations:'disabled'};
  if (selector) await page.locator(selector).screenshot(options);
  else {
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.screenshot(options);
  }
}

async function checkFrame(page, theme, mode, rtl) {
  await page.evaluate(({theme, mode})=>{
    for(const [id,value] of [['theme',theme],['display',mode]]) {
      const select=document.querySelector('#field-'+id);
      select.value=value;
      select.dispatchEvent(new Event('change',{bubbles:true}));
    }
  },{theme,mode});
  const info = await page.evaluate(()=>{
    const preview=document.querySelector('#preview');
    return {width:document.documentElement.scrollWidth,viewport:innerWidth,theme:preview.dataset.theme,
      mode:preview.dataset.mode,dir:document.documentElement.dir,svg:!!document.querySelector('#gauge path')};
  });
  assert.equal(info.theme,theme);
  assert.equal(info.mode,mode==='automatic'?'dark-blue':mode);
  assert.equal(info.dir,rtl?'rtl':'ltr');
  assert.ok(info.svg);
  assert.ok(info.width<=info.viewport+1,JSON.stringify(info));
  const composition=await page.evaluate(()=>{
    const preview=document.querySelector('#preview'),stage=preview.querySelector('.dashboard');
    const speed=stage.querySelector('.gauge'),rpm=stage.querySelector('.tach');
    return {stageWidth:stage.getBoundingClientRect().width,speedWidth:speed.getBoundingClientRect().width,
      rpmWidth:rpm.getBoundingClientRect().width,speedBorder:getComputedStyle(speed).borderTopWidth,
      rpmBorder:getComputedStyle(rpm).borderTopWidth,areas:getComputedStyle(stage).gridTemplateAreas};
  });
  assert.ok(composition.speedWidth>0&&composition.rpmWidth>0);
  assert.equal(composition.speedBorder,'0px');assert.equal(composition.rpmBorder,'0px');
  assert.match(composition.areas,/speed/);assert.match(composition.areas,/vehicle/);
}

async function checkLibraries(page) {
  const nav = page.locator('#studio-nav');
  for(const [category,count,option] of [
    ['theme',42,'future'],['gauge',11,'hud'],['rpmFace',11,'linear'],
    ['technicalFace',4,'bar'],['clock',10,'luxury'],['standby',9,'scenic'],['background',10,'mountain']
  ]) {
    await nav.locator('[data-control="'+category+'"]').click();
    if(category==='theme'){
      const archive=page.locator('#theme-archive');
      await archive.uncheck();
      assert.equal(await page.locator('.design-card').count(),12);
      await archive.check();
    }
    assert.equal(await page.locator('.design-card').count(),count);
    await page.locator('[data-control="'+category+':'+option+'"]').click();
    assert.equal(await page.locator('#field-'+category).inputValue(),option);
    assert.equal(await page.locator('[data-control="'+category+':'+option+'"]').getAttribute('aria-pressed'),'true');
    await capture(page,'library-'+category,'#design-library');
  }
  await nav.locator('[data-control="gauge"]').click();
  await page.locator('#gallery-search').fill('hud');
  assert.equal(await page.locator('.design-card').count(),1);
  await page.locator('#gallery-search').clear();
  await page.evaluate(()=>localStorage.setItem('3al-tabloh:cockpit-appearance:v1:drive','{"theme":"night-gt","gauge":"hybrid"}'));
  await page.selectOption('#legacy-surface','drive');
  await page.locator('#legacy-preview').click();
  assert.equal(await page.locator('#field-theme').inputValue(),'luxury');
  assert.equal(await page.locator('#field-gauge').inputValue(),'ring');
  assert.equal(await page.evaluate(()=>localStorage.getItem('3al-tabloh:cockpit-appearance:v1:drive')),'{"theme":"night-gt","gauge":"hybrid"}');
  await page.locator('[data-control="surface:drive"]').click();
  assert.match(await page.locator('#tachometer').getAttribute('aria-label'),/unavailable/);
  await page.locator('#technical-demo').check();
  assert.equal(await page.locator('#tachometer').getAttribute('aria-label'),'2,350 rpm (sample)');
  await nav.locator('[data-control="rpmFace"]').click();
  await capture(page,'workbench-rpm');
  await nav.locator('[data-control="gauge"]').click();
  await capture(page,'workbench-speed');
  await page.locator('#technical-demo').uncheck();
  await page.locator('[data-control="surface:autohome"]').click();
  assert.equal(await page.locator('#launcher-preview > div').count(),4);
  const retained=await page.evaluate(()=>{window.__catalogBefore=document.querySelector('.catalog-card');return !!window.__catalogBefore});
  assert.ok(retained);
  await page.selectOption('#field-color','red');
  assert.ok(await page.evaluate(()=>window.__catalogBefore===document.querySelector('.catalog-card')),'paint selection should not rebuild catalog');
  await page.selectOption('#field-color','silver');
  await page.selectOption('#field-layout','smart');
  await page.locator('#surface-save').click();
  await page.selectOption('#field-layout','apps');
  await page.locator('#surface-load').click();
  assert.equal(await page.locator('#field-layout').inputValue(),'smart');
  await page.locator('[data-control="surface:drive"]').click();
  await page.selectOption('#field-layout','navigation');
  assert.ok(await page.locator('#navigation-preview').isVisible());
  await page.selectOption('#field-layout','focus');
  assert.ok(!await page.locator('#navigation-preview').isVisible());
  await page.locator('[data-control="surface:autohome"]').click();
  await capture(page,'autohome','#preview');
  await page.locator('#expand-preview').click();
  assert.ok(await page.locator('#expanded-preview').evaluate(x=>x.open));
  assert.equal(await page.locator('#expanded-content #preview').count(),1);
  assert.equal(await page.locator('#preview').count(),1);
  await page.keyboard.press('Escape');
  assert.ok(!await page.locator('#expanded-preview').evaluate(x=>x.open));
  await page.locator('main > #preview').waitFor({state:'attached'});
  assert.equal(await page.locator('main > #preview').count(),1);
  await page.waitForFunction(()=>document.activeElement?.id==='expand-preview');
  await page.locator('#open-standby').click();
  assert.ok(await page.locator('#standby-dialog').evaluate(x=>x.open));
  await capture(page,'standby-full','#standby-dialog');
  await page.keyboard.press('Escape');
  assert.ok(!await page.locator('#standby-dialog').evaluate(x=>x.open));
  assert.equal(await page.evaluate(()=>document.activeElement.id),'open-standby');

  await page.selectOption('#catalog-type','motorcycle');
  assert.equal(await page.locator('.catalog-card').count(),5);
  await page.locator('.catalog-card').first().click();
  assert.equal(await page.locator('#vehicle-angles button').count(),4);
  await page.selectOption('#catalog-type','car');
  assert.equal(await page.locator('.catalog-card').count(),7);
  await page.locator('.catalog-card').first().click();
  assert.equal(await page.locator('#vehicle-angles button').count(),5);
  await page.locator('#vehicle-angles [data-control="rear"]').click();
  await page.locator('#vehicle-swatches [data-control="blue"]').click();
  assert.equal(await page.locator('#field-color').inputValue(),'blue');
  assert.equal(await page.locator('#field-view').inputValue(),'rear');
  await capture(page,'vehicle-library','#vehicle-library');
  const bytes = await page.evaluate(async()=>{
    const canvas=document.createElement('canvas');canvas.width=40;canvas.height=40;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#3377aa';ctx.fillRect(0,0,40,40);
    const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));
    return [...new Uint8Array(await blob.arrayBuffer())];
  });
  await page.locator('#photo-file').setInputFiles({name:'sample.png',mimeType:'image/png',buffer:Buffer.from(bytes)});
  await page.locator('#crop-preview').waitFor({state:'visible'});
  await page.locator('#photo-save').click();
  assert.equal(await page.locator('#field-vehicleImage').inputValue(),'personal');
  await page.locator('#export').click();
  assert.ok(!(await page.locator('#preset').inputValue()).includes('data:image'));
  await page.locator('#photo-delete').click();
  assert.equal(await page.locator('#field-vehicleImage').inputValue(),'vector');
}

(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port;
  let browser;
  const timings=[];
  try {
    browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
    for(const [width,height] of [[1280,720],[1024,600],[800,480],[390,844],[360,800],[320,568]]) {
      for(const rtl of [true,false]) {
        const language=rtl?'ar':'en', page=await browser.newPage({viewport:{width,height},colorScheme:'dark',reducedMotion:'reduce'}), errors=[];
        page.on('pageerror',e=>errors.push(e.message));
        await page.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
        const start=performance.now();
        await page.goto(url+'/design-studio/index.html');
        await page.locator('#field-theme').waitFor();
        timings.push(Math.round(performance.now()-start));
        await page.waitForFunction(()=>document.querySelector('.brand').naturalWidth>0);
        if(!rtl) await page.locator('#language').click();
        await page.locator('[data-control="surface:drive"]').click();
        await page.selectOption('#field-orientation',height>width?'portrait':'landscape');
        for(const theme of themes) for(const mode of displays) {
          await checkFrame(page,theme,mode,rtl);
          if(width===1280||width===390) await capture(page,`drive-${theme}-${mode}-${width}x${height}-${language}`,'#preview');
        }
        assert.equal(await page.locator('#preview').evaluate(x=>getComputedStyle(x).animationName),'none');
        if(width===1280&&!rtl) {
          await page.locator('[data-control="display:dark-blue"]').click();
          await page.locator('#theme-archive').check();
          await page.locator('[data-control="theme:signature"]').click();
          await checkLibraries(page);
        }
        assert.deepEqual(errors,[]);
        await page.close();
      }
    }
    timings.sort((a,b)=>a-b);
    console.log('Phase 07 Premium V2: 288 drive frames; interactive libraries, standby and local photo flow passed');
    console.log(JSON.stringify({navigationToControlsMs:timings,medianMs:(timings[5]+timings[6])/2}));
  } finally { await browser?.close(); await new Promise(resolve=>server.close(resolve)); }
})().catch(e=>{console.error(e);process.exitCode=1;});
