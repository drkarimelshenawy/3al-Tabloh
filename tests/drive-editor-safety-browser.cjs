'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const file=f=>fs.readFileSync('cockpit/'+f,'utf8');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:820,height:440},hasTouch:true,isMobile:true});
 page.setDefaultTimeout(7000);
 const failures=[];page.on('pageerror',e=>failures.push(e.message));
 const scripts=['theme-board-definition.js','theme-board.js','pro-layout.js','pro-drive-optional.js','drive-theme-board.js','pro-layout-editor.js','unified-chrome.js'];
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
 const pencil=page.locator('#unifiedStatusBar [data-chrome-action=edit]'),board=page.locator('.theme-board-layer');
 const picker=page.locator('.theme-board-picker'),legacy=page.locator('#pro-drive-layout-editor');
 const save=page.getByRole('button',{name:'Save',exact:true});
 const allowed=()=>page.evaluate(()=>({normal:TablohCockpitLayout.canEdit(),board:TablohCockpitLayout.canEditBoard(),busy:TablohCockpitLayout.boardBusy()}));
 const speed=kmh=>page.evaluate(value=>dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',kmh:value,timestamp:Date.now()}})),kmh);
 const phase=(name,value)=>page.evaluate(([n,p])=>dispatchEvent(new CustomEvent(n,{detail:{phase:p}})),[name,value]);
 const trip=phase.bind(null,'tabloh-trip-summary'),navigation=phase.bind(null,'tabloh-drive-navigation-summary');
 const open=async()=>{await pencil.click();await board.waitFor();};
 const add=()=>page.getByRole('button',{name:'Add widget',exact:true}).click();
 const verifyClean=()=>page.evaluate(()=>{
  const state=localStorage.getItem('3al-tabloh:theme-board:v1:drive:obsidian');
  const edit=document.body.hasAttribute('data-theme-board-editing'),inert=[...document.querySelector('.auto-stage').children].some(n=>n.inert);
  return {state,edit,inert};
 });
 await speed(0);await open();await add();await picker.waitFor();
 await navigation('guidance');await board.waitFor({state:'hidden'});await picker.waitFor({state:'hidden'});
 assert.deepEqual(await verifyClean(),{state:null,edit:false,inert:false});
 assert.deepEqual(await allowed(),{normal:true,board:false,busy:true});
 // Check the real pencil and direct legacy fallback independently.
 if(await pencil.isEnabled())await pencil.click();
 const pencilOpened=await legacy.isVisible();
 if(pencilOpened)await page.keyboard.press('Escape');
 const directOpened=await page.evaluate(()=>TablohProLayoutEditor.open(document.querySelector('#unifiedStatusBar [data-chrome-action=edit]')));
 if(directOpened)await page.keyboard.press('Escape');
 assert.deepEqual({pencilOpened,directOpened,isDisabled:await pencil.isDisabled()},{pencilOpened:false,directOpened:false,isDisabled:true},'active guidance must not leak into legacy editor');
 const durableEdit=()=>page.evaluate(()=>{
  const frame=TablohCockpitLayout.getState(undefined,'landscape');
  return TablohCockpitLayout.updateOrientations({landscape:frame},'landscape');
 });
 assert.equal(await durableEdit(),false,'direct legacy save blocked while navigation runs');
 await navigation('idle');await speed(0);
 assert.equal(await pencil.isEnabled(),true);
 await open();await add();await picker.waitFor();
 await trip('running');await board.waitFor({state:'hidden'});await picker.waitFor({state:'hidden'});
 assert.deepEqual(await allowed(),{normal:true,board:false,busy:true});
 assert.equal(await pencil.isDisabled(),true);
 assert.equal(await durableEdit(),false,'direct legacy save blocked while trip runs');
 assert.deepEqual(await verifyClean(),{state:null,edit:false,inert:false});
 await trip('idle');await speed(0);await open();await add();await picker.waitFor();
 await page.setViewportSize({width:390,height:844});
 await board.waitFor({state:'hidden'});await picker.waitFor({state:'hidden'});
 assert.deepEqual(await verifyClean(),{state:null,edit:false,inert:false});
 await open();await add();await picker.waitFor();
 await speed(16);
 await board.waitFor({state:'hidden'});await picker.waitFor({state:'hidden'});
 assert.equal(await pencil.isDisabled(),true);
 assert.deepEqual(await verifyClean(),{state:null,edit:false,inert:false});
 await speed(0);await open();await save.click();await board.waitFor({state:'hidden'});
 const stored=(await verifyClean()).state;
 assert.ok(JSON.parse(stored).portrait);
 await page.reload();await pencil.waitFor();assert.equal((await verifyClean()).state,stored);
 assert.deepEqual(failures,[]);
 console.log('PASS Drive editor: stopped-active fallbacks blocked, modal rotation/movement exits clean, stationary save is durable');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
