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
  browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox']});
  const core=require('../design-studio/core.js');
  const featured=core.featured,originals=featured.slice(8);
  assert.equal(new Set(featured).size,12);
  assert.equal(Object.keys(core.themes).filter(k=>k.startsWith('cm-')).length,32);
  const page=await browser.newPage({viewport:{width:1096,height:760},serviceWorkers:'block'});
  page.setDefaultTimeout(5000);
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  await page.goto(origin+'/design-studio/index.html');
  await page.waitForSelector('#design-grid .design-card',{state:'attached'});
  const count=()=>page.locator('#design-grid .design-card').count();
  assert.equal(await count(),12);
  await page.locator('#theme-archive').evaluate(x=>x.click());
  assert.equal(await count(),Object.keys(core.themes).length);
  await page.locator('#theme-archive').evaluate(x=>x.click());
  assert.equal(await count(),12);
  for(const theme of featured){
   await page.locator('[data-control="theme:'+theme+'"]').evaluate(x=>x.click());
   assert.equal(await page.locator('#preview').getAttribute('data-theme'),theme)
  }
  await page.selectOption('#field-surface','autohome');
  await page.locator('#series-look').evaluate(x=>x.click());
  assert.equal(await page.inputValue('#field-layout'),'carmate');
  assert.equal(await page.inputValue('#field-clock'),'luxury');
  console.log('PASS featured library and archive');
  for(const surface of ['autohome','drive'])for(const theme of originals)for(const display of ['light','dark-blue'])for(const [width,height] of [[810,398],[541,902]]){
   await page.setViewportSize({width,height});
   await page.evaluate(({theme,surface,display})=>{
    localStorage.setItem('3at-lang','ar');
    localStorage.setItem('3al-tabloh:cockpit:guide:v1:'+surface,'done');
    const profile={version:1,surface,theme,display,clock:({titanium:'analog','neon-pulse':'sport',crystal:'dual','egyptian-gt':'luxury'})[theme],gauge:'theme',layout:surface==='drive'?'hybrid':'carmate',background:'none',date:true};
    localStorage.setItem('3al-tabloh:appearance-active:v1',JSON.stringify({version:1,surfaces:{[surface]:profile}}))
   },{theme,surface,display});
   await page.goto(origin+'/cockpit/index.html?mode='+surface);
   await page.waitForSelector('body[data-p7-theme="'+theme+'"][data-p7-mode="'+display+'"]');
   if(surface==='autohome'){
    await page.waitForSelector('.auto-stage[data-cm-grid]');
    const rects=await page.locator('.auto-stage > :is(.precision-home-clock,.auto-vehicle,.auto-media,[data-reference-card=weather],[data-reference-card=prayer],.pro-home-open-map,.ah-reference-shortcuts)').evaluateAll(els=>els.filter(e=>e.offsetWidth).map(e=>e.getBoundingClientRect().toJSON()));
    assert.equal(rects.length,7);
    for(const [i,a] of rects.entries())for(const b of rects.slice(i+1))assert.ok(Math.min(a.right,b.right)-Math.max(a.x,b.x)<2||Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)<2,theme)
   }
   if(surface==='drive'){
    const box=await page.locator('.hero-tile .dial').boundingBox();
    assert.ok(box&&Math.min(box.width,box.height)>=64,JSON.stringify({theme,width,box}))
   }
   if(process.env.TABLOH_CAPTURES)await page.screenshot({path:path.join(process.env.TABLOH_CAPTURES,[surface,theme,display,width].join('-')+'.png'),animations:'disabled'});
   console.log('PASS',surface,theme,display,width)
  }
  assert.deepEqual(errors,[])
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
