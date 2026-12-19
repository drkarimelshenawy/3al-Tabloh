'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const file=f=>fs.readFileSync('cockpit/'+f,'utf8');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:820,height:440},hasTouch:true,isMobile:true});
 page.setDefaultTimeout(7000);
 const failures=[];page.on('pageerror',e=>failures.push(e.message));
 const scripts=['theme-board-definition.js','theme-board.js','pro-layout.js','pro-drive-optional.js','drive-theme-board.js','pro-layout-editor.js','drive-settings-deck.js','unified-chrome.js'];
 await page.route('https://drive-board.test/**',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:`<!DOCTYPE html><html lang=en><meta name=viewport content="width=device-width,initial-scale=1"><style>
 .auto-stage{height:290px;width:100%;display:grid;gap:3px}.auto-stage article{border:1px solid #567}header.runtime-bar{min-height:44px}button{min-height:22px}
 ${file('pro-layout.css')}${file('theme-board.css')}</style>
 <body class="sovereign-ui precision-ui" data-runtime="drive" data-p7-theme="obsidian">
 <header class="runtime-bar auto-status"><button>Exit</button></header><main id=cockpit class=automotive><section class=auto-stage>
 <article class="auto-surface auto-nav">Live map</article><article class="auto-surface auto-cluster">Speed</article>
 <article class="auto-surface pro-drive-obd" data-pro-zone=obd>OBD readings</article><article class="auto-surface auto-media">Real music controls</article>
 <article class="auto-surface precision-trip">Landscape trip</article><article class="auto-surface portrait-trip-bar">Portrait trip</article>
 </section><details id=driveLauncherPanel><summary>Drive settings</summary><div class=config-inside></div></details></main>
 <script>window.fixtureTheme='obsidian';window.TablohAppearanceRuntime={current:()=>({appearance:{theme:window.fixtureTheme,layout:'obsidian',gauge:'theme'}})};
 window.TablohAutoHomeCards={weather(node){node.textContent='Mounted existing weather renderer'},prayer(node){node.textContent='Mounted existing prayer renderer'}};
 </script>${scripts.map(s=>'<script>'+file(s)+'</script>').join('')}
 <script>document.addEventListener('DOMContentLoaded',()=>queueMicrotask(()=>document.dispatchEvent(new Event('tabloh-cockpit-ready'))))</script></body></html>`}));
 await page.goto('https://drive-board.test/');
 const gear=page.locator('#unifiedStatusBar [data-chrome-action=settings]');
 const pencil=page.locator('#unifiedStatusBar [data-chrome-action=edit]');
 const panel=page.locator('#driveLauncherPanel');
 const row=panel.locator('[data-appearance-layout-tool]');
 const board=page.locator('.theme-board-layer');
 const legacy=page.locator('#pro-drive-layout-editor');
 const stationary=()=>page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',kmh:0,timestamp:Date.now()}})));
 const openPanel=async()=>{await gear.click();await panel.locator('[data-settings-section=visual]').click();};
 await stationary();await openPanel();await row.click();
 assert.equal(await board.isVisible(),true,'supported theme must open shared board from settings');
 assert.equal(await legacy.isVisible(),false);
 assert.equal(await panel.evaluate(d=>d.open),false,'settings panel must close so it cannot cover shared board');
 await page.keyboard.press('Escape');await board.waitFor({state:'hidden'});
 assert.equal(await pencil.evaluate(e=>e===document.activeElement),true);
 await page.evaluate(()=>{window.fixtureTheme='unregistered';});
 await openPanel();await row.click();await legacy.waitFor();
 assert.equal(await panel.evaluate(d=>d.open),false);
 await page.keyboard.press('Escape');await legacy.waitFor({state:'hidden'});
 await stationary();await openPanel();
 await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{phase:'guidance'}})));
 assert.equal(await row.isDisabled(),true,'active guidance must disable the settings row');
 assert.equal(await panel.evaluate(d=>d.open),true);
 assert.deepEqual(failures,[]);
 console.log('PASS Drive settings uses shared editor first, closes its panel, returns focus, retains safe legacy fallback');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
