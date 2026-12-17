'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const file=f=>fs.readFileSync('cockpit/'+f,'utf8');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 page.setDefaultTimeout(7000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const scripts=['theme-board-definition.js','theme-board.js','pro-autohome-layout.js','unified-chrome.js'];
 const custom=`.auto-stage{position:relative;display:grid;width:360px;max-width:100%;height:480px;grid-template:repeat(12,minmax(0,1fr))/repeat(12,minmax(0,1fr));direction:ltr}
 [hidden],[data-home-grid-hidden],.auto-nav{display:none!important}
 .precision-home-clock{grid-area:var(--cm-clock-tall)}.auto-vehicle{grid-area:var(--cm-vehicle-tall)}.auto-media{grid-area:var(--cm-media-tall)}.pro-home-open-map{grid-area:var(--cm-map-tall)}
 [data-reference-card=prayer]{grid-area:var(--cm-prayer-tall)}[data-reference-card=weather]{grid-area:var(--cm-weather-tall)}.ah-reference-shortcuts{grid-area:var(--cm-apps-tall)}
 @media(orientation:landscape){.precision-home-clock{grid-area:var(--cm-clock-wide)}.auto-vehicle{grid-area:var(--cm-vehicle-wide)}.auto-media{grid-area:var(--cm-media-wide)}.pro-home-open-map{grid-area:var(--cm-map-wide)}[data-reference-card=prayer]{grid-area:var(--cm-prayer-wide)}[data-reference-card=weather]{grid-area:var(--cm-weather-wide)}.ah-reference-shortcuts{grid-area:var(--cm-apps-wide)}}`;
 await page.route('https://board.test/**',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><html lang=en><meta name=viewport content="width=device-width,initial-scale=1"><style>${custom}${file('theme-board.css')}</style>
 <body class="precision-ui" data-runtime="autohome"><header class="runtime-bar auto-status"></header>
 <main id=cockpit><section class=auto-stage><div class=precision-home-clock><span id=time></span><span id=today></span></div>
 <article class=auto-vehicle>Vehicle</article><article class=auto-media>Music</article><article class=auto-nav></article>
 <article class=ah-reference-shortcuts>Shortcuts</article></section><details id=driveLauncherPanel><div class=config-inside></div></details></main>
 <script>window.TablohAppearanceRuntime={current:()=>({appearance:{layout:'carmate',theme:'obsidian',gauge:'theme',clock:'dual',clockFormat:'24',background:'none'}})};
 window.TablohAutoHomeCards={weather(node){node.textContent='Installed weather renderer'},prayer(node){node.textContent='Installed prayer renderer'}};
 </script>${scripts.map(s=>'<script>'+file(s)+'</script>').join('')}
 <script>document.addEventListener('DOMContentLoaded',()=>document.dispatchEvent(new Event('tabloh-cockpit-ready')))</script></body></html>`}));
 await page.goto('https://board.test/');
 const editor=page.locator('.theme-board-layer'),toolbar=page.locator('.theme-board-toolbar'),stage=page.locator('.auto-stage');
 const pencil=page.locator('#unifiedStatusBar [data-chrome-action=edit]');
 const storage='3al-tabloh:autohome:pro-layout:v1:identity-grids:v1';
 const original=await stage.evaluate(el=>el.style.getPropertyValue('--cm-clock-tall'));
 const read=()=>page.evaluate(key=>localStorage.getItem(key),storage);
 const open=async()=>{await pencil.click();await editor.waitFor();await toolbar.getByRole('button',{name:'Card options',exact:true}).click();};
 const weather=page.locator('[data-reference-card=weather]');
 const weatherBox=()=>editor.locator('[data-board-card=weather] .theme-board-move');
 const clockBox=()=>editor.locator('[data-board-card=clock] .theme-board-move');
 await open();assert.match(await weather.textContent(),/Installed weather renderer/);
 assert.equal(await weather.getAttribute('data-theme-board-kind'),'weather');
 assert.ok(['tiny','compact','roomy'].includes(await weather.getAttribute('data-theme-board-density')));
 assert.equal(await weather.getAttribute('data-theme-board-density'),'tiny');
 await stage.evaluate(el=>{el.style.maxWidth='none';el.style.width='900px';el.style.height='1400px'});
 await page.waitForFunction(()=>document.querySelector('[data-reference-card=weather]').dataset.themeBoardDensity==='roomy');
 await stage.evaluate(el=>{el.style.maxWidth='';el.style.width='';el.style.height=''});
 await page.waitForFunction(()=>document.querySelector('[data-reference-card=weather]').dataset.themeBoardDensity==='tiny');
 assert.equal(await weather.evaluate(el=>el.inert),true);
 const existingWeather=await stage.evaluate(el=>el.style.getPropertyValue('--cm-weather-tall'));
 const swapTouch=await page.context().newCDPSession(page);
 const touch=(type,x,y)=>swapTouch.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]});
 const swap=async()=>{
  const a=await clockBox().boundingBox(),b=await weatherBox().boundingBox();
  await touch('touchStart',a.x+a.width/2,a.y+a.height/2);
  await touch('touchMove',b.x+b.width/2,b.y+b.height/2);
  const preview=editor.locator('.theme-board-drop-target');
  await preview.waitFor();
  assert.ok(Math.abs((await preview.boundingBox()).x-b.x)<3);
  await touch('touchEnd');
  await preview.waitFor({state:'hidden'});
 };
 await swap();
 assert.equal(await stage.evaluate(el=>el.style.getPropertyValue('--cm-clock-tall')),existingWeather);
 assert.equal(await stage.evaluate(el=>el.style.getPropertyValue('--cm-weather-tall')),original);
 assert.equal(await read(),null);
 await swap();
 assert.equal(await stage.evaluate(el=>el.style.getPropertyValue('--cm-clock-tall')),original);
 await weatherBox().click();await toolbar.getByRole('button',{name:'Hide card',exact:true}).click();assert.equal(await weather.isVisible(),false);
 await toolbar.getByRole('combobox',{name:'Add card'}).selectOption('weather');await weather.waitFor({state:'visible'});
 await weatherBox().click();await toolbar.getByRole('button',{name:'Hide card',exact:true}).click();
 await clockBox().click();const handle=editor.locator('[data-board-card=clock] [data-board-handle=se]');
 await handle.press('ArrowRight');
 const grown=await stage.evaluate(el=>el.style.getPropertyValue('--cm-clock-tall'));
 assert.notEqual(grown,original);assert.equal(await read(),null);
 await toolbar.getByRole('button',{name:'Cancel',exact:true}).click();await editor.waitFor({state:'hidden'});
 assert.equal(await stage.evaluate(el=>el.style.getPropertyValue('--cm-clock-tall')),original);
 assert.equal(await weather.evaluate(el=>el.inert),false);
 await open();await weatherBox().click();await toolbar.getByRole('button',{name:'Hide card',exact:true}).click();
 await clockBox().click();await toolbar.getByRole('combobox',{name:'Card shape'}).selectOption('square');
 const clock=clockBox(),r=await clock.boundingBox(),cdp=await page.context().newCDPSession(page);
 const send=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]});
 const x=r.x+r.width/2,y=r.y+r.height/2;
 await send('touchStart',x,y);await send('touchMove',x+31,y);
 const ghost=editor.locator('.theme-board-drag-ghost');
 await ghost.waitFor({state:'visible'});
 assert.equal(await stage.evaluate(el=>el.style.getPropertyValue('--cm-clock-tall')),original);
 assert.ok(Math.abs((await ghost.boundingBox()).x-(r.x+31))<3,'ghost follows the finger continuously');
 assert.equal(await ghost.getAttribute('data-blocked'),'false');
 assert.ok(await editor.locator('.theme-board-drop-target').isVisible());
 await send('touchEnd');
 await ghost.waitFor({state:'hidden'});
 const moved=await stage.evaluate(el=>el.style.getPropertyValue('--cm-clock-tall'));assert.notEqual(moved,original);
 await toolbar.getByRole('button',{name:'Save',exact:true}).click();await editor.waitFor({state:'hidden'});
 const record=JSON.parse(await read()).obsidian;
 assert.equal(record.tall[0],moved);assert.notEqual(record.wide[0],moved);assert.equal(record.variants.tall.clock,'square');
 await page.reload();assert.equal(await stage.evaluate(el=>el.style.getPropertyValue('--cm-clock-tall')),moved);
 await open();await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',kmh:17,timestamp:Date.now()}})));
 await editor.waitFor({state:'hidden'});assert.equal(JSON.parse(await read()).obsidian.tall[0],moved);
 await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',kmh:0,timestamp:Date.now()}})));
 await open();await page.setViewportSize({width:820,height:420});await editor.waitFor({state:'hidden'});
 assert.equal(await weather.isVisible(),true);
 await open();await weatherBox().click();await toolbar.getByRole('button',{name:'Hide card',exact:true}).click();
 await toolbar.getByRole('button',{name:'Save',exact:true}).click();await editor.waitFor({state:'hidden'});
 const landscape=JSON.parse(await read()).obsidian;
 assert.equal(landscape.tall[0],moved);assert.ok(landscape.hidden.wide.includes('weather'));
 assert.deepEqual(errors,[]);
 console.log('PASS actual Obsidian AutoHome: live cards, touch move, resize, hide/add, cancel/save/reload and driving lock');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
