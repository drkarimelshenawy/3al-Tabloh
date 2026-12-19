'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const {themes}=require('../cockpit/theme-board-definition.js');
const core=require('../design-studio/core.js');
const read=f=>fs.readFileSync('cockpit/'+f,'utf8');
const autoKey='3al-tabloh:autohome:pro-layout:v1:identity-grids:v1';
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try{
 const page=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
 page.setDefaultTimeout(6500);let errors=[];page.on('pageerror',e=>errors.push(e.message));
 const drive=['theme-board-definition.js','theme-board.js','drive-deck.js','pro-layout.js','pro-drive-optional.js','drive-theme-board.js','unified-chrome.js'];
 const home=['theme-board-definition.js','theme-board.js','pro-autohome-layout.js','unified-chrome.js'];
 const css=`.auto-stage{position:relative;display:grid;height:320px;width:100%;gap:2px;direction:ltr} [hidden],[data-home-grid-hidden]{display:none!important}
 body[data-runtime=autohome] .auto-stage{grid-template:repeat(12,minmax(0,1fr))/repeat(12,minmax(0,1fr))}
 body[data-runtime=autohome] .auto-nav{display:none}
 .precision-home-clock{grid-area:var(--cm-clock-tall)}.pro-home-open-map{grid-area:var(--cm-map-tall)}.auto-vehicle{grid-area:var(--cm-vehicle-tall)}.auto-media{grid-area:var(--cm-media-tall)}
 [data-reference-card=weather]{grid-area:var(--cm-weather-tall)}[data-reference-card=prayer]{grid-area:var(--cm-prayer-tall)}.ah-reference-shortcuts{grid-area:var(--cm-apps-tall)}
 @media(orientation:landscape){
 .precision-home-clock{grid-area:var(--cm-clock-wide)}.pro-home-open-map{grid-area:var(--cm-map-wide)}.auto-vehicle{grid-area:var(--cm-vehicle-wide)}.auto-media{grid-area:var(--cm-media-wide)}
 [data-reference-card=weather]{grid-area:var(--cm-weather-wide)}[data-reference-card=prayer]{grid-area:var(--cm-prayer-wide)}.ah-reference-shortcuts{grid-area:var(--cm-apps-wide)}}
 body[data-runtime=drive] .auto-stage[data-deck]>[data-deck-off]{display:none}
 .auto-stage article{border:1px solid #567}`;
 assert.deepEqual(Object.keys(themes).filter(id=>!core.experimental.includes(id)&&!core.autohomeThemes.includes(id)),core.featured);
 await page.route('https://rollout.test/**',route=>{
  const u=new URL(route.request().url()),mode=u.searchParams.get('mode'),id=u.searchParams.get('theme');
  if(!themes[id]?.surfaces[mode])return route.fulfill({status:404});
  const layout=themes[id].surfaces[mode].layout;
  return route.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><html lang=en><meta name=viewport content="width=device-width,initial-scale=1"><style>
   ${read('pro-layout.css')}${css}${read('theme-board.css')}${read('sirocco.css')}</style>
   <body class="sovereign-ui precision-ui" data-runtime="${mode}" data-p7-theme="${id}"><header class="runtime-bar auto-status"><button>Exit</button></header><main id=cockpit class=automotive><section class=auto-stage>
   ${mode==='autohome'?'<div class=precision-home-clock><span id=time></span><span id=today></span></div><article class=ah-reference-shortcuts>Shortcuts</article>':''}
   <article class="auto-surface auto-vehicle">Vehicle</article><article class="auto-surface auto-nav">Live map</article><article class="auto-surface auto-cluster">Speed</article><article class="auto-surface auto-media">Music</article>
   <article class="auto-surface pro-drive-obd" data-pro-zone=obd>OBD</article><article class=precision-trip>Trip wide</article><article class=portrait-trip-bar>Trip tall</article>
   </section><details id=driveLauncherPanel><div class=config-inside></div></details></main>
   <script>window.TablohAppearanceRuntime={current:()=>({appearance:{theme:${JSON.stringify(id)},layout:${JSON.stringify(layout)},gauge:'theme',clock:'dual',clockFormat:'24',background:'none'}})};
   window.TablohSignatureDials={designs:['crystal','egyptian-gt'],face(){},update(){}};
   window.TablohAutoHomeCards={weather(node){node.textContent='Weather'},prayer(node){node.textContent='Prayer'}};
   </script>${(mode==='drive'?drive:home).map(n=>'<script>'+read(n)+'</script>').join('')}
   <script>document.addEventListener('DOMContentLoaded',()=>queueMicrotask(()=>document.dispatchEvent(new Event('tabloh-cockpit-ready'))))</script></body></html>`});
 });
 const stage=page.locator('.auto-stage'),board=page.locator('.theme-board-layer'),toolbar=page.locator('.theme-board-toolbar');
 const pencil=page.locator('#unifiedStatusBar [data-chrome-action=edit]');
 const open=async()=>{await pencil.click();await board.waitFor();};
 const storage=key=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)||'{}'),key);
 let count=0;
 for(const mode of ['autohome','drive'])for(const [id,def] of Object.entries(themes))for(const [orientation,viewport] of [['portrait',{width:390,height:844}],['landscape',{width:820,height:420}]]){
  if(id==='masar')continue; // The AutoHome-only identity has its own real-entry browser suite.
  await page.setViewportSize(viewport);const url='https://rollout.test/?mode='+mode+'&theme='+id;
  await page.goto(url);const area='--cm-clock-'+(orientation==='portrait'?'tall':'wide');
  const authored=id==='sirocco',preset=def.surfaces[mode].presets[orientation];
  const expectedAuto=mode==='autohome'?(preset.cells||preset)[0]:null;
  if(authored){
   await page.locator('.auto-vehicle').waitFor();
   if(mode==='drive')assert.equal(await page.locator('.auto-vehicle').evaluate(n=>n.style.gridArea.replace(/\s/g,'')),preset.cells[8]);
   else assert.equal(await page.locator('.precision-home-clock').isVisible(),false);
  }
  const oldDrive=mode==='drive'&&await stage.getAttribute('data-deck');
  const key=mode==='drive'?'3al-tabloh:theme-board:v1:drive:'+id:autoKey;
  if(mode==='autohome')assert.equal(await stage.evaluate((el,v)=>el.style.getPropertyValue(v),area),expectedAuto);
  if(!authored&&id!=='circuit'&&mode==='drive'&&def.surfaces.drive.layout==='hybrid'&&!(await storage(key))[orientation])assert.equal(oldDrive,'navigation');
  const old=await storage(key);
  await open();
  assert.match(await toolbar.locator('.theme-board-id').textContent(),new RegExp(def.title.en));
  if(mode==='drive'&&oldDrive!==false&&def.surfaces.drive.layout==='hybrid')assert.equal(await stage.getAttribute('data-deck'),null);
  const card=mode==='drive'?'map':authored||id==='circuit'?'vehicle':'clock';
  await board.locator('[data-board-card='+card+'] .theme-board-move').click();
  const add=toolbar.getByRole('button',{name:'Add widget'});await add.click();
  assert.ok(await page.locator('.theme-board-picker [data-widget-id]').count()>0);
  await page.keyboard.press('Escape');await page.locator('.theme-board-picker').waitFor({state:'detached'});
  assert.deepEqual(await storage(key),old);
  await page.keyboard.press('Escape');await board.waitFor({state:'hidden'});
  assert.deepEqual(await storage(key),old);
  if(mode==='drive'&&oldDrive)await page.waitForFunction(()=>document.querySelector('.auto-stage').dataset.deck==='navigation');
  await open();
  await board.locator('[data-board-card='+card+'] .theme-board-move').click();

  await toolbar.getByRole('button',{name:'Save',exact:true}).click();await board.waitFor({state:'hidden'});
  const record=await storage(key);
  if(mode==='autohome'){
   const k=orientation==='portrait'?'tall':'wide';
   assert.equal((record[id].templates?.[k]?.cells||record[id][k])[0],expectedAuto);
   assert.ok(record[id][k]);
   for(const other of Object.keys(old))if(other!==id)assert.deepEqual(record[other],old[other]);
  }else{
   assert.ok(record[orientation].cells.length>=9);
   const other=orientation==='portrait'?'landscape':'portrait';assert.deepEqual(record[other],old[other]);
  }
  await page.reload();await page.locator(mode==='drive'?'.auto-nav':authored||id==='circuit'?'.auto-vehicle':'.precision-home-clock').waitFor();
  count++;
 }
 assert.equal(errors.length,0,errors.join('\n'));
 console.log('PASS '+count+' theme × surface × orientation cases; isolated save, original defaults, cancellation, reload, and hybrid shortcuts');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
