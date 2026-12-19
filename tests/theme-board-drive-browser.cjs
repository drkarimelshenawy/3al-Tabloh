'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const file=f=>fs.readFileSync('cockpit/'+f,'utf8');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:820,height:440},hasTouch:true,isMobile:true});
 page.setDefaultTimeout(7000);
 const failures=[];page.on('pageerror',e=>failures.push(e.message));
 const scripts=['theme-board-definition.js','theme-board.js','pro-layout.js','pro-drive-optional.js','drive-theme-board.js','unified-chrome.js'];
 await page.route('https://drive-board.test/**',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:`<!DOCTYPE html><html lang=en><meta name=viewport content="width=device-width,initial-scale=1"><style>
 .auto-stage{height:290px;width:100%;display:grid;gap:3px}.auto-stage article{border:1px solid #567}header.runtime-bar{min-height:44px}button{min-height:22px}
 ${file('pro-layout.css')}${file('theme-board.css')}</style>
 <body class="sovereign-ui precision-ui" data-runtime="drive" data-p7-theme="obsidian">
 <header class="runtime-bar auto-status"><button>Exit</button></header><main id=cockpit class=automotive><section class=auto-stage>
 <article class="auto-surface auto-nav">Live map</article><article class="auto-surface auto-cluster">Speed</article>
 <article class="auto-surface pro-drive-obd" data-pro-zone=obd>OBD readings</article><article class="auto-surface auto-media">Real music controls</article>
 <article class="auto-surface precision-trip">Landscape trip</article><article class="auto-surface portrait-trip-bar">Portrait trip</article>
 </section><details id=driveLauncherPanel></details></main>
 <script>window.TablohAppearanceRuntime={current:()=>({appearance:{theme:'obsidian',layout:'obsidian',gauge:'theme'}})};
 window.TablohAutoHomeCards={weather(node){node.textContent='Mounted existing weather renderer'},prayer(node){node.textContent='Mounted existing prayer renderer'}};
 </script>${scripts.map(s=>'<script>'+file(s)+'</script>').join('')}
 <script>document.addEventListener('DOMContentLoaded',()=>queueMicrotask(()=>document.dispatchEvent(new Event('tabloh-cockpit-ready'))))</script></body></html>`}));
 await page.goto('https://drive-board.test/');
 const bar=page.locator('#unifiedStatusBar'),pencil=bar.locator('[data-chrome-action=edit]');
 const toolbar=page.locator('.theme-board-toolbar'),board=page.locator('.theme-board-layer');
 const stage=page.locator('.auto-stage'),weather=page.locator('[data-pro-zone=weather]'),obd=page.locator('.pro-drive-obd');
 const open=async()=>{await pencil.click();await board.waitFor();};
 const storage='3al-tabloh:theme-board:v1:drive:obsidian';
 const saved=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)||'{}'),storage);
 await open();
 await board.locator('[data-board-card=map] .theme-board-move').click();
 assert.ok(await toolbar.getByRole('button',{name:'Remove card',exact:true}).isDisabled());
 const speed=board.locator('[data-board-card=speed] .theme-board-move');await speed.click();
 assert.ok(await toolbar.getByRole('combobox',{name:'Replace selected card'}).isDisabled());
 await board.locator('[data-board-card=obd] .theme-board-move').click();
 await toolbar.getByRole('combobox',{name:'Replace selected card'}).selectOption('weather');
 await weather.waitFor();
 assert.match(await weather.textContent(),/existing weather renderer/);
 assert.equal(await obd.isVisible(),false);
 await toolbar.getByRole('button',{name:'Undo',exact:true}).click();
 await obd.waitFor();
 await board.locator('[data-board-card=obd] .theme-board-move').click();
 await toolbar.getByRole('combobox',{name:'Replace selected card'}).selectOption('weather');
 await weather.waitFor();
 const map=page.locator('.auto-nav');
 const before=await map.evaluate(el=>el.style.gridArea);
 await board.locator('[data-board-card=map] .theme-board-move').click();
 await board.locator('[data-board-card=map] [data-board-handle=se]').press('ArrowLeft');
 assert.notEqual(await map.evaluate(el=>el.style.gridArea),before);
 assert.deepEqual(await saved(),{});
 await toolbar.getByRole('button',{name:'Save',exact:true}).click();await board.waitFor({state:'hidden'});
 assert.ok(!(await saved()).landscape.hidden.includes('weather'));
 await page.reload();await weather.waitFor();
 assert.equal(await weather.isVisible(),true);
 await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{phase:'guidance'}})));
 await stage.evaluate(el=>{if(el.dataset.driveThemeBoard)throw Error('board did not hand back to guidance')});await weather.waitFor({state:'hidden'});
 await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{phase:'idle'}})));
 await weather.waitFor();
 await page.setViewportSize({width:390,height:844});
 await weather.waitFor({state:'hidden'});assert.equal((await saved()).portrait,undefined);
 await open();await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',kmh:14,timestamp:Date.now()}})));
 await board.waitFor({state:'hidden'});assert.equal((await saved()).portrait,undefined);
 assert.deepEqual(failures,[]);
 console.log('PASS shared Obsidian Drive board: protected map/speed, live card replacement, shape, resize, persistence, orientation, navigation and movement');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
