'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const site=path.resolve(process.env.TABLOH_TEST_SITE||'dist-android');
const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 const f=path.resolve(site,'.'+new URL(req.url,'http://localhost').pathname);
 if(!f.startsWith(site+path.sep))return res.writeHead(404).end();
 try{const bytes=await fs.readFile(f);res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(bytes)}
 catch{res.writeHead(404).end()}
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
  page.setDefaultTimeout(7500);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const studio=page.locator('#live-design'),body=page.locator('body'),stage=page.locator('#cockpit>.auto-stage');
  const vehicle=stage.locator(':scope > .auto-vehicle');
  const art=vehicle.locator('.appearance-vehicle-art[data-v3-vehicle=sedan-three-quarter]');
  const board=page.locator('.theme-board-layer'),toolbar=page.locator('.theme-board-toolbar');
  const stationary=()=>page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',kmh:0,timestamp:Date.now()}})));
  for(const mode of ['autohome','drive']){
   await page.goto(host+'/cockpit/index.html?mode='+mode+'&appearance=1');
   await stationary();
   await page.locator('.appearance-hub [data-appearance-entry=theme]').click();
   assert.equal(await studio.locator('[data-value]:not([data-experimental-theme])').count(),5);
   await studio.locator('[data-experimental-theme][data-value=sirocco]').click();
   await studio.locator('.live-save').click();await studio.waitFor({state:'hidden'});
   await page.reload();await stationary();
   assert.equal(await body.getAttribute('data-p7-theme'),'sirocco');
   for(const [orientation,viewport] of [['portrait',{width:390,height:844}],['landscape',{width:820,height:420}]]){
    await page.setViewportSize(viewport);await stationary();
    await vehicle.waitFor();await art.waitFor();
    const refs=await art.locator('image').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href')||n.getAttributeNS('http://www.w3.org/1999/xlink','href')));
    assert.ok(refs.some(s=>s?.endsWith('/vehicles/sedan-three-quarter.webp')));
    const positions=await stage.evaluate((el,{mode,orientation})=>{
     const config=TablohThemeDefinitions.themes.sirocco.surfaces[mode],expected=config.presets[orientation];
     const vehicle=el.querySelector('.auto-vehicle'),map=[...el.querySelectorAll(mode==='drive'?'.auto-nav':'.auto-nav,.pro-home-open-map')].find(n=>n.getClientRects().length);
     const stageBox=el.getBoundingClientRect(),vehicleBox=vehicle.getBoundingClientRect(),head=document.querySelector('#unifiedStatusBar').getBoundingClientRect();
     return {area:getComputedStyle(vehicle).gridArea.replace(/\s/g,''),expected:expected.cells[config.cards.findIndex(c=>c.id==='vehicle')],map:!!map?.getClientRects().length,inside:vehicleBox.top>=stageBox.top-2&&vehicleBox.top>=head.bottom-2&&vehicleBox.bottom<=stageBox.bottom+2};
    },{mode,orientation});
    assert.equal(positions.area,positions.expected);
    assert.ok(positions.map&&positions.inside,JSON.stringify({mode,orientation,...positions}));
    await page.locator('#unifiedStatusBar [data-chrome-action=edit]').click();await board.waitFor();
    const add=toolbar.getByRole('combobox',{name:'Add card'});
    const replace=toolbar.getByRole('combobox',{name:'Replace selected card'});
    const remove=toolbar.getByRole('button',{name:'Remove card',exact:true}),undo=toolbar.getByRole('button',{name:'Undo',exact:true});
    const ids=await add.locator('option').evaluateAll(n=>n.map(o=>o.value).filter(Boolean));
    const expected=mode==='drive'?['map','speed','trip','obd','media','maintenance','prayer','weather','vehicle']:
     ['clock','weather','prayer','vehicle','map','media','apps','speed','trip','obd','maintenance'];
    assert.deepEqual(ids,expected);
    for(const name of ['Card color','Card shape','Card options'])assert.equal(await toolbar.getByLabel(name,{exact:true}).count(),0);
    await board.locator('[data-board-card=vehicle] .theme-board-move').click();
    assert.ok(await undo.isDisabled());
    const result=await page.evaluate(()=>{
     const board=document.querySelector('.theme-board-layer'),toolbar=document.querySelector('.theme-board-toolbar');
     const stage=board.parentElement.getBoundingClientRect(),bar=toolbar.getBoundingClientRect(),overlay=board.getBoundingClientRect();
     const handles=[...board.querySelectorAll('.theme-board-handle')].filter(n=>n.getClientRects().length).map(n=>n.getBoundingClientRect());
     return {below:bar.top>=stage.bottom-1&&bar.top>=overlay.bottom-1,handles:handles.length>0&&handles.every(r=>r.bottom<=bar.top+1),
      within:bar.bottom<=innerHeight+1,dock:document.querySelector('#unifiedAppDock')?.getClientRects().length||0};
    });
    assert.deepEqual(result,{below:true,handles:true,within:true,dock:0});
    if(mode==='autohome'){
     assert.ok(await add.locator('option[value=speed]').isEnabled());
     await replace.selectOption('speed');
     const speed=stage.locator('[data-home-board-extra=speed]');
     await speed.waitFor();assert.equal(await vehicle.isVisible(),false);
     await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed',{detail:{kmh:42,source:'gps'}})));
     assert.equal(await speed.locator('strong').textContent(),'42');
     await undo.click();await vehicle.waitFor();assert.equal(await speed.count(),0);
     for(const id of ['trip','obd','maintenance']){
      await board.locator('[data-board-card=vehicle] .theme-board-move').click();
      await replace.selectOption(id);
      const extra=stage.locator('[data-home-board-extra="'+id+'"]');
      await extra.waitFor();
      assert.equal(await extra.count(),1);
      await undo.click();await vehicle.waitFor();
     }
     await board.locator('[data-board-card=vehicle] .theme-board-move').click();
     await replace.selectOption('speed');await speed.waitFor();
    }else{
     assert.ok(await add.locator('option[value=speed]').isDisabled(),'Drive speedometer is present already');
     await remove.click();await vehicle.waitFor({state:'hidden'});
     await undo.click();await vehicle.waitFor();
    }
    await toolbar.getByRole('button',{name:'Save',exact:true}).click();await board.waitFor({state:'hidden'});
    await page.reload();await stationary();
    if(mode==='autohome')await stage.locator('[data-home-board-extra=speed]').waitFor();
    else await vehicle.waitFor();
   }
   if(mode==='drive'){
    await page.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{phase:'guidance'}})));
    await page.waitForFunction(()=>!document.querySelector('.auto-stage').hasAttribute('data-drive-theme-board'));
    await page.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{phase:'idle'}})));
    await page.waitForFunction(()=>document.querySelector('.auto-stage').dataset.driveThemeBoard==='true');
   }
  }
  assert.deepEqual(errors,[]);
  console.log('PASS Sirocco from real cockpit: opt-in selector, 4 views, vehicle artwork/geometry, editable cards, persisted layout, and active navigation fallback');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
