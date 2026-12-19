'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const site=path.resolve(process.env.TABLOH_TEST_SITE||'dist-android');
const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 const f=path.resolve(site,'.'+new URL(req.url,'http://localhost').pathname);
 if(!f.startsWith(site+path.sep))return res.writeHead(404).end();
 try{const bytes=await fs.readFile(f);res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(bytes)}
 catch{if(!res.headersSent)res.writeHead(404);res.end()}
});
(async()=>{
 let browser;
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const host='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  await page.route('**/*',r=>r.request().url().startsWith(host)?r.continue():r.abort());
  await page.addInitScript(()=>{
   localStorage.setItem('3at-lang','en');
   for(const mode of ['drive','autohome'])localStorage.setItem('3al-tabloh:cockpit:guide:v1:'+mode,'done');
  });
  page.setDefaultTimeout(8000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const studio=page.locator('#live-design'),stage=page.locator('#cockpit>.auto-stage');
  const board=page.locator('.theme-board-layer'),slots=board.locator('[data-empty-slot]'),toolbar=page.locator('.theme-board-toolbar');
  const parked=()=>page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',kmh:0,timestamp:Date.now()}})));
  async function designer(){
   await page.locator('.appearance-hub [data-appearance-entry=customize]').click();
   await studio.locator('select.live-category').selectOption('layout');
   assert.deepEqual(await studio.locator('[data-layout-template]').evaluateAll(nodes=>nodes.map(x=>x.dataset.layoutTemplate)),['focus','quad','grid']);
  }
  for(const [mode,zoom] of [['autohome',{width:390,height:844}],['drive',{width:820,height:420}]]){
   const count=mode==='drive'?2:3;
   await page.setViewportSize(zoom);
   await page.goto(host+'/cockpit/index.html?mode='+mode+'&appearance=1');await parked();
   await page.locator('.appearance-hub [data-appearance-entry=theme]').click();
   await studio.locator('[data-experimental-theme][data-value=sirocco]').click();
   await studio.locator('.live-save').click();await studio.waitFor({state:'hidden'});
   const openTemplate=async()=>{await designer();await studio.locator('[data-layout-template=focus]').click();await board.waitFor();assert.equal(await slots.count(),count);};
   await openTemplate();
   await page.keyboard.press('Escape');await board.waitFor({state:'hidden'});await stage.locator('.auto-vehicle').waitFor();
   await page.locator('#unifiedStatusBar [data-chrome-action=settings]').click();
   await page.locator('[data-settings-section=visual]').click();await openTemplate();
   assert.equal(await board.locator('[data-board-card]:not([hidden])').count(),mode==='drive'?2:0);
   const first=slots.first(),before=await first.boundingBox();
   await first.locator('[data-space-grip=e]').press('ArrowLeft');
   assert.ok((await slots.first().boundingBox()).width<before.width);
   await slots.first().locator('.theme-board-space-add').click();
   await page.locator('.theme-board-picker [data-widget-id=vehicle]').click();
   await stage.locator('.auto-vehicle').waitFor();
   assert.equal(await slots.count(),count-1);
   await toolbar.getByRole('button',{name:'Undo',exact:true}).click();
   await stage.locator('.auto-vehicle').waitFor({state:'hidden'});
   assert.equal(await slots.count(),count);
   await slots.first().locator('.theme-board-space-add').click();
   await page.locator('.theme-board-picker [data-widget-id=vehicle]').click();
   await toolbar.getByRole('button',{name:'Save',exact:true}).click();
   await board.waitFor({state:'hidden'});
   await page.goto(host+'/cockpit/index.html?mode='+mode);await parked();
   await stage.locator('.auto-vehicle').waitFor();
   await page.locator('#unifiedStatusBar [data-chrome-action=edit]').click();await board.waitFor();
   assert.equal(await slots.count(),count-1);
   await page.keyboard.press('Escape');await board.waitFor({state:'hidden'});
   await page.setViewportSize(mode==='drive'?{width:390,height:844}:{width:820,height:420});await parked();
   await page.locator('#unifiedStatusBar [data-chrome-action=edit]').click();await board.waitFor();
   assert.equal(await slots.count(),0);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS Studio templates: three choices, exact-slot insert, keyboard resize, undo, save/reload, separate orientations, required Drive widgets');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
